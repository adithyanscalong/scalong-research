// The writing desk: a small local page. It listens on this computer only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT, EDITIONS, PICTURES, settings, load, fileFor, sourceDates, published, number, today, longDate } from '../src/paper.js';
import { isDate, slugify } from '../src/parse.js';
import { editionPage } from '../src/web.js';
import { nameWidth, fontFile } from '../src/type.js';
import { emailFor, emlFor, missingPictures, TYPES } from '../src/press.js';
import { CLIP, renderText } from '../src/email.js';
import { build, css, icon } from '../src/build.js';
import { TEMPLATE } from '../src/new.js';

const run = promisify(execFile);
const PORT = Number(process.env.PORT) || 4646;
const send = (res, code, type, body, extra = {}) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra }); res.end(body); };
const json = (res, body, code = 200) => send(res, code, 'application/json; charset=utf-8', JSON.stringify(body));
const problem = (message, code = 400) => Object.assign(new Error(message), { code });

async function read(req, limit = 25e6) {
  const parts = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw problem('That file is too large. The limit is 25 MB.', 413); parts.push(c); }
  return Buffer.concat(parts);
}
const checked = (d) => { if (!isDate(d)) throw problem('That is not a date.'); return d; };

/** The edition as it would appear among the published ones, with its number. */
function inPlace(date, text) {
  const e = load(date, text);
  number([...published().filter((x) => x.date !== date), e].sort((a, b) => a.date.localeCompare(b.date)));
  return e;
}

async function preview(date, text) {
  const paper = settings(); const e = inPlace(date, text);
  const mail = await emailFor(paper, e, { mode: 'inline' });
  return {
    web: editionPage(paper, e, { root: '/site/', nameEm: await nameWidth(paper.name) }), email: mail.html,
    stories: e.stories.length, words: e.words, minutes: e.minutes, kb: Math.max(1, Math.round(mail.bytes / 1024)), tooBig: mail.bytes > CLIP,
    no: e.no, dateline: longDate(e.date, paper.language), missing: missingPictures(e), colours: e.colours, stock: e.stock, draft: e.draft,
  };
}

async function publish(date) {
  const file = fileFor(date);
  const text = fs.readFileSync(file, 'utf8');
  if (!load(date, text).sections.length) throw problem('This edition is empty. Write a headline first.');
  fs.writeFileSync(file, text.replace(/^draft\s*:.*\r?\n?/im, ''));
  const r = await build(process.env.OUT_DIR || undefined);
  let online = 'local';
  if (!process.env.DESK_NO_GIT && fs.existsSync(path.join(ROOT, '.git'))) {
    const git = (...a) => run('git', ['-C', ROOT, ...a], { timeout: 60000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
    try {
      await git('add', '--', 'editions');
      const { stdout } = await git('diff', '--cached', '--name-only', '--', 'editions');
      if (stdout.trim()) await git('commit', '-m', `Edition ${date}`, '--', 'editions');
      online = 'saved';
      if ((await git('remote')).stdout.trim()) { await git('push', '-u', 'origin', 'HEAD'); online = 'pushed'; }
    } catch (err) { r.warnings.push(`Git: ${String(err.stderr || err.message).trim().split('\n').pop()}`); }
  }
  return { ...r, online };
}

async function linkTitle(url) {
  if (!/^https?:\/\//i.test(url || '')) throw problem('That is not a web address.');
  const r = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-title)', Accept: 'text/html' } });
  if (!r.ok || !/html/.test(r.headers.get('content-type') || '')) return '';
  const reader = r.body.getReader(); const dec = new TextDecoder(); let s = '';
  while (s.length < 3e5) { const { done, value } = await reader.read(); if (done) break; s += dec.decode(value, { stream: true }); if (/<\/title>/i.test(s)) break; }
  reader.cancel().catch(() => {});
  const m = s.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', hellip: '…' };
  return m ? m[1].replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&(\w+);/g, (a, n) => named[n] ?? a).replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 160) : '';
}

