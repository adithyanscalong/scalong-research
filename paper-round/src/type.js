// The nameplate and share card, drawn from real type. Email clients drop web fonts, so the
// nameplate travels as a picture there.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { Resvg } from '@resvg/resvg-js';
import wawoff from 'wawoff2';
import { esc, plain } from './parse.js';

const require = createRequire(import.meta.url);
export const fontFile = (pkg, subset, weight, style = 'normal') =>
  path.join(path.dirname(require.resolve(`@fontsource/${pkg}/package.json`)), 'files', `${pkg}-${subset}-${weight}-${style}.woff2`);

let fonts;
async function ttf() {
  if (fonts) return fonts;
  const dir = path.join(os.tmpdir(), 'paper-round-type');
  fs.mkdirSync(dir, { recursive: true });
  fonts = [];
  for (const [pkg, w] of [['grenze-gotisch', 600], ['libre-caslon-condensed', 600], ['libre-franklin', 600]]) {
    for (const subset of ['latin', 'latin-ext']) {
      const src = fs.readFileSync(fontFile(pkg, subset, w));
      const out = path.join(dir, `${crypto.createHash('sha1').update(src).digest('hex').slice(0, 12)}.ttf`);
      if (!fs.existsSync(out)) {
        const tmp = `${out}.${process.pid}`;
        fs.writeFileSync(tmp, Buffer.from(await wawoff.decompress(src)));
        fs.renameSync(tmp, out);
      }
      fonts.push(out);
    }
  }
  return fonts;
}

async function draw(svg, width) {
  const fontFiles = await ttf();
  const r = new Resvg(svg, { font: { fontFiles, loadSystemFonts: false }, ...(width ? { fitTo: { mode: 'width', value: width } } : {}) });
  return { box: r.getBBox(), png: () => Buffer.from(r.render().asPng()) };
}

const NAME = 'font-family="Grenze Gotisch" font-weight="600"';
const box = async (text, attrs) => (await draw(`<svg xmlns="http://www.w3.org/2000/svg" width="6000" height="300"><text x="50" y="180" font-size="100" ${attrs}>${esc(text)}</text></svg>`)).box
  || { x: 0, y: 0, width: 100, height: 100 };

/** Width of the name in ems, so the website can fit it to the page without a script. */
export const nameWidth = async (name) => (await box(name, NAME)).width / 100;

export async function nameplate(name, c) {
  const b = await box(name, NAME);
  const w = 1200; const scale = Math.min((w - 8) / b.width, 2.6);
  const h = Math.ceil(b.height * scale + 16);
  const x = (w - b.width * scale) / 2 - b.x * scale; const y = 8 - b.y * scale;
  return { png: (await draw(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${c.paper}"/><g transform="translate(${x} ${y}) scale(${scale})"><text x="50" y="180" font-size="100" ${NAME} fill="${c.ink}">${esc(name)}</text></g></svg>`)).png(), width: 600, height: Math.round(h / 2) };
}

/** Prints a picture onto the paper colour. Browsers do this with a blend mode; mail apps can't. */
export async function onPaper(data, type, paper) {
  const uri = `data:${type};base64,${data.toString('base64')}`;
  const svg = (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${paper}"/><image href="${uri}" width="${w}" height="${h}" style="mix-blend-mode:multiply"/></svg>`;
  const size = pictureSize(data);
  if (!size) return null;
  const w = Math.min(1200, size.width);
  return (await draw(svg(w, Math.round((size.height * w) / size.width)))).png();
}

/** Reads width and height from PNG or JPEG bytes. */
export function pictureSize(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += m === 0xff ? 1 : 2 + (m >= 0xd0 && m <= 0xd9 ? 0 : b.readUInt16BE(i + 2));
  }
  return null;
}

export async function shareCard(paper, edition, dateline) {
  const c = edition.colours;
  const words = plain(edition.title).split(' '); const lines = [''];
  const size = edition.title.length > 60 ? 78 : 98; const max = Math.floor(1080 / (size * 0.42));
  for (const w of words) { const l = lines.length - 1; if ((lines[l] + w).length > max && lines[l]) lines.push(w); else lines[l] = `${lines[l]} ${w}`.trim(); }
  const shown = lines.slice(0, 3); if (lines.length > 3) shown[2] += '…';
  const nb = await box(paper.name, NAME); const ns = Math.min(1, 1040 / nb.width);
  const top = 370 + (3 - shown.length) * size * 0.5;
  return (await draw(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="${c.paper}"/>
<text x="600" y="150" text-anchor="middle" font-size="${100 * ns}" ${NAME} fill="${c.ink}">${esc(paper.name)}</text>
<rect x="50" y="185" width="1100" height="5" fill="${c.ink}"/><rect x="50" y="193" width="1100" height="1.5" fill="${c.ink}"/>
<text x="600" y="228" text-anchor="middle" font-size="23" font-family="Libre Franklin" font-weight="600" fill="${c.muted}">${esc(dateline)}</text>
<rect x="50" y="248" width="1100" height="1.5" fill="${c.ink}"/>
${shown.map((l, i) => `<text x="600" y="${top + i * size * 1.02}" text-anchor="middle" font-size="${size}" font-family="Libre Caslon Condensed" font-weight="600" fill="${c.ink}">${esc(l)}</text>`).join('')}</svg>`)).png();
}
