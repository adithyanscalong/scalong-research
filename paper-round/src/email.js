// The email edition. Rules it lives by:
//  - tables and inline styles, because classic Outlook lays pages out with Word;
//  - no web fonts needed (Gmail strips them), so the nameplate is a picture with styled alt text;
//  - columns that stack by themselves, so narrow phones work even where media queries are ignored;
//  - long stories jump to the website, the way a front page continues inside. Gmail cuts mail off at about 102 KB.
import { inline, plain, esc, domain, safeUrl, count, blockText } from './parse.js';
import { longDate, plural } from './paper.js';

export const CLIP = 102 * 1024;
const SERIF = "Georgia,'Times New Roman',serif";
const HEAD = "'Libre Caslon Condensed',Georgia,'Times New Roman',serif";
const SANS = "'Libre Franklin','Franklin Gothic Medium','Arial Narrow',Arial,sans-serif";

/** Cuts a story at a paragraph or sentence so it never stops mid-thought. */
export function trim(blocks, limit) {
  const out = []; let used = 0;
  for (const b of blocks) {
    const n = count([blockText(b)]);
    if (used + n <= limit * 1.25 || !out.length && b.t !== 'p') { out.push(b); used += n; if (used >= limit) break; continue; }
    if (b.t === 'p' && used < limit * 0.7) {
      const parts = b.text.match(/[^.!?]+[.!?]+["'”’)*_]*(?:\s+|$)|[^.!?]+$/g) || [b.text];
      let text = '';
      for (const p of parts) { if (text && used + count([text + p]) > limit * 1.15) break; text += p; }
      // A cut inside a link or bold run would leave stray marks behind.
      const whole = (text.match(/\*\*/g) || []).length % 2 === 0 && (text.match(/\[/g) || []).length === (text.match(/\]\(/g) || []).length;
      out.push({ t: 'p', text: whole ? text.trim() : b.text });
    }
    break;
  }
  return { blocks: out, cut: out.length < blocks.length || out.some((b, i) => b.text !== blocks[i].text) };
}

/** `asset(name)` returns the address for a picture; `nameplate` is { src, width, height }. */
export function renderEmail(paper, e, { asset, nameplate, unsubscribe = '' }) {
  const c = e.colours;
  const link = ` style="color:${c.spot};text-decoration:underline"`;
  const web = paper.siteUrl ? `${paper.siteUrl}/editions/${e.date}/` : '';
  const text = (size = 17, lh = 27, extra = '') => `margin:0 0 14px;font-family:${SERIF};font-size:${size}px;line-height:${lh}px;color:${c.ink};${extra}`;
  const p = (html, style = text()) => `<p style="${style}">${html}</p>`;
  const rule = (kind) => `<tr><td style="padding:0 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:${kind} ${c.ink};font-size:0;line-height:0;height:1px">&nbsp;</td></tr></table></td></tr>`;
  const row = (html, pad = '18px 20px 6px') => `<tr><td style="padding:${pad}">${html}</td></tr>`;

  const img = (pic, width) => {
    if (!safeUrl(pic.src)) return '';
    const url = /^https?:/i.test(pic.src) ? pic.src : asset(pic.src.replace(/^.*[\\/]/, ''));
    return `<img src="${esc(url)}" width="${width}" alt="${esc(plain(pic.alt))}" style="display:block;width:100%;max-width:${width}px;height:auto;border:0;font-family:${SANS};font-size:13px;color:${c.muted}">${pic.alt ? p(inline(pic.alt, link), `margin:6px 0 14px;font-family:${SANS};font-size:13px;line-height:18px;color:${c.muted}`) : ''}`;
  };

  const bodyHtml = (blocks, { size, lh, cap, width }) => blocks.map((b, i) => {
    if (b.t === 'h') return p(`<b>${inline(b.text, link)}</b>`, text(size, lh, 'margin-bottom:4px;'));
    if (b.t === 'img') return img(b, width);
    if (b.t === 'ul' || b.t === 'ol') return list(b.items, size, lh, b.t === 'ol');
    if (b.t === 'quote') return p(`${inline(b.text, link)}${b.by ? `<br><span style="font-family:${SANS};font-size:13px">${inline(b.by, link)}</span>` : ''}`, text(size, lh, `font-style:italic;padding-left:14px;border-left:2px solid ${c.ink};`));
    const html = inline(b.text, link);
    // Word ignores floats, so Outlook gets the plain first letter instead of a broken drop cap.
    if (cap && i === 0 && /^[A-Za-z]/.test(html)) {
      return p(`<!--[if mso]>${html[0]}<![endif]--><!--[if !mso]><!--><span style="float:left;font-family:${HEAD};font-weight:bold;font-size:64px;line-height:52px;padding:4px 8px 0 0;color:${c.ink}">${html[0]}</span><!--<![endif]-->${html.slice(1)}`, text(size, lh));
    }
    return p(html, text(size, lh));
  }).join('');

  const list = (items, size, lh, ordered) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${items.map((x, i) => `<tr><td valign="top" width="20" style="width:20px;font-family:${SERIF};font-size:${size}px;line-height:${lh}px;color:${c.spot}">${ordered ? `${i + 1}.` : '&#9642;'}</td><td valign="top" style="padding:0 0 9px;font-family:${SERIF};font-size:${size}px;line-height:${lh}px;color:${c.ink}">${inline(x, link)}</td></tr>`).join('')}</table>`;

  const story = (s, kind) => {
    const lead = kind === 'lead'; const half = kind === 'half';
    const { blocks, cut } = web ? trim(s.body, lead ? paper.email.leadWords : paper.email.storyWords) : { blocks: s.body, cut: false };
    const [hs, hl] = lead ? [s.headline.length > 60 ? 36 : 44, s.headline.length > 60 ? 40 : 47] : half ? [23, 27] : [28, 32];
    const tag = lead ? 'h2' : 'h3'; const width = half ? 285 : 600;
    const title = web ? `<a href="${esc(web)}#${esc(s.slug)}" style="color:${c.ink};text-decoration:none">${inline(s.headline).replace(/<\/?a[^>]*>/g, '')}</a>` : inline(s.headline, link);
    return `<${tag} class="${lead ? 'lead-head' : ''}" style="margin:0 0 ${lead ? 12 : 8}px;font-family:${HEAD};font-weight:bold;font-size:${hs}px;line-height:${hl}px;color:${c.ink};${lead ? 'text-align:center;' : ''}">${title}</${tag}>`
      + (s.deck ? p(inline(s.deck, link), `margin:0 0 ${lead ? 18 : 10}px;font-family:${SERIF};font-style:italic;font-size:${lead ? 19 : 16}px;line-height:${lead ? 27 : 23}px;color:${c.muted};${lead ? 'text-align:center;' : ''}`) : '')
      + (s.picture ? img(s.picture, width) : '')
      + (s.by ? p(`By ${inline(s.by, link)}`, `margin:0 0 8px;font-family:${SANS};font-size:13px;line-height:18px;color:${c.muted}`) : '')
      + bodyHtml(blocks, { size: lead ? 17 : 16, lh: lead ? 27 : 25, cap: lead, width })
      + (cut ? p(`<a href="${esc(web)}#${esc(s.slug)}" style="color:${c.spot};text-decoration:underline"><i>Continued in the web edition</i></a>`, text(15, 22)) : '')
      + (s.source ? p(`<a href="${esc(s.source.url)}"${link}>${esc(s.source.label ? plain(s.source.label) : `Read the source at ${domain(s.source.url)}`)}</a>`, `margin:0 0 14px;font-family:${SANS};font-size:14px;line-height:20px;color:${c.spot}`) : '');
  };

  const other = (b) => {
    if (b.type === 'briefs' || b.type === 'links') return list(b.items, 16, 24);
    if (b.type === 'quote') return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="padding:10px 24px 14px;font-family:${HEAD};font-size:25px;line-height:33px;color:${c.ink}">${inline(b.text, link)}${b.by ? `<br><span style="font-family:${SANS};font-size:13px;line-height:28px;color:${c.muted}">${inline(b.by, link)}</span>` : ''}</td></tr></table>`;
    if (b.type === 'numbers') return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${b.items.map((n, i) => `<tr><td width="150" valign="top" style="width:150px;padding:8px 14px 8px 0;${i ? `border-top:1px solid ${c.line};` : ''}font-family:${HEAD};font-weight:bold;font-size:32px;line-height:36px;color:${c.spot}">${inline(n.value, link)}</td><td valign="middle" style="padding:8px 0;${i ? `border-top:1px solid ${c.line};` : ''}font-family:${SERIF};font-size:16px;line-height:23px;color:${c.ink}">${inline(n.label, link)}</td></tr>`).join('')}</table>`;
    return bodyHtml(b.body, { size: 17, lh: 27, width: 600 });
  };

  // Two short stories share a row. The boxes are inline blocks, so they stack when the screen runs out.
  const pair = (a, b) => row(`<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td width="300" valign="top"><![endif]--><div class="col" style="display:inline-block;width:100%;max-width:300px;vertical-align:top;font-size:16px"><div class="in-l" style="padding:0 15px 0 0">${story(a, 'half')}</div></div><!--[if mso]></td><td width="300" valign="top"><![endif]--><div class="col col-r" style="display:inline-block;width:100%;max-width:300px;vertical-align:top;font-size:16px;box-sizing:border-box"><div class="in-r" style="padding:0 0 0 15px">${story(b, 'half')}</div></div><!--[if mso]></td></tr></table><![endif]-->`, '18px 20px 4px').replace('style="padding:18px 20px 4px"', 'style="padding:18px 20px 4px;font-size:0"');

  const short = (b) => b?.type === 'story' && Math.min(b.words, paper.siteUrl ? paper.email.storyWords : b.words) <= 130;
  const out = [];
  let leadDone = false;
  for (const s of e.sections) {
    if (s.name) out.push(row(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:4px solid ${c.ink};padding:7px 0 0;font-family:${SANS};font-weight:bold;font-size:17px;line-height:22px;color:${c.ink}"><h2 style="margin:0;font-size:17px;line-height:22px">${inline(s.name)}</h2></td></tr></table>`, '18px 20px 0'));
    for (let i = 0; i < s.blocks.length; i++) {
      const b = s.blocks[i];
      if (b.type === 'story' && !leadDone) { leadDone = true; out.push(row(story(b, 'lead'), '24px 20px 8px')); continue; }
      if (i && !out[out.length - 1].startsWith('<tr><td style="padding:0 20px">')) out.push(rule('1px solid'));
      if (short(b) && short(s.blocks[i + 1])) { out.push(pair(b, s.blocks[++i])); continue; }
      out.push(row(b.type === 'story' ? story(b, 'full') : other(b)));
    }
  }

  const f = `font-family:${SANS};font-size:13px;line-height:20px;color:${c.muted}`;
  const pre = plain(e.stories[0]?.deck || e.stories.slice(1).map((s) => s.headline).join('. ') || paper.motto);
  const html = `<!doctype html>
<html lang="${esc(paper.language)}" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only">
<title>${esc(subject(e))}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>
:root{color-scheme:light only}
body{margin:0;padding:0}
@media (min-width:640px){.col-r{border-left:1px solid ${c.line}}}
@media (max-width:639px){.col{max-width:100%!important}.in-l,.in-r{padding:0!important}.lead-head{font-size:35px!important;line-height:39px!important}}
</style>
${paper.siteUrl ? `<style>
@font-face{font-family:'Libre Caslon Condensed';font-weight:700;src:url(${esc(paper.siteUrl)}/fonts/libre-caslon-condensed-latin-600-normal.woff2) format('woff2')}
@font-face{font-family:'Libre Franklin';font-weight:400 700;src:url(${esc(paper.siteUrl)}/fonts/libre-franklin-latin-500-normal.woff2) format('woff2')}
</style>` : ''}
</head>
<body style="margin:0;padding:0;background-color:${c.paper}">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(pre)}${'&#847;&zwnj;&nbsp;'.repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${c.paper}" style="background-color:${c.paper}"><tr><td align="center">
<!--[if mso]><table role="presentation" width="640" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;margin:0 auto;text-align:left">
<tr><td align="center" style="padding:22px 20px 8px"><h1 style="margin:0;font-family:${HEAD};font-weight:bold;font-size:46px;line-height:50px;color:${c.ink}"><img src="${esc(nameplate.src)}" width="600" alt="${esc(paper.name)}" style="display:block;width:100%;max-width:600px;height:auto;border:0;font-family:${HEAD};font-weight:bold;font-size:46px;line-height:50px;text-align:center;color:${c.ink}"></h1></td></tr>
${rule('4px double')}
<tr><td align="center" style="padding:7px 20px;${f}">${longDate(e.date, paper.language)}, No. ${e.no}${e.meta.weather ? `<br>${inline(e.meta.weather, link)}` : `<br>${plural(e.stories.length, 'story')}, ${e.minutes} minute read`}</td></tr>
${rule('1px solid')}
${out.join('\n')}
${row('&nbsp;', '0 20px').replace('&nbsp;', '')}
${rule('4px double')}
<tr><td align="center" style="padding:14px 20px 34px;${f}">${web ? `<a href="${esc(web)}"${link}>Read this edition on the web</a><br>` : ''}${esc(paper.name)}${paper.editor ? `, edited by ${esc(paper.editor)}` : ''}${paper.postalAddress ? `<br>${esc(paper.postalAddress)}` : ''}${unsubscribe ? `<br><a href="${unsubscribe}"${link}>Unsubscribe</a>` : ''}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>
`;
  return html;
}

