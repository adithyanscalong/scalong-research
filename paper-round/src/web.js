// The website edition. `root` is the relative path back to the site root, so the site works at any address.
import { inline, plain, esc, domain, safeUrl } from './parse.js';
import fs from 'node:fs';
import path from 'node:path';
import { longDate, plural, PICTURES } from './paper.js';
import { pictureSize } from './type.js';

// Width and height let the browser reserve the space before the picture arrives.
const dims = (s) => {
  if (/^https?:/i.test(s)) return '';
  try { const d = pictureSize(fs.readFileSync(path.join(PICTURES, s.replace(/^.*[\\/]/, '')))); return d ? ` width="${d.width}" height="${d.height}"` : ''; } catch { return ''; }
};
const src = (s, root) => (/^https?:/i.test(s) ? s : `${root}pictures/${s.replace(/^.*[\\/]/, '')}`);
const styleOf = (c) => `--paper:${c.paper};--ink:${c.ink};--muted:${c.muted};--line:${c.line};--spot:${c.spot}`;

function page({ paper, title, description, root, colours, canonical, card, cls, main, nameEm }) {
  return `<!doctype html>
<html lang="${esc(paper.language)}" style="${styleOf(colours)};--name-em:${nameEm.toFixed(3)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="${colours.paper}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="article">
${paper.siteUrl && canonical !== undefined ? `<link rel="canonical" href="${esc(`${paper.siteUrl}/${canonical}`)}">\n` : ''}${paper.siteUrl && card ? `<meta property="og:image" content="${esc(`${paper.siteUrl}/${card}`)}">\n<meta name="twitter:card" content="summary_large_image">\n` : ''}<link rel="alternate" type="application/rss+xml" title="${esc(paper.name)}" href="${root}feed.xml">
<link rel="icon" href="${root}icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}style.css">
</head>
<body class="${cls}">
<a class="skip" href="#news">Skip to the news</a>
${main}
</body>
</html>
`;
}

function bodyHtml(blocks, root) {
  return blocks.map((b) => {
    if (b.t === 'h') return `<h4>${inline(b.text)}</h4>`;
    if (b.t === 'ul' || b.t === 'ol') return `<${b.t}>${b.items.map((x) => `<li>${inline(x)}</li>`).join('')}</${b.t}>`;
    if (b.t === 'quote') return `<blockquote><p>${inline(b.text)}</p>${b.by ? `<cite>${inline(b.by)}</cite>` : ''}</blockquote>`;
    if (b.t === 'img') return picture({ alt: b.alt, src: b.src }, root);
    return `<p>${inline(b.text)}</p>`;
  }).join('\n');
}

const picture = (p, root, eager) => (safeUrl(p.src) ? `<figure><img src="${esc(src(p.src, root))}" alt="${esc(plain(p.alt))}"${dims(p.src)}${eager ? '' : ' loading="lazy"'}>${p.alt ? `<figcaption>${inline(p.alt)}</figcaption>` : ''}</figure>` : '');

function storyHtml(s, { root, span, rank }) {
  const long = s.words > 110 && span >= 6;
  const cols = !long ? 1 : span >= 8 && s.words > 150 ? 3 : 2;
  const h = rank === 'lead' ? 'h2' : 'h3';
  return `<article id="${esc(s.slug)}" class="story ${rank} cols-${cols}">
<${h}>${inline(s.headline)}</${h}>
${s.deck ? `<p class="deck">${inline(s.deck)}</p>` : ''}
${s.picture ? picture(s.picture, root, rank === 'lead') : ''}
${s.by ? `<p class="by">By ${inline(s.by)}</p>` : ''}
<div class="text">${bodyHtml(s.body, root)}</div>
${s.source ? `<p class="source"><a href="${esc(s.source.url)}">${esc(s.source.label ? plain(s.source.label) : `Read the source at ${domain(s.source.url)}`)}</a></p>` : ''}
</article>`;
}

function blockHtml(b, o) {
  if (b.type === 'story') return storyHtml(b, o);
  if (b.type === 'numbers') return `<dl class="numbers n-${Math.min(b.items.length, 4)}">${b.items.map((n) => `<div><dt>${inline(n.value)}</dt><dd>${inline(n.label)}</dd></div>`).join('')}</dl>`;
  if (b.type === 'quote') return `<blockquote class="pull"><p>${inline(b.text)}</p>${b.by ? `<cite>${inline(b.by)}</cite>` : ''}</blockquote>`;
  if (b.type === 'briefs' || b.type === 'links') return `<ul class="${b.type}">${b.items.map((x) => `<li>${inline(x)}</li>`).join('')}</ul>`;
  return `<div class="note">${bodyHtml(b.body, o.root)}</div>`;
}

