// Draws the sample edition's picture: a dawn delivery, engraved with the same press dots the desk gives photos.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Resvg } from '@resvg/resvg-js';
import { halftone } from './halftone.js';
const W = 1200; const H = 680;
const house = (x, w, h, g) => { const y = 560 - h; const win = g < 40 ? '#e8e8e8' : '#777';
  return `<path fill="rgb(${g},${g},${g})" d="M${x} 600V${y}l${w / 2} -${w * 0.34}l${w / 2} ${w * 0.34}V600z"/><path fill="rgb(${g},${g},${g})" d="M${x + w * 0.68} ${y - w * 0.36}h${w * 0.13}v${w * 0.4}h-${w * 0.13}z"/>${g < 40 && (x / 10 | 0) % 3 === 0 ? `<path fill="${win}" d="M${x + w * 0.22} ${y + 34}h22v32h-22z"/>` : ''}`; };
const row = (ys, w, h, g) => Array.from({ length: Math.ceil(W / w) + 1 }, (_, i) => house(i * w - ys, w + 1, h + ((i * 37) % 23), g)).join('');
const spokes = (x, y, r) => Array.from({ length: 9 }, (_, i) => { const a = i * Math.PI / 9; return `<path d="M${x - r * Math.cos(a)} ${y - r * Math.sin(a)}L${x + r * Math.cos(a)} ${y + r * Math.sin(a)}" stroke-width="1.6"/>`; }).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d6d6d"/><stop offset=".55" stop-color="#cfcfcf"/><stop offset="1" stop-color="#f4f4f4"/></linearGradient><radialGradient id="g"><stop offset="0.45" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bbb"/><stop offset="1" stop-color="#555"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="640" cy="360" r="330" fill="url(#g)"/><circle cx="640" cy="360" r="188" fill="#fff"/>
${row(30, 118, 96, 150)}<rect y="556" width="${W}" height="124" fill="url(#r)"/><g>${row(60, 170, 60, 34).replace(/<path/g, '<path')}</g>
<rect y="552" width="${W}" height="128" fill="url(#r)"/><path d="M0 552H${W}v7H0z" fill="#222"/>
<g transform="translate(436 268)" fill="none" stroke="#0a0a0a" stroke-linecap="round" stroke-linejoin="round">
<ellipse cx="205" cy="372" rx="230" ry="9" fill="#333" stroke="none"/>
<g stroke-width="9"><circle cx="80" cy="286" r="80"/><circle cx="330" cy="286" r="80"/></g>${spokes(80, 286, 78)}${spokes(330, 286, 78)}
<g stroke-width="9"><path d="M80 286L140 166L290 158L190 286ZM140 166L190 286M282 130L330 286M128 142L142 172"/><path d="M106 140h50" stroke-width="13"/><path d="M282 130l34 -8q18 4 8 22"/></g>
<circle cx="190" cy="286" r="17" fill="#0a0a0a"/><path d="M190 286l22 40m-12 2h28" stroke-width="7"/>
<path d="M140 128L206 206L212 316" stroke-width="29"/><path d="M212 322h30" stroke-width="17"/><path d="M138 128L190 196L172 246" stroke-width="25" stroke="#1c1c1c"/>
<path d="M140 126L196 16" stroke-width="56"/><path d="M204 26L262 88L306 122" stroke-width="20"/>
<circle cx="232" cy="-42" r="27" fill="#0a0a0a" stroke="none"/><path d="M202 -52q6 -30 40 -24q20 4 22 18l24 6" fill="#0a0a0a" stroke-width="8"/>
<path d="M92 62l64 -18l22 78l-70 22z" fill="#e9e9e9" stroke-width="6"/><path d="M96 72l-14 -36l20 -8l12 38M118 62l-10 -42l20 -4l10 42" fill="#fff" stroke-width="4"/><path d="M182 0L118 58" stroke-width="7"/>
</g>
<g transform="translate(960 300) rotate(-24)"><path d="M0 0h118v34q-59 14 -118 0z" fill="#fff" stroke="#0a0a0a" stroke-width="6"/><path d="M14 11h60M14 21h86" stroke="#0a0a0a" stroke-width="4"/><path d="M-58 2h36M-74 18h48M-52 34h30" stroke="#0a0a0a" stroke-width="5"/></g></svg>`;
const img = new Resvg(svg).render(); const px = Uint8ClampedArray.from(img.pixels);
halftone(px, W, H, 7);
const crc = (b) => zlib.crc32(b);
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]); const o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), d.length + 8); return o; };
// 16 greys are plenty for press dots and keep the file light enough to email.
const raw = Buffer.alloc(H * (W / 2 + 1));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x += 2) { const v = (k) => Math.round(px[(y * W + x + k) * 4] / 17); raw[y * (W / 2 + 1) + 1 + x / 2] = (v(0) << 4) | v(1); }
const head = Buffer.alloc(13); head.writeUInt32BE(W); head.writeUInt32BE(H, 4); head[8] = 4;
fs.writeFileSync(new URL('../editions/pictures/first-delivery.png', import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