export const subject = (e) => plain(e.meta.subject || e.title);

export function renderText(paper, e, unsubscribe = '') {
  const out = [paper.name.toUpperCase(), `${longDate(e.date, paper.language)}, No. ${e.no}`, ''];
  const web = paper.siteUrl ? `${paper.siteUrl}/editions/${e.date}/` : '';
  const flat = (s) => plain(String(s).replace(/\[([^\]]+)\]\((\S+)\)/g, '$1 ($2)'));
  const blocks = (list) => list.forEach((b) => out.push(b.items ? b.items.map((x) => `- ${flat(x)}`).join('\n') : b.t === 'img' ? '' : flat(b.text) + (b.by ? `\n${flat(b.by)}` : ''), ''));
  for (const s of e.sections) {
    if (s.name) out.push(`== ${plain(s.name)} ==`, '');
    for (const b of s.blocks) {
      if (b.type === 'story') {
        out.push(plain(b.headline).toUpperCase(), ...(b.deck ? [flat(b.deck)] : []), '');
        blocks(b.body);
        if (b.source) out.push(b.source.url, '');
      } else if (b.type === 'numbers') out.push(...b.items.map((n) => `${plain(n.value)}: ${flat(n.label)}`), '');
      else if (b.type === 'quote') out.push(`“${flat(b.text).replace(/^“|”$/g, '')}”${b.by ? ` (${flat(b.by)})` : ''}`, '');
      else if (b.items) out.push(...b.items.map((x) => `- ${flat(x)}`), '');
      else blocks(b.body);
    }
  }
  if (web) out.push(`On the web: ${web}`);
  if (paper.postalAddress) out.push(paper.postalAddress);
  if (unsubscribe) out.push(`Unsubscribe: ${unsubscribe}`);
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** A draft message with its pictures inside, for opening in a desktop mail app. */
export function renderEml({ subject: s, html, text, images }) {
  const b64 = (x) => Buffer.from(x).toString('base64').replace(/.{76}/g, '$&\r\n');
  const enc = (x) => (x.match(/[\s\S]{1,10}/gu) || ['']).map((w) => `=?utf-8?B?${Buffer.from(w).toString('base64')}?=`).join('\r\n ');
  const part = (type, data, extra = '') => `Content-Type: ${type}\r\nContent-Transfer-Encoding: base64\r\n${extra}\r\n${b64(data)}\r\n`;
  return [`Subject: ${enc(s)}`, 'X-Unsent: 1', 'MIME-Version: 1.0', 'Content-Type: multipart/related; boundary="rel"; type="multipart/alternative"', '',
    '--rel', 'Content-Type: multipart/alternative; boundary="alt"', '',
    '--alt', part('text/plain; charset=utf-8', text), '--alt', part('text/html; charset=utf-8', html), '--alt--', '',
    ...images.flatMap((i) => ['--rel', part(i.type, i.data, `Content-ID: <${i.cid}>\r\nContent-Disposition: inline; filename="${i.cid}"\r\n`)]), '--rel--', ''].join('\r\n');
}