// How many printed lines a block needs, roughly. Drives where things go.
const bulk = (b) => b.words + (b.picture ? 90 : 0) + (b.type === 'story' ? 30 : 0);

/** Splits blocks into rows of up to three and gives the longest story the widest column. */
export function rows(blocks) {
  const out = [];
  let run = [];
  const pack = () => {
    while (run.length) {
      const n = run.length <= 3 ? run.length : run.length % 3 === 1 ? 2 : 3;
      const row = run.splice(0, n);
      const size = row.map(bulk); const max = Math.max(...size); const at = size.indexOf(max);
      const others = (size.reduce((a, b) => a + b, 0) - max) / (n - 1 || 1);
      const spans = n === 1 ? [12] : n === 2 ? (max > others * 1.6 ? row.map((_, i) => (i === at ? 8 : 4)) : [6, 6])
        : (max > others * 1.8 ? row.map((_, i) => (i === at ? 6 : 3)) : [4, 4, 4]);
      out.push(row.map((block, i) => ({ block, span: spans[i] })));
    }
  };
  for (const b of blocks) {
    if (b.type === 'quote' || (b.type === 'numbers' && b.items.length > 1)) { pack(); out.push([{ block: b, span: 12 }]); } else run.push(b);
    if (run.length === 0) continue;
  }
  pack();
  return out;
}

/** Lead story on the left; the rail beside it fills until the two sides are about level.
 *  If the front runs out of stories, the next section moves up into the rail, heading and all. */
export function front(blocks, next) {
  const at = blocks.findIndex((b) => b.type === 'story');
  if (at < 0) return { lead: null, rail: [], rest: blocks, moved: null };
  const lead = blocks[at]; const others = blocks.filter((_, i) => i !== at);
  const target = lead.words / 2 + 75 + (lead.picture ? 150 : 0);
  const rail = []; let sum = 0;
  while (others.length && others[0].type !== 'quote' && (sum === 0 || sum + bulk(others[0]) < target)) { sum += bulk(others[0]); rail.push(others.shift()); }
  const size = next ? next.blocks.reduce((n, b) => n + bulk(b) + 12, 0) : 0;
  const moved = next && !others.length && next.blocks.every((b) => b.type !== 'quote' && b.type !== 'note') && sum + size < target * 1.2 && sum < target * 0.7 ? next : null;
  return { lead, rail, rest: others, moved };
}

const rowsHtml = (blocks, root) => rows(blocks).map((r) => `<div class="row">${r.map(({ block, span }) => `<div class="cell s${span}">${blockHtml(block, { root, span, rank: span >= 6 ? 'major' : 'minor' })}</div>`).join('')}</div>`).join('\n');

export function editionPage(paper, e, { root, nameEm, prev, next, latest, canonical }) {
  const [first, ...others] = e.sections;
  const f = first && !first.name ? front(first.blocks, others[0]) : null;
  const sections = f ? others : e.sections;
  const inside = sections.filter((s) => s.name && s !== f?.moved);
  const hasRail = f && (f.rail.length > 0 || f.moved);
  const nameOf = (s) => `<h2 class="section-name" id="${id(s, sections.indexOf(s))}">${inline(s.name)}</h2>`;
  const id = (s, i) => `section-${i + 1}`;
  const main = `<header class="masthead">
<div class="ears"><p>${e.meta.weather ? `<b>Weather</b> ${inline(e.meta.weather)}` : esc(paper.motto)}</p><p>${e.meta.note ? inline(e.meta.note) : `<b>${plural(e.stories.length, 'story')}</b> ${e.minutes} minute read`}</p></div>
<h1><a href="${root}">${esc(paper.name)}</a></h1>
<div class="folio"><span>Vol. ${e.volume}, No. ${e.no}</span><time datetime="${e.date}">${longDate(e.date, paper.language)}</time><nav aria-label="Editions">${prev ? `<a href="${root}editions/${prev.date}/" rel="prev">Previous</a>` : ''}${next ? `<a href="${root}editions/${next.date}/" rel="next">Next</a>` : ''}<a href="${root}newsstand/">Back issues</a></nav></div>
</header>
<main id="news">
${f?.lead ? `<div class="row front"><div class="cell ${hasRail ? 's8' : 's12'}">${storyHtml(f.lead, { root, span: hasRail ? 8 : 12, rank: 'lead' })}</div>${hasRail ? `<div class="cell s4 rail">${f.rail.map((b) => blockHtml(b, { root, span: 4, rank: 'minor' })).join('\n')}${f.moved ? `${nameOf(f.moved)}\n${f.moved.blocks.map((b) => blockHtml(b, { root, span: 4, rank: 'minor' })).join('\n')}` : ''}</div>` : ''}</div>` : ''}
${inside.length > 1 ? `<nav class="inside" aria-label="Inside this edition"><b>Inside</b>${sections.map((s, i) => (s.name && s !== f?.moved ? `<a href="#${id(s, i)}">${inline(s.name)}</a>` : '')).join('')}</nav>` : ''}
${f?.rest.length ? rowsHtml(f.rest, root) : ''}
${sections.map((s, i) => (s === f?.moved ? '' : `<section${s.name ? ` id="${id(s, i)}" aria-labelledby="${id(s, i)}-name"` : ''}>${s.name ? `<h2 class="section-name" id="${id(s, i)}-name">${inline(s.name)}</h2>` : ''}
${rowsHtml(s.blocks, root)}</section>`)).join('\n')}
</main>
${footer(paper, root)}`;
  return page({ paper, root, nameEm, colours: e.colours, canonical, card: `editions/${e.date}/card.png`, cls: 'edition',
    title: latest ? `${paper.name}: ${e.title}` : `${e.title} | ${paper.name}`,
    description: e.stories[0]?.deck ? plain(e.stories[0].deck) : `${paper.name}, ${longDate(e.date, paper.language)}`, main });
}

