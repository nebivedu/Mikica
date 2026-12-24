import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { createState } from '../src/state.js';
import { nextDelay } from '../src/game.js';
import { SAYS } from '../src/says.js';
import { LETTERS, measureText } from '../src/letters.js';
import { bubbleArt } from '../src/bubble.js';
import { stay } from '../src/plans.js';
import { box, choose, desk, doing, DT, FLOOR_Y, handAt, live, placed } from './help.mjs';

const chatty = (state) => ({ ...state, settings: { ...state.settings, voice: 'chatty' } });
/** Every bubble she had in some seconds, each once. */
const said = (state, seconds, options = {}) => {
  const all = [];
  live(state, seconds, { ...options, each: (now) => { if (now.bubble && now.bubble.since !== all.at(-1)?.since) all.push(now.bubble); } });
  return all;
};
const topics = (...args) => new Set(said(...args).map(({ topic }) => topic));

test('there are several things to say about everything, in both languages, and each can be written', () => {
  for (const [topic, { look, en, sl }] of Object.entries(SAYS)) {
    assert.ok(['say', 'soft', 'shout'].includes(look), topic);
    for (const all of [en, sl]) {
      assert.ok(all.length >= 3 && new Set(all).size === all.length, `${topic} has only ${all}`);
      for (const text of all) {
        assert.ok(text.length <= 16, `"${text}" is long for a bubble`);
        for (const letter of text) assert.ok(letter === ' ' || LETTERS[letter], `"${letter}" in "${text}" cannot be drawn`);
      }
    }
  }
});

test('a bubble is as wide as its words, closed all around, and says something', () => {
  for (const look of ['say', 'soft', 'shout']) {
    const [short, long] = ['mew', 'purrrrrr'].map((text) => bubbleArt(text, look));
    assert.ok(long.w > short.w && long.h === short.h && short.w > measureText('mew'));
    const ink = (art) => art.dots.reduce((sum, dot) => sum + (dot ? 1 : 0), 0);
    assert.ok(ink(short) > 100);
    for (const corner of [0, short.w - 1, short.dots.length - short.w, short.dots.length - 1]) assert.equal(short.dots[corner], 0, `${look} has square corners`);
    assert.notDeepEqual([...bubbleArt('mew', look).dots], [...bubbleArt('mow', look).dots]);
  }
});

test('asked to meow she says something in a bubble over her head, and it goes away again', () => {
  const now = live(placed(), 1, { events: choose('ask.speak'), until: (s) => s.bubble });
  assert.ok(SAYS.meow.en.includes(now.bubble.text));
  assert.ok(now.bubble.y < now.cat.y - 20 && Math.abs(now.bubble.x - now.cat.x) < 60);
  live(now, 6, { until: (s) => !s.bubble });
});

test('stroked she purrs in bubbles, not always with the same word', () => {
  const stroke = (_, n) => handAt(700 + 35 * Math.sin(n / 1.5), FLOOR_Y - 40);
  const words = said(placed(), 40, { world: stroke }).filter(({ topic }) => topic === 'purr').map(({ text }) => text);
  assert.ok(words.length >= 4 && words.length < 25, `${words.length} times`);
  assert.ok(new Set(words).size >= 3, words.join());
  assert.ok(words.every((text, n) => text !== words[n - 1]), 'never the same twice in a row');
});

test('what she says fits what she does', () => {
  const eating = (id) => topics(live(placed(), 0.1, { events: choose(id) }), 25);
  assert.ok(eating('feed.fish').has('munch'));
  assert.ok(eating('feed.kibble').has('crunch'));
  assert.ok(eating('feed.water').has('slurp'));
  assert.ok(topics(doing(placed({ motion: 'sleep' }), stay('sleep', 200)), 60).has('snore'));
  assert.ok(topics(doing(placed(), stay('yawn', 2)), 3).has('yawn'));
  assert.ok(topics(live(placed(), 0.1, { events: choose('play.catnip') }), 40).has('wild'));
  assert.ok(topics(live(placed(), 0.1, { events: choose('ask.zoomies') }), 12).has('zoom'));
  const lift = (_, n) => handAt(700, 780 - Math.min(n * 4, 300), [], { pressed: true });
  assert.ok(topics(placed(), 3, { world: lift, events: [{ type: 'down', x: 700, y: 780, target: 'cat' }] }).has('lifted'));
});

test('hungry she asks for food', () => {
  const hungry = { ...placed(), nextMeow: 0 };
  const words = said({ ...hungry, needs: { ...hungry.needs, food: 0.1 } }, 30).map(({ topic }) => topic);
  assert.ok(words.includes('hungry') && !words.includes('meow'), words.join());
});

