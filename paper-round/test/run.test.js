// Runs the real build, sender and desk against a throwaway folder and a pretend mail service.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'paper-test-'));
fs.mkdirSync(path.join(dir, 'pictures'));
fs.copyFileSync(path.join(ROOT, 'editions/pictures/first-delivery.png'), path.join(dir, 'pictures/p.png'));
const long = 'A sentence with a few words in it. '.repeat(3000);
fs.writeFileSync(path.join(dir, '2026-01-05.md'), `# Lead & "quotes"\n> Deck\n![Pic](p.png)\n${long}\n\n# Two\nText.\n\n# Three\nText.`);
fs.writeFileSync(path.join(dir, '2026-01-06.md'), 'Draft: yes\n# Secret');
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

const got = [];
const mock = http.createServer(async (req, res) => { let b = ''; for await (const c of req) b += c; got.push({ url: req.url, method: req.method, body: b && JSON.parse(b) }); res.setHeader('Content-Type', 'application/json'); res.end('{"id":"b1"}'); });
await new Promise((r) => { mock.listen(0, '127.0.0.1', r); }); test.after(() => mock.close());
const at = `http://127.0.0.1:${mock.address().port}`;
const env = { ...process.env, EDITIONS_DIR: dir, SITE_URL: at, RESEND_API_URL: at, RESEND_API_KEY: 'test', RESEND_SEGMENT_ID: 'seg', MAIL_FROM: 'Paper <a@example.com>', SENT_LOG: path.join(dir, 'sent.json'), DESK_NO_GIT: '1', OUT_DIR: path.join(dir, 'dist') };
const node = (file, args = [], extra = {}) => new Promise((resolve) => { const p = spawn(process.execPath, [path.join(ROOT, file), ...args], { env: { ...env, ...extra } }); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => resolve({ code, out })); });

test('a long edition fits in Gmail and jumps to the website; drafts stay private', async () => {
  process.env.EDITIONS_DIR = dir; process.env.SITE_URL = at;
  const { build } = await import('../src/build.js');
  const out = path.join(dir, 'out'); const r = await build(out);
  assert.equal(r.count, 1); assert.deepEqual(r.warnings, []);
  const mail = fs.readFileSync(path.join(out, 'mail/2026-01-05.html'), 'utf8');
  assert.ok(Buffer.byteLength(mail) < 102 * 1024); assert.match(mail, /Continued in the web edition/);
  const styles = [...mail.matchAll(/<style>([\s\S]*?)<\/style>/g)].reduce((n, m) => n + m[1].length, 0); assert.ok(styles < 16384);
  assert.doesNotMatch(mail, /undefined|\[object/);
  const images = [...mail.matchAll(new RegExp(`src="${at}/([^"]+)"`, 'g'))].map((m) => m[1]); assert.equal(images.length, 2);
  for (const f of images) assert.ok(fs.existsSync(path.join(out, 'site', f)), f);
  for (const page of ['index.html', 'editions/2026-01-05/index.html', 'newsstand/index.html']) {
    const html = fs.readFileSync(path.join(out, 'site', page), 'utf8'); assert.doesNotMatch(html, /undefined|\[object|Secret/);
    for (const [, u] of html.matchAll(/(?:href|src)="([^"#]+)/g)) if (!/^https?:/.test(u)) assert.ok(fs.existsSync(path.join(out, 'site', path.dirname(page), u)), `${page} -> ${u}`);
  }
  assert.match(fs.readFileSync(path.join(out, 'mail/2026-01-05.eml'), 'utf8'), /^X-Unsent: 1/m);
});

test('sending: draft by default, test to one, never twice', async () => {
  let r = await node('src/send.js'); assert.equal(r.code, 0, r.out); assert.match(r.out, /Nothing was sent/); assert.ok(!got.some((g) => g.url.endsWith('/send')));
  assert.match(got.find((g) => g.url === '/broadcasts').body.html, /\{\{\{RESEND_UNSUBSCRIBE_URL\}\}\}/);
  r = await node('src/send.js', ['--test', 'me@example.com']); assert.equal(r.code, 0, r.out);
  const m = got.find((g) => g.url === '/emails').body; assert.equal(m.to, 'me@example.com'); assert.equal(m.attachments.length, 2); assert.match(m.html, /src="cid:nameplate\.png"/);
  r = await node('src/send.js', ['--go']); assert.equal(r.code, 0, r.out); assert.equal(got.filter((g) => g.url === '/broadcasts/b1/send').length, 1);
  r = await node('src/send.js', ['--go']); assert.equal(r.code, 1); assert.match(r.out, /already went out/); assert.equal(got.filter((g) => g.url === '/broadcasts/b1/send').length, 1);
  assert.equal((await node('src/send.js', ['--gо'])).code, 1); assert.equal((await node('src/send.js', ['2026-01-06'])).code, 1);
  assert.match((await node('src/send.js', [], { RESEND_API_KEY: '' })).out, /Missing in \.env/);
});

test('the desk saves, previews, publishes and refuses strangers', async (t) => {
  const port = 20000 + (process.pid % 20000); const url = `http://127.0.0.1:${port}`;
  const p = spawn(process.execPath, [path.join(ROOT, 'desk/server.js')], { env: { ...env, PORT: port } }); t.after(() => p.kill());
  await new Promise((r) => { p.stdout.once('data', r); });
  const call = (u, method = 'GET', body, headers = {}) => fetch(url + u, { method, body, headers: { Origin: url, ...headers } });
  assert.equal((await call('/api/edition?date=2026-01-07', 'PUT', 'Draft: yes\n# New one\nHi.')).status, 200);
  const v = await (await call('/api/preview?date=2026-01-07', 'POST', '# New one\nHi.')).json(); assert.equal(v.no, 2); assert.match(v.web, /New one/); assert.match(v.email, /New one/);
  const pub = await (await call('/api/publish?date=2026-01-07', 'POST')).json(); assert.equal(pub.count, 2, JSON.stringify(pub)); assert.equal(pub.online, 'local');
  assert.doesNotMatch(fs.readFileSync(path.join(dir, '2026-01-07.md'), 'utf8'), /Draft/);
  const pic = await (await call('/api/picture?name=../../evil.png', 'POST', new Uint8Array([1, 2]), { 'Content-Type': 'image/png' })).json(); assert.match(pic.name, /^[a-z0-9-]+\.png$/); assert.ok(fs.existsSync(path.join(dir, 'pictures', pic.name)));
  assert.equal((await call('/api/edition?date=../../x', 'PUT', 'x')).status, 400);
  assert.equal((await call('/api/edition?date=2026-01-07', 'PUT', 'x', { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await call('/site/pictures/..%2f..%2fpackage.json')).status, 404);
  assert.equal((await call('/api/preview?date=2026-01-07', 'POST', '')).status, 200);
});