const footer = (paper, root) => `<footer class="colophon">
<p>${esc(paper.name)}${paper.editor ? `, edited by ${esc(paper.editor)}` : ''}. ${esc(paper.motto)}.</p>
<nav aria-label="Get the paper">${paper.subscribeUrl && safeUrl(paper.subscribeUrl) ? `<a href="${esc(safeUrl(paper.subscribeUrl))}">Get it by email</a>` : ''}<a href="${root}newsstand/">Back issues</a><a href="${root}feed.xml">RSS feed</a></nav>
</footer>`;

/** Back issues, folded over a rail like papers in a shop. Each one opens to show its lower half. */
export function newsstand(paper, list, { root, nameEm }) {
  // The stand is dark so the coloured papers stand out.
  const colours = { paper: '#1D1B19', ink: '#ECEAE4', muted: '#BDB9AF', line: '#5B5852', spot: '#F0A48C' };
  const copies = [...list].reverse().map((e) => {
    const s = e.stories[0]; const more = e.stories.slice(1, 4);
    return `<li class="copy" style="${styleOf(e.colours)}"><a href="${root}editions/${e.date}/" aria-label="${esc(`${longDate(e.date, paper.language)}: ${e.title}`)}">
<div class="half top"><p class="mini-name">${esc(paper.name)}</p><p class="mini-date"><span>No. ${e.no}</span><span>${longDate(e.date, paper.language)}</span></p>
<p class="mini-head">${inline(s ? s.headline : e.title).replace(/<\/?a[^>]*>/g, '')}</p>${s?.deck ? `<p class="mini-deck">${inline(s.deck).replace(/<\/?a[^>]*>/g, '')}</p>` : ''}</div>
<div class="half bottom"><div class="flap">${more.length ? `<ul>${more.map((x) => `<li>${inline(x.headline).replace(/<\/?a[^>]*>/g, '')}</li>`).join('')}</ul>` : `<p>${plural(e.stories.length, 'story')}, ${e.minutes} minute read</p>`}</div></div></a></li>`;
  }).join('\n');
  return page({ paper, root, nameEm, colours, canonical: 'newsstand/', cls: 'stand', title: `Back issues | ${paper.name}`,
    description: `Every edition of ${paper.name}, newest first.`,
    main: `<header class="stand-head"><p class="stand-name"><a href="${root}">${esc(paper.name)}</a></p><h1>Back issues</h1></header>
<main id="news"><ol class="copies">${copies}</ol></main>${footer(paper, root)}` });
}

export function feed(paper, list) {
  const at = paper.siteUrl || 'http://localhost';
  return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0"><channel><title>${esc(paper.name)}</title><link>${esc(at)}/</link><description>${esc(paper.motto)}</description>
${[...list].reverse().slice(0, 20).map((e) => `<item><title>${esc(e.title)}</title><link>${esc(at)}/editions/${e.date}/</link><guid isPermaLink="false">${esc(paper.name)} ${e.date}</guid><pubDate>${new Date(`${e.date}T06:00:00Z`).toUTCString()}</pubDate><description>${esc(`<ul>${e.stories.map((s) => `<li>${esc(plain(s.headline))}${s.deck ? `: ${esc(plain(s.deck))}` : ''}</li>`).join('')}</ul>`)}</description></item>`).join('\n')}
</channel></rss>
`;
}
