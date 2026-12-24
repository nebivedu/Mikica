import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bubbleArt } from '../src/bubble.js';
import { ICON_COLORS } from '../src/icons.js';

const read = (name) => fs.readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
/** Between blue and pink on the colour wheel, and strong enough to be seen. */
function isPurple([r, g, b]) {
  const high = Math.max(r, g, b), low = Math.min(r, g, b), span = high - low;
  if (span < 14 || span / high < 0.08) return false;
  const turn = high === r ? ((g - b) / span + 6) % 6 : high === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return turn * 60 > 255 && turn * 60 < 340;
}
const hex = (text) => [...text.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)].map(([, code]) => (code.length === 3 ? [...code].map((c) => c + c) : code.match(/../g)).map((pair) => parseInt(pair, 16)));
const rgb = (text, name) => [...text.matchAll(new RegExp(`${name}\\((\\d+), (\\d+), (\\d+)`, 'g'))].map((found) => found.slice(1, 4).map(Number));

test('knows what purple is', () => {
  assert.ok([[162, 90, 131], [176, 130, 220], [62, 38, 58], [241, 220, 231]].every(isPurple));
  assert.ok(![[29, 31, 34], [226, 74, 92], [52, 199, 89], [10, 122, 255], [255, 243, 241], [188, 52, 72]].some(isPurple));
});

test('nothing on the panel, the welcome card or the page of clips is purple', () => {
  for (const name of ['preview/page.css', 'preview/template.html', 'demo/page.css', 'demo/page.js']) {
    const text = read(name), colors = [...hex(text), ...rgb(text, 'rgba?')];
    assert.ok(colors.length, name);
    assert.deepEqual(colors.filter(isPurple), [], name);
  }
  const paints = fs.readdirSync(new URL('../mac/Sources/', import.meta.url)).flatMap((name) => rgb(read(`mac/Sources/${name}`), 'rgb'));
  assert.ok(paints.length > 5);
  assert.deepEqual(paints.filter(isPurple), []);
  assert.deepEqual(Object.entries(ICON_COLORS).filter(([, color]) => isPurple(color)), [], 'the pictures of the pages and the hearts');
});

test('neither are her speech bubbles', () => {
  for (const look of ['say', 'soft', 'shout']) {
    const dots = [...new Set(bubbleArt('mrrp ♥', look).dots)].filter(Boolean).map((dot) => [dot & 255, (dot >>> 8) & 255, (dot >>> 16) & 255]);
    assert.ok(dots.length >= 3, look);
    assert.deepEqual(dots.filter(isPurple), [], look);
  }
});
