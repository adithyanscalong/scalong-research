import { halftone } from '/halftone.js';

const $ = (id) => document.getElementById(id);
const text = $('text'); const frame = document.querySelector('.frame'); const page = $('page');
let date = ''; let view = 'web'; let proof = null; let ticket = 0; let dirty = false;

async function api(path, options = {}) {
  const r = await fetch(path, options).catch(() => { throw new Error('The desk has stopped. Run npm run desk again.'); });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
}
let hide;
function say(message, ms = 7000) { $('notice').textContent = message; $('notice').hidden = false; clearTimeout(hide); hide = setTimeout(() => { $('notice').hidden = true; }, ms); }
const guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { say(e.message); return undefined; } };

// Saving. Writes are queued so an older one can never land on top of a newer one.
let queue = Promise.resolve(); let timer;
function save() {
  clearTimeout(timer);
  const d = date; const body = text.value;
  queue = queue.catch(() => {}).then(async () => {
    if (!d || (d === date && !dirty)) return;
    if (d === date) dirty = false;
    try { await api(`/api/edition?date=${d}`, { method: 'PUT', body }); } catch (e) { if (d === date) { dirty = true; $('state').textContent = 'Not saved'; } throw e; }
    if (d === date && !dirty) $('state').textContent = proof?.draft ? 'Draft saved' : 'Saved';
    if (d === date && / \(new\)$/.test($('pick').selectedOptions[0]?.text || '')) await list();
  });
  return queue;
}
async function refresh() {
  const mine = ++ticket;
  const p = await api(`/api/preview?date=${date}`, { method: 'POST', body: text.value });
  if (mine !== ticket) return;
  proof = p; show();
}
text.addEventListener('input', () => { dirty = true; $('state').textContent = 'Saving'; clearTimeout(timer); timer = setTimeout(guard(async () => { await Promise.all([save(), refresh()]); }), 450); });
addEventListener('beforeunload', (e) => { if (dirty) { save().catch(() => {}); e.preventDefault(); } });

function show() {
  if (!proof) return;
  const y = page.contentWindow?.scrollY || 0; const was = page.dataset.view;
  page.onload = () => { if (was === view) page.contentWindow.scrollTo(0, y); };
  page.dataset.view = view;
  page.srcdoc = view === 'email' ? proof.email : proof.web;
  fit();
  const f = $('facts'); f.classList.toggle('warn', proof.tooBig || proof.missing.length > 0);
  f.textContent = proof.missing.length ? `Missing picture: ${proof.missing[0]}` : proof.tooBig ? `Email is ${proof.kb} KB. Gmail cuts off at 102`
    : `No. ${proof.no}, ${proof.stories} ${proof.stories === 1 ? 'story' : 'stories'}, ${proof.minutes} min. Email ${proof.kb} KB of 102`;
  document.documentElement.style.setProperty('--paper', proof.colours.paper);
  frame.style.background = view === 'web' ? proof.colours.paper : '';
}
// The website proof is always laid out at desktop width, then scaled to the space there is.
function fit() {
  const w = view === 'web' ? Math.max(1280, frame.clientWidth) : view === 'phone' ? 390 : 700;
  const k = Math.min(1, frame.clientWidth / w);
  Object.assign(page.style, { width: `${w}px`, height: `${frame.clientHeight / k}px`, transform: k < 1 ? `scale(${k})` : 'none' });
}
addEventListener('resize', fit);
document.querySelectorAll('button[data-view]').forEach((b) => b.addEventListener('click', () => {
  view = b.dataset.view; document.querySelectorAll('button[data-view]').forEach((x) => x.setAttribute('aria-pressed', x === b)); show();
}));

async function list() {
  const d = await api('/api/editions');
  $('name').textContent = d.name; document.title = `${d.name}: the desk`;
  $('pick').replaceChildren(...d.editions.map((e) => new Option(`${e.date}${e.draft ? ' (draft)' : ''} ${e.title}`, e.date)));
  if (date && !d.editions.some((e) => e.date === date)) $('pick').prepend(new Option(`${date} (new)`, date));
  $('pick').value = date;
  return d;
}
async function open(d) {
  if (dirty) await save();
  const e = await api(`/api/edition?date=${d}`);
  date = d; text.value = e.text; dirty = false; $('state').textContent = ''; $('eml').href = `/api/eml?date=${d}`;
  await list(); await refresh(); $('state').textContent = proof.draft ? 'Draft' : 'Published';
  if (!e.exists) { text.focus(); const at = text.value.indexOf('Your lead headline'); if (at >= 0) text.setSelectionRange(at, at + 18); }
}
$('pick').addEventListener('change', guard(() => open($('pick').value)));
$('start').addEventListener('click', guard(async () => { if (!$('date').value) return say('Choose a date first.'); return open($('date').value); }));

