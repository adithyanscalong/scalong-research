// Everything about the publication as a whole: settings, the list of editions, dates and numbering.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEdition, isDate } from './parse.js';
import { stockFor, STOCKS } from './stock.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const EDITIONS = process.env.EDITIONS_DIR || path.join(ROOT, 'editions');
export const PICTURES = path.join(EDITIONS, 'pictures');

export function settings() {
  const file = path.join(ROOT, 'newspaper.json');
  let c;
  try { c = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Error(`newspaper.json can't be read: ${e.message}`); }
  const siteUrl = String(process.env.SITE_URL || c.siteUrl || '').replace(/\/+$/, '');
  if (siteUrl && !/^https?:\/\//.test(siteUrl)) throw new Error('siteUrl in newspaper.json must start with https://');
  return { motto: '', editor: '', subscribeUrl: '', postalAddress: '', language: 'en-GB', ...c, name: c.name || 'The Paper', siteUrl, email: { leadWords: 170, storyWords: 75, ...c.email } };
}

export const sourceDates = () => fs.readdirSync(EDITIONS).filter((f) => f.endsWith('.md') && isDate(f.slice(0, -3))).map((f) => f.slice(0, -3)).sort();
export const fileFor = (date) => { if (!isDate(date)) throw new Error('Not a date'); return path.join(EDITIONS, `${date}.md`); };

export function load(date, text = fs.readFileSync(fileFor(date), 'utf8')) {
  const e = parseEdition(text, date);
  e.date = date; // the file name is the date: one file, one address
  e.stock = stockFor(date, e.meta.paper);
  e.colours = STOCKS[e.stock];
  return e;
}

export function published() {
  return number(sourceDates().map((d) => load(d)).filter((e) => !e.draft));
}

export function number(list) {
  const first = list[0]?.date.slice(0, 4);
  list.forEach((e, i) => { e.no = i + 1; e.volume = roman(e.date.slice(0, 4) - first + 1); });
  return list;
}

export function roman(n) {
  return [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].reduce((s, [v, r]) => { while (n >= v) { s += r; n -= v; } return s; }, '');
}

export const longDate = (d, lang = 'en-GB') => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const shortDate = (d, lang = 'en-GB') => new Date(`${d}T00:00:00Z`).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
export const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
export const plural = (n, w) => `${n} ${n === 1 ? w : w === 'story' ? 'stories' : `${w}s`}`;
