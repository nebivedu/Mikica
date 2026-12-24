import test from 'node:test';
import { WORDS } from '../src/words.js';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { stay } from '../src/plans.js';
import { CATALOG } from '../src/catalog.js';
import { choose, desk, doing, live, placed } from './help.mjs';

const down = (state, x, y) => [{ type: 'down', target: 'cat', x, y }];
const rubbing = (s, n) => desk({ cursor: { x: s.cat.x + 26 * Math.sin(n / 4), y: s.cat.y - 18 }, away: 0 });
const lying = (motion = 'loaf') => live(doing(placed(), stay(motion, 300)), 1);
const rubbed = (seconds, motion) => { const start = lying(motion); return live(start, seconds, { world: rubbing, events: down(start, start.cat.x, start.cat.y - 18) }); };

test('while she lies down, a hand moving on her rubs her belly and does not lift her', () => {
  for (const motion of ['loaf', 'flop', 'sleep', 'belly', 'sploot']) {
    const now = rubbed(3, motion);
    assert.equal(now.doing, 'rub', motion);
    assert.equal(now.cat.motion, 'bellyRub', motion);
    assert.equal(now.cat.on, 'floor');
    assert.ok(now.needs.love > 0.6, 'she loves it');
  }
});

test('she stops purring soon after the hand is gone', () => {
  const start = rubbed(3), released = live(start, 0.04, { world: desk({ cursor: start.cursor }), events: [{ type: 'up' }] });
  const after = live(released, 10, { until: (s) => s.cat.motion === 'flop' });
  assert.equal(after.cat.on, 'floor');
  assert.equal(after.grip, null);
});

test('sooner or later she hugs the hand and kicks', () => {
  const start = lying();
  live(start, 60, { world: rubbing, events: down(start, start.cat.x, start.cat.y - 18), until: (s) => s.cat.motion === 'kick' });
});

test('pulled up clearly she is still picked up, and so she is when she stands', () => {
  const start = rubbed(2), up = live(start, 0.5, { world: (s, n) => desk({ cursor: { x: start.cat.x, y: start.cat.y - 18 - n * 12 } }) });
  assert.equal(up.cat.motion, 'dangle');
  const standing = placed({ motion: 'stand' });
  assert.equal(live(doing(standing, stay('stand', 9)), 0.4, { world: desk({ cursor: { x: 740, y: 800 } }), events: down(standing, 700, 800) }).cat.motion, 'dangle');
});

/** Given catnip, until she holds the cursor. */
function thief(seed = 1, changes = {}) {
  const world = desk({ cursor: { x: 760, y: 600 }, away: 1 });
  const start = { ...placed({}, seed), ...changes };
  return live(start, 80, { world, events: choose('play.catnip'), until: (s) => s.stolen !== null });
}

test('catnip makes her race and climb, then she takes the cursor and gives it back within seconds', () => {
  const holding = thief(), world = desk({ cursor: { x: 760, y: 600 }, away: 1 });
  let moved = 0, before = holding.stolen;
  const later = live(holding, 5.2, { world, each: (s) => { if (s.stolen) { moved += Math.hypot(s.stolen.x - before.x, s.stolen.y - before.y); before = s.stolen; } }, until: (s) => s.stolen === null });
  assert.ok(moved > 60, `it only moved ${moved} points`);
  assert.equal(live(later, 30, { world, each: (s) => assert.equal(s.stolen, null) }).stolen, null);
});

test('she lets go at once when a button is held or the hand pulls hard', () => {
  const at = { cursor: { x: 760, y: 600 }, away: 0 };
  assert.equal(live(thief(), 0.1, { world: desk({ ...at, pressed: true }) }).stolen, null);
  assert.equal(live(thief(2), 0.4, { world: desk({ ...at, tug: 200 }) }).stolen, null);
  assert.equal(live(thief(3), 0.05, { world: desk(at), events: [{ type: 'down', target: null, x: 1, y: 1 }] }).stolen, null);
  assert.equal(live(live(thief(4), 1, { world: desk(at) }), 0.1, { world: desk(at), events: choose('ask.sit') }).stolen, null);
});

test('she never touches the cursor when that is switched off', () => {
  const off = live(placed(), 0.1, { events: choose('grab') });
  assert.equal(off.settings.grab, false);
  live(off, 60, { world: desk({ cursor: { x: 760, y: 600 }, away: 1 }), events: choose('play.catnip'), each: (s) => assert.equal(s.stolen, null) });
});

test('the panel shows her needs, a picture for everything, and the towel in her place', () => {
  const cat = create({ world: { w: 1440, h: 900, floor: 830 }, seed: 2 });
  for (const lang of ['en', 'sl']) {
    cat.choose(`lang.${lang}`);
    cat.tick({ w: 1440, h: 900, floor: 830 }, 0.03);
    const panel = cat.panel();
    assert.equal(panel.needs.length, 4);
    assert.ok(cat.picture(panel.face).w > 10);
    assert.deepEqual(panel.tabs.map(({ id }) => id), Object.keys(CATALOG));
    for (const { items, title } of panel.tabs) {
      assert.ok(title);
      for (const item of items) {
        const { w, h } = cat.picture(item.art) ?? assert.fail(`no picture for ${item.id}`);
        assert.equal(cat.pixels(item.art).length, w * h * 4);
        assert.ok(item.title);
      }
    }
    const { rows, switches, actions } = panel.settings;
    assert.ok([...rows.flatMap(({ items }) => items), ...switches, ...actions].every(({ id, title }) => id && title));
    const group = (id) => panel.tabs.find((tab) => tab.id === id).items.map((item) => item.id);
    assert.ok(group('place').includes('place.towel') && !group('play').some((id) => id.includes('towel')));
  }
  assert.equal(cat.picture('pose:constructor'), null);
});

test('whoever holds something for the first time is told how to put it down, and only until they have done it', () => {
  const world = (more) => desk({ cursor: { x: 700, y: 500 }, away: 0, ...more }), cat = create({ world: world(), seed: 4 });
  const run = (pick, more = {}, seconds = 0.3) => { if (pick) cat.choose(pick); let last; for (let t = 0; t < seconds; t += 1 / 30) last = cat.tick(world(more), 1 / 30); return last.card?.text; };
  assert.equal(run('play.laser'), WORDS.en.putDown);
  assert.equal(run(null, {}, 8), undefined, 'the words go away by themselves');
  assert.equal(run('play.feather'), WORDS.en.putDown, 'it is still in the hand of somebody who does not know');
  assert.equal(run(null, { pressed: true }), undefined, 'a click puts it down, and the words are gone');
  run(null);
  assert.equal(run('play.laser'), undefined, 'now they know');
  const again = create({ world: world(), seed: 4, saved: cat.save(5), now: 6 });
  again.choose('play.laser');
  assert.equal(again.tick(world(), 1 / 30).card, null, 'also the next day');
});