test('she says less when that is wanted, and nothing at all when it is not', () => {
  const count = (voice) => [1, 2, 3].reduce((sum, seed) => { const born = placed({}, seed); return sum + said({ ...born, nextMeow: 5, settings: { ...born.settings, voice } }, 400).length; }, 0);
  const [off, quiet, normal, much] = ['off', 'quiet', 'normal', 'chatty'].map(count);
  assert.equal(off, 0);
  assert.ok(quiet < normal && normal < much, `${quiet}, ${normal}, ${much}`);
  const silent = { ...placed(), settings: { ...placed().settings, voice: 'off' } };
  assert.ok(said(silent, 3, { events: choose('ask.speak') }).length, 'asked to meow she still does');
});

test('while somebody types she keeps her bubbles to herself', () => {
  const asleep = chatty(doing(placed({ motion: 'sleep' }), stay('sleep', 900)));
  const typing = said({ ...asleep, cursor: { ...asleep.cursor, still: 20 } }, 120, { world: desk({ away: 0 }) }).length;
  assert.equal(typing, 0);
  assert.ok(said(asleep, 120).length > 3);
});

test('a bubble stays on the screen, next to her, and never covers a note', () => {
  for (const x of [30, 1410]) {
    const cat = create({ world: desk(), seed: 4 }), world = desk();
    for (let n = 0; n < 90; n++) cat.tick(world, DT);
    cat.press(cat.status().x, cat.status().y - 20);
    for (let n = 0; n < 30; n++) cat.tick(handAt(x, 600, [], { pressed: true }), DT);
    cat.release(); cat.choose('ask.speak');
    let seen = 0;
    for (let n = 0; n < 90; n++) {
      const { sprites } = cat.tick(handAt(x, 600), DT), words = sprites.find(({ id }) => id === 'say');
      if (!words) continue;
      seen += 1;
      assert.ok(words.x >= 0 && words.x + words.w * words.scale <= 1440 && words.y >= 25, `${words.x}, ${words.y}`);
      const tail = sprites.find(({ id }) => id === 'say:tail');
      assert.ok(tail.x >= words.x && tail.x + tail.w * tail.scale <= words.x + words.w * words.scale + 1);
    }
    assert.ok(seen > 10);
  }
  const reading = live(placed(), 3, { events: choose('note'), each: (now) => assert.ok(!(now.card && now.bubble)) });
  assert.ok(reading.card);
});

test('right below the menu bar her bubble comes out below her', () => {
  const cat = create({ world: desk({ windows: [box({ x: 200, y: 33, w: 1000, h: 700 })] }), seed: 4, saved: JSON.stringify({ settings: { met: true } }) });
  const wide = [box({ x: 200, y: 33, w: 1000, h: 700 })];
  for (let n = 0; n < 60; n++) cat.tick(desk({ windows: wide }), DT);
  cat.press(cat.status().x, cat.status().y - 20);
  for (let n = 0; n < 30; n++) cat.tick(handAt(700, 60, wide, { pressed: true }), DT);
  cat.release();
  for (let n = 0; n < 30; n++) cat.tick(handAt(1300, 500, wide), DT);
  cat.choose('ask.speak');
  const words = Array.from({ length: 40 }).map(() => cat.tick(handAt(1300, 500, wide), DT).sprites).flatMap((all) => all.filter(({ id }) => id === 'say'));
  assert.ok(words.length > 5);
  for (const { y } of words) assert.ok(y >= 25, `it sticks out at ${y}`);
});

test('a bubble that stands still costs no pictures, but it goes on time', () => {
  const asleep = chatty(doing(placed({ motion: 'sleep' }), stay('sleep', 900)));
  const shown = live(asleep, 60, { until: (s) => s.bubble && s.clock > s.bubble.since + 0.6 });
  const wait = nextDelay({ ...shown, stir: 0.01 });
  assert.ok(wait > 0.1 && shown.clock + wait <= shown.bubble.until, `${wait}`);
});

test('there is nothing left to hear or to mute', () => {
  const cat = create({ world: desk(), seed: 4, saved: JSON.stringify({ settings: { fx: 'soft', mute: true, voice: 'quiet' } }) });
  const frame = cat.tick(desk(), DT), panel = cat.panel();
  assert.ok(!('sounds' in frame) && !('purr' in frame) && !('mute' in panel));
  const ids = [...cat.menu().flatMap((item) => [item, ...(item.items ?? [])]), ...panel.settings.rows.flatMap(({ items }) => items), ...panel.settings.actions, ...panel.settings.switches].map(({ id }) => id).filter(Boolean);
  assert.ok(!ids.some((id) => /^(fx\.|mute|app\.sounds)/.test(id)), ids.join());
  assert.ok(ids.includes('voice.quiet'));
  assert.deepEqual(Object.keys(createState({ world: desk() }).settings).sort(), ['drops', 'grab', 'lang', 'met', 'size', 'voice']);
});

test('the minus is a small picture in the dots of her hearts', () => {
  const size = create({ world: desk(), seed: 4 }).picture('minus');
  assert.deepEqual(size, { w: 11, h: 11 });
});