// Insert text so that undo still works, on its own lines.
function insert(s, select) {
  text.focus();
  const at = text.selectionStart; const before = text.value.slice(0, at);
  const lead = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : '';
  document.execCommand('insertText', false, `${lead}${s}\n`);
  if (select) { const i = text.value.indexOf(select, at); if (i >= 0) text.setSelectionRange(i, i + select.length); }
}
const PIECES = {
  story: ['# New headline\n> One sentence that says why it matters.\n\nThe story.', 'New headline'], section: ['== Section name', 'Section name'],
  briefs: ['== In brief\n- First brief\n- Second brief', 'First brief'], links: ['== Worth your time\n- [Title](https://example.com), why it is worth reading', '[Title](https://example.com), why it is worth reading'],
  numbers: ['== By the numbers\n42% | what the figure means\n3 | another one', '42% | what the figure means'], quote: ['> The words worth repeating.\n> -- Who said it', 'The words worth repeating.'],
};
document.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => insert(...PIECES[b.dataset.add])));

// Pictures are resized here and, unless the box is unticked, screened into press dots.
async function engrave(file) {
  if (!file.type.startsWith('image/')) throw new Error('That is not a picture.');
  let bmp; try { bmp = await createImageBitmap(file); } catch { throw new Error('That picture format can’t be opened. Try PNG or JPEG.'); }
  const dots = $('dots').checked; const w = Math.min(1200, dots ? 1200 : bmp.width); const h = Math.round((bmp.height * w) / bmp.width);
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }); const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, w, h);
  if (dots) { const px = g.getImageData(0, 0, w, h); halftone(px.data, w, h, 7); g.putImageData(px, 0, 0); }
  const blob = await new Promise((r) => { c.toBlob(r, 'image/jpeg', dots ? 0.72 : 0.85); });
  const { name } = await api(`/api/picture?name=${encodeURIComponent(file.name || 'picture')}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
  insert(`![Caption](${name})`, 'Caption');
}
const pictures = guard(async (files) => { for (const f of files) await engrave(f); });
$('pic').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', () => { pictures([...$('file').files]); $('file').value = ''; });
text.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); text.classList.add('over'); } });
text.addEventListener('dragleave', () => text.classList.remove('over'));
text.addEventListener('drop', (e) => { text.classList.remove('over'); if (e.dataTransfer.files.length) { e.preventDefault(); pictures([...e.dataTransfer.files]); } });
text.addEventListener('paste', guard(async (e) => {
  if (e.clipboardData.files.length) { e.preventDefault(); return pictures([...e.clipboardData.files]); }
  const url = e.clipboardData.getData('text').trim();
  const at = text.selectionStart; const line = text.value.slice(text.value.lastIndexOf('\n', at - 1) + 1, at);
  if (!/^https?:\/\/[^\s()]+$/.test(url) || !/^(\s*|- )$/.test(line)) return undefined;
  // The address goes in at once; the title replaces it when it arrives, if the text is still there.
  const home = date; const { title } = await api(`/api/title?url=${encodeURIComponent(url)}`);
  const i = text.value.indexOf(url, Math.max(0, at - 5));
  if (!title || i < 0 || date !== home || text.value.slice(i - 2, i) === '](') return undefined;
  text.focus(); text.setSelectionRange(i, i + url.length); document.execCommand('insertText', false, `[${title}](${url})`);
  return undefined;
}));

$('copy').addEventListener('click', guard(async () => {
  await save();
  const m = await api(`/api/email?date=${date}`);
  const inner = new DOMParser().parseFromString(m.html, 'text/html').body.innerHTML;
  await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([inner], { type: 'text/html' }), 'text/plain': new Blob([m.text], { type: 'text/plain' }) })]);
  say(`Copied. Paste it into a new message. Subject: ${m.subject}`);
}));
$('eml').addEventListener('click', (e) => { if (dirty) { e.preventDefault(); guard(async () => { await save(); $('eml').click(); })(); } });
$('publish').addEventListener('click', guard(async () => {
  $('publish').disabled = true; $('state').textContent = 'Printing';
  try {
    dirty = true; await save();
    const r = await api(`/api/publish?date=${date}`, { method: 'POST' });
    await open(date);
    const where = { pushed: 'Published and sent to your repository. The website updates in a minute or two.', saved: 'Published on this computer. Connect a GitHub repository to put it online.', local: 'Published to dist/site on this computer.' }[r.online];
    say([where, ...r.warnings].join(' '), 12000);
  } finally { $('publish').disabled = false; if ($('state').textContent === 'Printing') $('state').textContent = ''; }
}));

guard(async () => { const d = await list(); $('date').value = d.today; await open(d.editions[0]?.date || d.today); })();