const staticFile = (res, dir, name, type) => {
  const f = path.join(dir, path.basename(name));
  if (!fs.existsSync(f)) return send(res, 404, 'text/plain', 'Not found');
  return send(res, 200, type || TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', fs.readFileSync(f));
};

const server = http.createServer(async (req, res) => {
  try {
    // Only this computer's own page may talk to the desk, not a website open in another tab.
    const host = (req.headers.host || '').replace(/:\d+$/, '');
    if (!['localhost', '127.0.0.1'].includes(host)) throw problem('Open the desk at http://localhost.', 403);
    if (req.method !== 'GET' && req.headers.origin !== `http://${req.headers.host}`) throw problem('Not allowed from another site.', 403);
    const url = new URL(req.url, 'http://localhost'); const p = decodeURIComponent(url.pathname); const q = url.searchParams;
    const route = `${req.method} ${p}`;
    if (route === 'GET /') return staticFile(res, path.join(ROOT, 'desk'), 'index.html', 'text/html; charset=utf-8');
    if (route === 'GET /desk.js') return staticFile(res, path.join(ROOT, 'desk'), 'desk.js', 'text/javascript; charset=utf-8');
    if (route === 'GET /desk.css') return staticFile(res, path.join(ROOT, 'desk'), 'desk.css', 'text/css; charset=utf-8');
    if (route === 'GET /halftone.js') return staticFile(res, path.join(ROOT, 'src'), 'halftone.js', 'text/javascript; charset=utf-8');
    if (route === 'GET /site/style.css') return send(res, 200, 'text/css; charset=utf-8', css());
    if (route === 'GET /site/icon.svg' || route === 'GET /favicon.ico') return send(res, 200, 'image/svg+xml', icon(settings()));
    let m;
    if (req.method === 'GET' && (m = p.match(/^\/site\/fonts\/([a-z0-9-]+?)-(latin|latin-ext)-(\d+)-(normal|italic)\.woff2$/))) return send(res, 200, 'font/woff2', fs.readFileSync(fontFile(m[1], m[2], m[3], m[4])));
    if (req.method === 'GET' && p.startsWith('/site/pictures/')) return staticFile(res, PICTURES, p);
    if (route === 'GET /api/editions') {
      return json(res, { today: today(), name: settings().name, siteUrl: settings().siteUrl, editions: sourceDates().reverse().map((d) => { const e = load(d); return { date: d, title: e.title, draft: e.draft }; }) });
    }
    if (route === 'GET /api/edition') { const d = checked(q.get('date')); const f = fileFor(d); return json(res, { date: d, exists: fs.existsSync(f), text: fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : TEMPLATE }); }
    if (route === 'PUT /api/edition') {
      const f = fileFor(checked(q.get('date'))); fs.mkdirSync(EDITIONS, { recursive: true });
      fs.writeFileSync(`${f}.tmp`, await read(req, 2e6)); fs.renameSync(`${f}.tmp`, f); return json(res, { saved: true });
    }
    if (route === 'POST /api/preview') return json(res, await preview(checked(q.get('date')), (await read(req, 2e6)).toString('utf8')));
    if (route === 'POST /api/picture') {
      const type = Object.entries(TYPES).find(([, t]) => t === req.headers['content-type']);
      if (!type) throw problem('Use a PNG, JPEG, GIF or WebP picture.');
      const data = await read(req); const base = slugify((q.get('name') || 'picture').replace(/\.[^.]*$/, '')); fs.mkdirSync(PICTURES, { recursive: true });
      let name = base + type[0]; for (let n = 2; fs.existsSync(path.join(PICTURES, name)); n++) name = `${base}-${n}${type[0]}`;
      fs.writeFileSync(path.join(PICTURES, name), data); return json(res, { name });
    }
    if (route === 'GET /api/title') return json(res, { title: await linkTitle(q.get('url')).catch((e) => { if (e.code) throw e; return ''; }) });
    if (route === 'POST /api/publish') return json(res, await publish(checked(q.get('date'))));
    if (route === 'GET /api/email') { const paper = settings(); const e = inPlace(checked(q.get('date'))); const x = await emailFor(paper, e); return json(res, { html: x.html, text: renderText(paper, e), subject: x.subject }); }
    if (route === 'GET /api/eml') { const d = checked(q.get('date')); return send(res, 200, 'message/rfc822', await emlFor(settings(), inPlace(d)), { 'Content-Disposition': `attachment; filename="${d}.eml"` }); }
    return json(res, { error: 'Not found' }, 404);
  } catch (e) {
    if (!Number.isInteger(e.code)) console.error(e);
    return json(res, { error: e.message }, Number.isInteger(e.code) ? e.code : 500);
  }
});
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `The desk is already open at http://localhost:${PORT}` : e.message); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => console.log(`The desk is open: http://localhost:${PORT}`));
