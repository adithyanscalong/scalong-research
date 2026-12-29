// Turns one plain text file into an edition. The writer never names a layout or a block type:
// the shape of the text decides (see README, "How to write an edition").

const HEADER = /^(date|weather|paper|draft|subject|note)\s*:\s*(.*)$/i;
const IMAGE = /^!\[([^\]]*)\]\(\s*([^)\s]+)\s*\)$/;
const NUMBER = /^([^|]{1,24}?)\s*\|\s*(.+)$/;
const BULLET = /^[-*•]\s+(.*)$/;
const ORDERED = /^\d+[.)]\s+(.*)$/;
const CREDIT = /^(?:—|–|--|-)\s*(.+)$/;
const SOURCE = /^(?:(?:source|more|via)\s*:\s*)?(?:\[([^\]]+)\]\((https?:\/\/[^\s]+)\)|(https?:\/\/\S+))$/i;

export function isDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === s;
}

export function parseEdition(source, fallbackDate) {
  const lines = String(source).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd());
  const meta = {};
  let i = 0;
  while (i < lines.length) {
    const m = lines[i].match(HEADER);
    if (m) meta[m[1].toLowerCase()] = m[2].trim();
    else if (lines[i].trim()) break;
    i++;
  }
  const date = isDate(meta.date) ? meta.date : fallbackDate;
  const sections = [{ name: '', blocks: [] }];
  const slugs = new Set();
  let story = null;
  let loose = [];
  const here = () => sections[sections.length - 1];
  const flush = () => {
    if (story) here().blocks.push(finishStory(story, slugs));
    else here().blocks.push(...looseBlocks(loose));
    story = null; loose = [];
  };
  for (; i < lines.length; i++) {
    const line = lines[i];
    const section = line.match(/^==+\s*(.+?)\s*=*$/);
    const head = line.match(/^#\s+(.+?)\s*#*$/);
    if (section) { flush(); sections.push({ name: section[1], blocks: [] }); }
    else if (head) { flush(); story = { headline: head[1], lines: [] }; }
    else (story ? story.lines : loose).push(line);
  }
  flush();
  const used = sections.filter((s) => s.blocks.length);
  const stories = used.flatMap((s) => s.blocks.filter((b) => b.type === 'story'));
  const words = used.reduce((n, s) => n + s.blocks.reduce((k, b) => k + b.words, 0), 0);
  return {
    date, meta, sections: used, stories, words,
    draft: /^(yes|true|y|1)$/i.test(meta.draft || ''),
    minutes: Math.max(1, Math.round(words / 230)),
    title: stories[0] ? plain(stories[0].headline) : used[0]?.name || 'Untitled edition',
  };
}

function groups(lines) {
  const out = []; let cur = [];
  for (const l of [...lines, '']) {
    if (l.trim()) cur.push(l.trim());
    else if (cur.length) { out.push(cur); cur = []; }
  }
  return out;
}

