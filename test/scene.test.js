import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { step } from '../src/game.js';
import { begin, createState } from '../src/state.js';
import { cupPlan } from '../src/plans.js';
import { readWorld, surfacesOf } from '../src/world.js';
import { menuOf } from '../src/menu.js';
import { NOTES, WORDS } from '../src/words.js';

const raw = (changes = {}) => ({ w: 1440, h: 900, floor: 830, top: 25, cursor: { x: 5, y: 40 }, away: 10, hour: 14, windows: [], ...changes });
const run = (cat, seconds, world = raw()) => { let frame; for (let t = 0; t < seconds; t += 1 / 30) frame = cat.tick(world, 1 / 30); return frame; };

test('she pushes a cup off a window, it breaks and the pieces are swept away', () => {
  const world = readWorld(raw({ windows: [{ id: 'w', x: 300, y: 420, w: 600, h: 300 }] }));
  const base = createState({ seed: 5, world });
  const up = { ...base, nextGift: 1e9, nextMeow: 1e9, cat: { ...base.cat, x: 600, y: 420, on: 'w', left: 300, motion: 'sit' } };
  let state = begin(up, 'cup', cupPlan(up, { world, surfaces: surfacesOf(world, 1.5) }));
  const [seen, said] = [new Set(), new Set()];
  for (let n = 0; n < 30 * 40; n++) {
    state = step(state, world, [], 1 / 30);
    state.props.forEach((prop) => seen.add(prop.kind));
    said.add(state.bubble?.topic);
  }
  assert.ok(seen.has('cup') && seen.has('shards') && said.has('oops'));
  assert.ok(!state.props.some((prop) => ['cup', 'shards'].includes(prop.kind)));
});

test('every sprite has pixels of the right size and real coordinates', () => {
  const cat = create({ world: raw(), seed: 2 });
  for (const id of ['feed.fish', 'feed.churu', 'feed.kibble', 'feed.water', 'play.yarn', 'play.mouse', 'play.box', 'place.towel', 'play.catnip', 'play.feather', 'play.laser', 'play.butterfly', 'ask.gift']) {
    cat.choose(id);
    for (let n = 0; n < 200; n++) {
      for (const { art, w, h, x, y, opacity, scale } of cat.tick(raw({ cursor: { x: 600 + n, y: 700 } }), 1 / 30).sprites) {
        assert.equal(cat.pixels(art)?.length, w * h * 4, art);
        assert.ok([x, y, opacity, scale].every(Number.isFinite), art);
      }
    }
  }
  assert.equal(cat.pixels('nothing'), null);
});

test('she can be touched where she is drawn and nowhere else', () => {
  const cat = create({ world: raw(), seed: 2 });
  run(cat, 3);
  const { x, y } = cat.status();
  assert.equal(cat.hit(x, y - 30)?.id, 'cat');
  assert.equal(cat.hit(x, y - 300), null);
  assert.equal(cat.hit(20, 20), null);
});

test('both languages have every word, and every menu item with an id is understood', () => {
  assert.deepEqual(Object.keys(WORDS.sl).sort(), Object.keys(WORDS.en).sort());
  assert.deepEqual(Object.keys(WORDS.sl.mood).sort(), Object.keys(WORDS.en.mood).sort());
  assert.equal(NOTES.en.length, NOTES.sl.length);
  for (const lang of ['en', 'sl']) {
    const items = menuOf(createState({ world: readWorld(raw()), lang })).flatMap((item) => [item, ...(item.items ?? [])]);
    for (const item of items) assert.ok(item.separator || (typeof item.title === 'string' && item.title.length), JSON.stringify(item));
  }
});

test('own notes replace the built in ones, silence means silence, and saving survives a restart', () => {
  const cat = create({ world: raw(), seed: 2, notes: ['  hello  ', '', 7] });
  run(cat, 2);
  cat.choose('note');
  assert.equal(cat.tick(raw(), 0.03).card.text, 'hello');
  cat.setNotes(['# a comment', 'new']);
  assert.deepEqual(cat.notes(), ['new']);
  cat.setNotes('broken');
  assert.deepEqual(cat.notes(), [...NOTES.en]);
  cat.choose('voice.off');
  run(cat, 15);
  cat.choose('feed.fish');
  for (let n = 0; n < 600; n++) assert.ok(!cat.tick(raw(), 0.03).sprites.some(({ id }) => id === 'say'));
  const again = create({ world: raw(), seed: 2, saved: cat.save(100), now: 100, lang: 'sl' });
  assert.ok(again.menu().some((item) => item.items?.some(({ id, checked }) => id === 'voice.off' && checked)));
});

test('a click on her while she lies on her towel is for her, beside her for the towel', () => {
  const cat = create({ world: { w: 1440, h: 900, floor: 830 }, seed: 3 });
  const world = { w: 1440, h: 900, floor: 830, cursor: { x: 700, y: 300 }, away: 10, hour: 14 };
  cat.choose('place.towel');
  let frame = cat.tick(world, 1 / 30);
  for (let n = 0; n < 9000 && !(cat.status().doing === 'towel' && cat.status().motion === 'sleep'); n++) frame = cat.tick(world, 1 / 30);
  for (let n = 0; n < 60; n++) frame = cat.tick(world, 1 / 30);
  const { x, y } = cat.status(), towel = frame.sprites.find(({ id }) => id.startsWith('towel'));
  assert.equal(cat.hit(x, y - 12).id, 'cat');
  const ends = Array.from({ length: 60 }, (_, n) => cat.hit(towel.x + (n * towel.w * towel.scale) / 60, y - 2)?.id);
  assert.ok(ends.some((id) => id?.startsWith('towel')), `${ends}`);
});
