import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, PICTURES, settings, published } from './paper.js';
import { STOCKS } from './stock.js';
import { editionPage, newsstand, feed } from './web.js';
import { nameWidth, nameplate, shareCard, fontFile } from './type.js';
import { emailFor, emlFor, missingPictures, tintedPictures } from './press.js';
import { CLIP } from './email.js';
import { longDate } from './paper.js';
import { esc } from './parse.js';

export const FONTS = [['grenze-gotisch', 600], ['libre-caslon-condensed', 400, 'italic'], ['libre-caslon-condensed', 600], ['source-serif-4', 400], ['source-serif-4', 400, 'italic'], ['source-serif-4', 600], ['libre-franklin', 500], ['libre-franklin', 700]];

export function fontCss() {
  const family = { 'grenze-gotisch': 'Grenze Gotisch', 'libre-caslon-condensed': 'Libre Caslon Condensed', 'source-serif-4': 'Source Serif 4', 'libre-franklin': 'Libre Franklin' };
  const range = { 'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1E00-1E9F,U+1EF2-1EFF,U+20A0-20AB,U+20AD-20C0', latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215' };
  return FONTS.flatMap(([p, w, s = 'normal']) => Object.keys(range).map((r) => `@font-face{font-family:"${family[p]}";font-weight:${w};font-style:${s};font-display:swap;src:url(fonts/${p}-${r}-${w}-${s}.woff2) format("woff2");unicode-range:${range[r]}}`)).join('\n');
}
export const css = () => `${fontCss()}\n${fs.readFileSync(path.join(ROOT, 'src/style.css'), 'utf8')}`;
export const icon = (paper, c = STOCKS.newsprint) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="${c.ink}" d="M3 5h26v22H3z"/><path fill="${c.paper}" d="M6 8h20v4H6zM6 14h9v10H6zM17 14h9v2h-9zM17 18h9v2h-9zM17 22h9v2h-9z"/></svg>`;

export async function build(out = path.join(ROOT, 'dist')) {
  const paper = settings(); const list = published(); const warnings = [];
  // Build beside the old copy and swap, so a failed build never leaves half a site.
  const tmp = `${out}.new`;
  fs.rmSync(tmp, { recursive: true, force: true });
  const put = (f, data) => { const p = path.join(tmp, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, data); };
  const nameEm = await nameWidth(paper.name);
  put('site/style.css', css()); put('site/icon.svg', icon(paper));
  for (const [p, w, s] of FONTS) for (const r of ['latin', 'latin-ext']) { const f = fontFile(p, r, w, s); put(`site/fonts/${path.basename(f)}`, fs.readFileSync(f)); }
  if (fs.existsSync(PICTURES)) fs.cpSync(PICTURES, path.join(tmp, 'site/pictures'), { recursive: true });
  for (const stock of new Set(list.map((e) => e.stock))) put(`site/nameplate-${stock}.png`, (await nameplate(paper.name, STOCKS[stock])).png);
  for (const [i, e] of list.entries()) {
    const near = { nameEm, prev: list[i - 1], next: list[i + 1], latest: i === list.length - 1, canonical: `editions/${e.date}/` };
    put(`site/editions/${e.date}/index.html`, editionPage(paper, e, { ...near, root: '../../' }));
    if (near.latest) put('site/index.html', editionPage(paper, e, { ...near, root: './' }));
    put(`site/editions/${e.date}/card.png`, await shareCard(paper, e, `${longDate(e.date, paper.language)}, No. ${e.no}`));
    const mail = await emailFor(paper, e);
    for (const [name, data] of await tintedPictures(e)) put(`site/pictures/${name}`, data);
    put(`mail/${e.date}.html`, mail.html); put(`mail/${e.date}.txt`, mail.text); put(`mail/${e.date}.eml`, await emlFor(paper, e));
    if (mail.bytes > CLIP) warnings.push(`${e.date}: the email is ${Math.round(mail.bytes / 1024)} KB. Gmail will cut it off at about 102 KB${paper.siteUrl ? '; lower the word limits in newspaper.json' : '; set siteUrl in newspaper.json so long stories continue on the website'}.`);
    for (const m of missingPictures(e)) warnings.push(`${e.date}: the picture "${m}" is not in editions/pictures.`);
  }
  put('site/newsstand/index.html', newsstand(paper, list, { root: '../', nameEm }));
  if (!list.length) put('site/index.html', `<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(paper.name)}</title><link rel="stylesheet" href="style.css"><h1>${esc(paper.name)}</h1><p>The first edition is being written.</p></html>`);
  put('site/feed.xml', feed(paper, list));
  if (!paper.siteUrl) warnings.push('siteUrl is empty in newspaper.json. The website works; the RSS feed and email links need it once the site is online.');
  fs.rmSync(out, { recursive: true, force: true });
  fs.renameSync(tmp, out);
  return { count: list.length, warnings, latest: list[list.length - 1]?.date };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const r = await build();
  console.log(`Printed ${r.count} edition${r.count === 1 ? '' : 's'}. Website: dist/site  Emails: dist/mail`);
  r.warnings.forEach((w) => console.warn(`Note: ${w}`));
}
