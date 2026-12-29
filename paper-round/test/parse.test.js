import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEdition, inline, plain, smarten } from '../src/parse.js';
import { front, rows } from '../src/web.js';
import { trim } from '../src/email.js';
import { STOCKS, stockFor } from '../src/stock.js';

test('the shape of the text decides what each piece is', () => {
  const e = parseEdition('Weather: Rain\r\n\r\n# Lead\r\n> Why\r\nBy Ada Lovelace\r\n![Cap](a.png)\r\nBody one.\r\n\r\nBody two.\r\nhttps://example.com/x\r\n== Short\r\n- one\r\n- two\r\n== Read\r\n- [A](https://a.com) note\r\n== Sums\r\n42% | of it\r\n3 | more\r\n> Said it\r\n> -- Someone', '2026-01-01');
  const [lead] = e.stories;
  assert.equal(e.meta.weather, 'Rain');
  assert.deepEqual([lead.deck, lead.by, lead.picture.src, lead.source.url, lead.body.length], ['Why', 'Ada Lovelace', 'a.png', 'https://example.com/x', 2]);
  assert.deepEqual(e.sections.map((s) => s.blocks.map((b) => b.type)), [['story'], ['briefs'], ['links'], ['numbers', 'quote']]);
  assert.equal(e.sections[3].blocks[1].by, 'Someone');
});
test('odd input never throws', () => {
  for (const s of ['', '\n\n', '#', '# ', '==', '== Only a section', '>', '- ', 'just words', '# A\n# A', '![x](', '|', '# H\n> q\n> -- me', '\uFEFF# Bom']) assert.ok(parseEdition(s, '2026-01-01'), s);
  assert.deepEqual(parseEdition('# A\n# A', '2026-01-01').stories.map((s) => s.slug), ['a', 'a-2']);
  assert.equal(parseEdition('\uFEFF# Bom', '2026-01-01').title, 'Bom');
});
test('markup in the text is shown, not run', () => {
  assert.doesNotMatch(inline('<img src=x onerror=alert(1)> **b**'), /<img/);
  assert.doesNotMatch(inline('[x](javascript:alert(1))'), /href/);
  assert.doesNotMatch(inline('[x](https://a.com/"onclick="x)'), /" ?onclick="/);
  assert.equal(inline('[Moon](https://e.org/wiki/Moon_(film)) ok'), '<a href="https://e.org/wiki/Moon_(film)">Moon</a> ok');
});
test('typesetting', () => {
  assert.equal(smarten('"It\'s" 9-5 on 2026-12-30 -- the Pink \'Un'), '“It’s” 9–5 on 2026-12-30 – the Pink ’Un');
  assert.equal(plain('*a* & **b** snake_case_name'), 'a & b snake_case_name');
});
test('layout keeps every block once and fills each row', () => {
  const mk = (n) => ({ type: 'story', words: n });
  for (let n = 1; n < 12; n++) {
    const b = Array.from({ length: n }, (_, i) => mk(20 + ((i * 97) % 300))); const r = rows(b);
    assert.deepEqual(r.flat().map((x) => x.block), b);
    r.forEach((x) => assert.equal(x.reduce((s, c) => s + c.span, 0), 12));
    const f = front(b); assert.equal(1 + f.rail.length + f.rest.length, n);
  }
});
test('long stories stop at a sentence', () => {
  const p = { t: 'p', text: 'One two three four five. '.repeat(40).trim() };
  const t = trim([p, p], 50);
  assert.ok(t.cut); assert.match(t.blocks[0].text, /five\.$/); assert.ok(t.blocks[0].text.split(' ').length <= 60);
  assert.equal(trim([{ t: 'p', text: 'Short.' }], 50).cut, false);
});
test('every paper stock is readable', () => {
  const l = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const [x, y] = [l(a), l(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const [n, c] of Object.entries(STOCKS)) { assert.ok(ratio(c.ink, c.paper) > 10, n); assert.ok(ratio(c.muted, c.paper) > 4.5, n); assert.ok(ratio(c.spot, c.paper) > 4.5, n); }
  assert.equal(stockFor('2026-12-30'), 'pink'); assert.equal(stockFor('2026-12-30', 'Green'), 'green');
});