// Splits a run of lines wherever the kind of line changes, so blank lines are optional.
function body(lines) {
  const blocks = [];
  for (const group of groups(lines)) {
    let para = [];
    const end = () => { if (para.length) blocks.push({ t: 'p', text: para.join(' ') }); para = []; };
    for (const l of group) {
      const last = blocks[blocks.length - 1];
      let m;
      if ((m = l.match(IMAGE))) { end(); blocks.push({ t: 'img', alt: m[1], src: m[2] }); }
      else if ((m = l.match(/^#{2,}\s+(.+)$/))) { end(); blocks.push({ t: 'h', text: m[1] }); }
      else if ((m = l.match(BULLET))) {
        end();
        if (blocks[blocks.length - 1]?.t === 'ul') blocks[blocks.length - 1].items.push(m[1]);
        else blocks.push({ t: 'ul', items: [m[1]] });
      } else if ((m = l.match(ORDERED))) {
        end();
        if (blocks[blocks.length - 1]?.t === 'ol') blocks[blocks.length - 1].items.push(m[1]);
        else blocks.push({ t: 'ol', items: [m[1]] });
      } else if ((m = l.match(/^>\s?(.*)$/))) {
        end();
        const credit = m[1].match(CREDIT);
        if (last?.t === 'quote' && credit) last.by = credit[1];
        else if (last?.t === 'quote' && !last.by) last.text = `${last.text} ${m[1]}`.trim();
        else blocks.push({ t: 'quote', text: m[1] });
      } else if (last?.t === 'quote' && !para.length && !last.by && /^(—|–|--)\s*\S/.test(l)) last.by = l.match(CREDIT)[1];
      else para.push(l);
    }
    end();
  }
  return blocks;
}

function finishStory({ headline, lines }, slugs) {
  const story = { type: 'story', headline, deck: '', by: '', picture: null, source: null };
  const rest = [...lines];
  // The opening lines, in any order: summary, byline, picture.
  for (;;) {
    while (rest.length && !rest[0].trim()) rest.shift();
    const l = (rest[0] || '').trim();
    let m;
    if (!story.deck && (m = l.match(/^>\s*(.+)$/)) && !/^>/.test((rest[1] || '').trim()) && !CREDIT.test((rest[1] || '').trim())) story.deck = m[1];
    else if (!story.by && l.length < 60 && (m = l.match(/^by\s*:\s*(.+)$/i) || l.match(/^By\s+([A-Z][^.!?]*)$/))) story.by = m[1];
    else if (!story.picture && (m = l.match(IMAGE))) story.picture = { alt: m[1], src: m[2] };
    else break;
    rest.shift();
  }
  while (rest.length && !rest[rest.length - 1].trim()) rest.pop();
  const s = (rest[rest.length - 1] || '').trim().match(SOURCE);
  if (s) { story.source = { url: s[2] || s[3], label: s[1] || '' }; rest.pop(); }
  story.body = body(rest);
  const base = slugify(plain(headline));
  let slug = base; let n = 2;
  while (slugs.has(slug)) slug = `${base}-${n++}`;
  slugs.add(slug);
  story.slug = slug;
  story.words = count([headline, story.deck, ...story.body.map(blockText)]);
  return story;
}

// Text that sits in a section without a headline becomes briefs, links, figures, a quote or a note.
function looseBlocks(lines) {
  const out = [];
  const rows = [];
  const other = [];
  const drain = () => {
    if (rows.length) { out.push({ type: 'numbers', items: rows.splice(0), words: 20 }); }
    for (const b of body(other.splice(0))) {
      if (b.t === 'ul' || b.t === 'ol') {
        const links = b.items.every((x) => /^(\[[^\]]+\]\(https?:|https?:\/\/)/.test(x));
        out.push({ type: links ? 'links' : 'briefs', items: b.items, words: count(b.items) });
      } else if (b.t === 'quote') out.push({ type: 'quote', text: b.text, by: b.by || '', words: count([b.text]) });
      else {
        const last = out[out.length - 1];
        if (last?.type === 'note') { last.body.push(b); last.words += count([blockText(b)]); }
        else out.push({ type: 'note', body: [b], words: count([blockText(b)]) });
      }
    }
  };
  for (const l of lines) {
    const m = l.trim().match(NUMBER);
    if (m && !/^[-*>!]/.test(l.trim())) { if (other.some((x) => x.trim())) drain(); rows.push({ value: m[1], label: m[2] }); }
    else { if (l.trim() && rows.length) drain(); other.push(l); }
  }
  drain();
  return out;
}

export const blockText = (b) => b.text || (b.items || []).join(' ') || '';
export const count = (list) => plain(list.join(' ')).split(/\s+/).filter(Boolean).length;
export const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'story';
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function smarten(s) {
  return s
    .replace(/\.\.\./g, '…')
    .replace(/\s--\s/g, ' – ')
    .replace(/(?<![-\d])(\d{1,4})-(\d{1,4})(?![-\d])/g, '$1–$2')
    .replace(/(^|[\s([{“‘—–*_])"/g, '$1“').replace(/"/g, '”')
    .replace(/(^|[\s([{“—–*_])'(?=\d0s|[Uu]n\b|[Tt]is\b|[Tt]was\b)/g, '$1’')
    .replace(/(^|[\s([{“—–*_])'/g, '$1‘').replace(/'/g, '’');
}

export function safeUrl(u) {
  const s = String(u).trim();
  if (/^(https?:|mailto:)/i.test(s)) return s;
  return /^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('//') ? '' : s;
}

// Inline markdown. `a` is extra attributes for links (the email needs inline styles).
export function inline(text, a = '') {
  const kept = [];
  const keep = (html) => `\u0000${kept.push(html) - 1}\u0000`;
  const link = (label, url) => {
    const u = safeUrl(url);
    return u ? keep(`<a href="${esc(u)}"${a}>`) + label + keep('</a>') : label;
  };
  let s = String(text).replace(/\u0000/g, '');
  s = s.replace(/`([^`]+)`/g, (_, c) => keep(`<code>${esc(c)}</code>`));
  s = s.replace(/\[([^\]]+)\]\(((?:[^\s()]|\([^\s()]*\))+)\)/g, (_, l, u) => link(l, u));
  s = s.replace(/https?:\/\/[^\s<>"\u0000]*[^\s<>"\u0000.,;:!?)]/g, (u) => link(keep(esc(domain(u))), u));
  s = esc(smarten(s).replace(/"/g, '”'));
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^\w*])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|[^\w])_(?!\s)(.+?)_(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => kept[n]);
}

export const domain = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

export function plain(text) {
  return inline(text).replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}
