// Puts an edition through the press: one source, every format. Used by the build, the desk and the sender.
import fs from 'node:fs';
import path from 'node:path';
import { PICTURES } from './paper.js';
import { nameplate, onPaper } from './type.js';
import { renderEmail, renderText, renderEml, subject } from './email.js';

const plates = new Map();
export async function plateFor(paper, e) {
  const key = `${paper.name}|${e.stock}`;
  if (!plates.has(key)) plates.set(key, await nameplate(paper.name, e.colours));
  return plates.get(key);
}

export const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp' };
const mime = (name) => TYPES[path.extname(name).toLowerCase()] || 'application/octet-stream';

const localNames = (e) => [...new Set([...e.stories.flatMap((s) => [s.picture, ...s.body]), ...e.sections.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'note' ? b.body : [])))]
  .filter((p) => p?.src && !/^https?:/i.test(p.src)).map((p) => p.src.replace(/^.*[\\/]/, '')))];
const tintName = (name, e) => `${name.replace(/\.[^.]+$/, '')}.${e.stock}.png`;
const tints = new Map();

/** The edition's own pictures, printed on its paper colour for the email. */
export async function tintedPictures(e) {
  const out = new Map();
  for (const name of localNames(e)) {
    const file = path.join(PICTURES, name);
    if (!fs.existsSync(file) || !['image/png', 'image/jpeg'].includes(mime(name))) continue;
    const key = `${name}|${e.stock}|${fs.statSync(file).mtimeMs}`;
    if (!tints.has(key)) tints.set(key, await onPaper(fs.readFileSync(file), mime(name), e.colours.paper));
    if (tints.get(key)) out.set(tintName(name, e), tints.get(key));
  }
  return out;
}

/** mode: 'hosted' (pictures live on the site), 'inline' (data: addresses) or 'attached' (cid:, for .eml and test sends). */
export async function emailFor(paper, e, { mode = paper.siteUrl ? 'hosted' : 'inline', unsubscribe = '' } = {}) {
  const plate = await plateFor(paper, e);
  const images = new Map();
  const tinted = await tintedPictures(e);
  const address = (name, read) => {
    if (mode === 'hosted') return `${paper.siteUrl}/${name === 'nameplate.png' ? `nameplate-${e.stock}.png` : `pictures/${name}`}`;
    if (!images.has(name)) { const data = read(); if (!data) return ''; images.set(name, { cid: name, type: mime(name), data }); }
    const i = images.get(name);
    return mode === 'attached' ? `cid:${name}` : `data:${i.type};base64,${i.data.toString('base64')}`;
  };
  const html = renderEmail(paper, e, {
    asset: (name) => (tinted.has(tintName(name, e)) ? address(tintName(name, e), () => tinted.get(tintName(name, e))) : address(name, () => { const f = path.join(PICTURES, name); return fs.existsSync(f) ? fs.readFileSync(f) : null; })),
    nameplate: { ...plate, src: address('nameplate.png', () => plate.png) }, unsubscribe,
  });
  // What counts towards Gmail's limit is the markup, not pictures pasted into it.
  const bytes = Buffer.byteLength(html.replace(/data:image\/[^"]+/g, ''));
  return { html, text: renderText(paper, e, unsubscribe), subject: subject(e), images: [...images.values()], bytes };
}

export async function emlFor(paper, e) {
  return renderEml(await emailFor(paper, e, { mode: 'attached' }));
}

/** Local pictures an edition mentions but that are not in the pictures folder. */
export function missingPictures(e) {
  return localNames(e).filter((n) => !fs.existsSync(path.join(PICTURES, n)));
}
