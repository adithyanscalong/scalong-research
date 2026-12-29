// npm run send              makes a draft in Resend and sends nothing
// npm run send -- --test me@example.com   sends one copy to you
// npm run send -- --go      sends to every subscriber
// Add a date (2026-12-30) to choose an edition; the default is the latest.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, settings, published, shortDate } from './paper.js';
import { emailFor, missingPictures } from './press.js';
import { CLIP } from './email.js';

const API = process.env.RESEND_API_URL || 'https://api.resend.com';
const LOG = process.env.SENT_LOG || path.join(ROOT, 'sent.json');
const stop = (m) => { console.error(m); process.exit(1); };

async function call(route, body) {
  const r = await fetch(API + route, { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Resend said no (${r.status}): ${j.message || 'no reason given'}`);
  return j;
}

const args = process.argv.slice(2);
const go = args.includes('--go');
const at = args.indexOf('--test');
const to = at >= 0 ? args[at + 1] : '';
const date = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
const unknown = args.filter((a, i) => !['--go', '--test'].includes(a) && a !== date && !(at >= 0 && i === at + 1));
if (unknown.length) stop(`I don't know "${unknown[0]}". Use --test you@example.com, --go, or a date.`);
if (at >= 0 && !/^\S+@\S+\.\S+$/.test(to || '')) stop('Put an address after --test.');
if (at >= 0 && go) stop('Use either --test or --go, not both.');
const need = ['RESEND_API_KEY', 'MAIL_FROM', ...(to ? [] : ['RESEND_SEGMENT_ID'])].filter((k) => !process.env[k]);
if (need.length) stop(`Missing in .env: ${need.join(', ')}. Copy .env.example to .env and fill it in.`);

const paper = settings();
const e = published().filter((x) => !date || x.date === date).pop();
if (!e) stop(date ? `There is no published edition for ${date}.` : 'There is no published edition yet.');
const missing = missingPictures(e);
if (missing.length) stop(`Not sent. These pictures are missing from editions/pictures: ${missing.join(', ')}`);
const sent = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, 'utf8')) : {};

try {
  if (to) {
    const m = await emailFor(paper, e, { mode: 'attached' });
    await call('/emails', { from: process.env.MAIL_FROM, to, subject: `[Test] ${m.subject}`, html: m.html, text: m.text, attachments: m.images.map((i) => ({ filename: i.cid, content: i.data.toString('base64'), content_type: i.type, content_id: i.cid })) });
    console.log(`Sent a test of ${shortDate(e.date)} to ${to}.`);
  } else {
    if (!paper.siteUrl) stop('Set siteUrl in newspaper.json first. Pictures and "continued" links in the email come from the website.');
    if (go && sent[e.date]) stop(`${shortDate(e.date)} already went out on ${sent[e.date].at}. Nothing was sent.`);
    const m = await emailFor(paper, e, { mode: 'hosted', unsubscribe: '{{{RESEND_UNSUBSCRIBE_URL}}}' });
    if (m.bytes > CLIP) stop(`Not sent. The email is ${Math.round(m.bytes / 1024)} KB and Gmail cuts mail off at about 102 KB. Lower the word limits in newspaper.json.`);
    if (go) {
      const page = `${paper.siteUrl}/editions/${e.date}/`;
      const live = await fetch(page, { method: 'HEAD', signal: AbortSignal.timeout(20000) }).then((r) => r.ok, () => false);
      if (!live) stop(`Not sent. ${page} is not online yet, so the email's pictures and links would be broken.`);
    }
    const b = await call('/broadcasts', { segment_id: process.env.RESEND_SEGMENT_ID, from: process.env.MAIL_FROM, name: `${paper.name} ${e.date}`, subject: m.subject, html: m.html, text: m.text });
    if (go) {
      // Logged before sending: if the connection drops midway, a second run must not mail everyone twice.
      sent[e.date] = { at: new Date().toISOString(), id: b.id };
      fs.writeFileSync(LOG, `${JSON.stringify(sent, null, 2)}\n`);
      await call(`/broadcasts/${b.id}/send`, {});
      console.log(`${shortDate(e.date)} is on its way to your subscribers.`);
    } else console.log(`Draft made in Resend for ${shortDate(e.date)}. Nothing was sent. Run again with --go to send it.`);
  }
} catch (err) { stop(`${err.message}${go && sent[e.date] ? `\nCheck the broadcast in Resend before trying again. If it did not go out, remove ${e.date} from sent.json.` : ''}`); }
