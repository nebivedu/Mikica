import test from 'node:test';
import assert from 'node:assert/strict';
import { step, nextDelay } from '../src/game.js';
import { readWorld } from '../src/world.js';
import { createState, propOf } from '../src/state.js';
import { EFFECTS, ACTS } from '../src/acts.js';
import { MOVES } from '../src/moves.js';
import { MOTIONS } from '../src/motions.js';
import { POSE_KEYS } from '../src/poses.js';

const NOTES = ['one', 'two'];
const desk = (changes = {}) => readWorld({ w: 1440, h: 900, floor: 830, top: 25, cursor: { x: 700, y: 400 }, away: 10, hour: 14, ...changes });
const born = (changes = {}) => ({ ...createState({ seed: 3, world: desk(), notes: NOTES }), nextGift: 1e9, nextMeow: 1e9, ...changes });

/** Lives for the given seconds; until stops early, world and events may depend on the state. */
function live(state, seconds, { world = desk(), events = [], until, each } = {}) {
  let now = state;
  const dt = 1 / 30;
  for (let t = 0; t < seconds; t += dt) {
    now = step(now, typeof world === 'function' ? world(now) : world, t === 0 ? events : [], dt);
    each?.(now);
    if (until?.(now)) return now;
  }
  if (until) assert.fail(`never happened in ${seconds} s; she was doing ${now.doing} (${now.cat.motion})`);
  return now;
}
const settled = () => live(born(), 20, { until: (s) => s.cat.on === 'floor' && s.cat.motion !== 'land' });
const ask = (state, id, seconds, options = {}) => live(state, seconds, { events: [{ type: 'choose', id }], ...options });

test('she arrives from above and lands on the floor', () => {
  const state = settled();
  assert.equal(state.cat.y, 830);
  assert.equal(state.cat.vy, 0);
});

test('a step never changes the state it was given', () => {
  const freeze = (value) => {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) Object.values(Object.freeze(value)).forEach(freeze);
    return value;
  };
  let state = freeze(born());
  for (let n = 0; n < 600; n++) state = freeze(step(state, desk(), n === 100 ? [{ type: 'choose', id: 'feed.fish' }] : [], 1 / 30));
  assert.ok(state.clock > 19);
});

test('the same seed lives the same life', () => {
  const [a, b] = [live(born(), 60), live(born(), 60)];
  assert.deepEqual(a.cat, b.cat);
});

for (const kind of ['fish', 'chicken', 'shrimp', 'kibble', 'water']) {
  test(`she walks to ${kind}, finishes it and the dish goes away`, () => {
    const hungry = { ...settled(), needs: { food: 0.4, energy: 0.8, fun: 0.5, love: 0.5 } };
    const eaten = ask(hungry, `feed.${kind}`, 60, { until: (s) => s.props.some((p) => p.kind === kind && p.left === 0) });
    assert.ok(eaten.needs.food > hungry.needs.food);
    live(eaten, 30, { until: (s) => !s.props.some((p) => p.kind === kind) });
  });
}

test('when she has had enough she sniffs, refuses and leaves the food', () => {
  const now = settled(), full = { ...now, meals: [now.clock, now.clock, now.clock], needs: { food: 1, energy: 0.8, fun: 0.5, love: 0.5 } };
  const refused = ask(full, 'feed.fish', 40, { until: (s) => s.props.some((p) => p.refused) });
  assert.equal(refused.props.find((p) => p.kind === 'fish').left, 1);
});

test('she licks churu from the hand only when it is within reach', () => {
  const base = settled();
  const low = (s) => desk({ cursor: { x: s.cat.x > 720 ? 500 : 900, y: 830 - 45 } });
  const start = live(base, 0.1, { world: low });
  const hand = { x: start.cursor.x, y: start.cursor.y };
  const done = ask(start, 'feed.churu', 40, { world: desk({ cursor: hand }), until: (s) => s.clock > start.clock + 1 && !s.props.length });
  assert.ok(done.needs.food > start.needs.food);
  const high = ask(settled(), 'feed.churu', 10, { world: desk({ cursor: { x: 700, y: 200 } }) });
  assert.equal(high.props[0].left, 1);
});

for (const toy of ['yarn', 'mouse', 'laser', 'feather', 'butterfly']) {
  test(`she hunts the ${toy} and has fun`, () => {
    const start = { ...settled(), needs: { food: 0.8, energy: 0.9, fun: 0.3, love: 0.5 } };
    let leapt = false;
    const world = (s) => desk({ cursor: { x: 700 + 250 * Math.sin(s.clock * 0.7), y: 770 } });
    const after = ask(start, `play.${toy}`, 45, { world, each: (s) => { leapt ||= s.doing === 'hunt' && s.cat.motion === 'leap'; } });
    assert.ok(leapt);
    assert.ok(after.needs.fun > start.needs.fun);
  });
}

test('she kneads her towel, naps on it, and goes back to it when asked to sleep', () => {
  const tired = settled(), napping = ask({ ...tired, needs: { ...tired.needs, energy: 0.35 } }, 'place.towel', 200, { until: (s) => s.doing === 'towel' && s.cat.motion === 'sleep' });
  const towel = napping.props.find((p) => p.kind === 'towel');
  assert.ok(Math.abs(napping.cat.x - towel.x) < 6, 'in the middle of it');
  const elsewhere = { ...napping, plan: [], cat: { ...napping.cat, x: 1200, motion: 'sit' } };
  const again = ask(elsewhere, 'ask.sleep', 40, { until: (s) => s.cat.motion === 'sleep' });
  assert.ok(Math.abs(again.cat.x - towel.x) < 6);
  assert.ok(!ask(again, 'place.towel', 1).props.some((p) => p.kind === 'towel'), 'choosing it again puts it away');
});

test('she gets into the box and out again', () => {
  const inside = ask(settled(), 'play.box', 120, { until: (s) => s.cat.motion === 'box' });
  assert.ok(Math.abs(inside.cat.x - inside.props[0].x) < 10);
  live(inside, 60, { until: (s) => s.cat.motion !== 'box' && s.cat.on === 'floor' });
});

test('picked up she dangles, dropped she lands on her feet', () => {
  const start = settled();
  const at = { x: start.cat.x, y: start.cat.y - 60 };
  const held = live(start, 1.5, { world: (s) => desk({ cursor: { x: at.x + 5 + 100 * Math.min(1, s.clock - start.clock), y: 400 } }), events: [{ type: 'down', target: 'cat', ...at }] });
  assert.equal(held.cat.motion, 'dangle');
  const dropped = live(held, 5, { world: desk({ cursor: { x: at.x + 105, y: 400 } }), events: [{ type: 'up' }], until: (s) => s.cat.on !== null });
  assert.equal(dropped.cat.y, 830);
});

test('stroking makes her purr and love more, and she stops when the hand leaves', () => {
  const start = settled();
  const hand = (s) => desk({ cursor: { x: s.cat.x + 40 * Math.sin(s.clock * 9), y: s.cat.y - 50 } });
  const purring = live(start, 8, { world: hand, until: (s) => s.cat.motion.startsWith('purr') });
  const later = live(purring, 4, { world: hand });
  assert.ok(later.needs.love > purring.needs.love);
  live(later, 12, { until: (s) => !s.cat.motion.startsWith('purr') });
});

test('she jumps onto a window, rides along when it moves and falls when it closes', () => {
  const at = (x) => desk({ windows: [{ id: 9, x, y: 420, w: 700, h: 300 }], away: 10 });
  const up = live(born(), 900, { world: at(300), until: (s) => s.cat.on === '9' && s.cat.motion !== 'land' });
  const moved = step(up, at(340), [], 1 / 30);
  assert.ok(moved.cat.x - up.cat.x > 30);
  const falling = step(moved, desk(), [], 1 / 30);
  assert.equal(falling.cat.on, null);
  live(falling, 5, { until: (s) => s.cat.on === 'floor' });
});

test('she brings a note, and clicking it opens the next one', () => {
  const brought = ask(settled(), 'ask.gift', 90, { until: (s) => s.props.some((p) => ['note', 'rose'].includes(p.kind) && p.on === 'floor') });
  assert.equal(brought.cat.carry, null);
  assert.ok(brought.cat.x > 100 && brought.cat.x < 1340 && brought.props[0].x > 0 && brought.props[0].x < 1440);
  const read = ask(brought, 'note', 0.1);
  assert.equal(read.card.text, 'one');
  assert.equal(ask(read, 'note', 0.1).card.text, 'two');
});

test('when interrupted she drops what she carries instead of losing it', () => {
  const carrying = ask(settled(), 'ask.gift', 60, { until: (s) => s.cat.carry !== null && s.cat.x > 100 && s.cat.x < 1300 });
  const after = ask(carrying, 'ask.sit', 0.1);
  assert.equal(after.cat.carry, null);
  assert.equal(after.props.length, 1);
});

test('left alone she sleeps, and greets whoever comes back', () => {
  const asleep = live(settled(), 400, { world: desk({ away: 700, hour: 23.5 }), until: (s) => s.cat.motion === 'sleep' });
  assert.ok(nextDelay(live(asleep, 3, { world: desk({ away: 700, hour: 23.5 }) })) >= 1 / 12);
  assert.equal(live(asleep, 1, { world: desk({ away: 0 }) }).doing, 'greet');
});

test('unknown menu choices and stray events do nothing', () => {
  const state = settled();
  const after = live(state, 0.05, { events: [{ type: 'choose', id: 'feed.constructor' }, { type: 'choose', id: 'size.toString' }, { type: 'up' }, { type: 'what' }, { type: 'down', target: 'gone-1', x: 1, y: 1 }] });
  assert.deepEqual(after.settings, state.settings);
  assert.equal(after.props.length, 0);
});

test('every motion gives a full pose of real numbers', () => {
  for (const [name, motion] of Object.entries(MOTIONS)) {
    for (const t of [0, 0.3, 1.7, 9]) {
      const pose = motion(t, { phase: t, swing: 0.2, reach: 1 });
      for (const key of POSE_KEYS) assert.ok(Number.isFinite(pose[key]), `${name}.${key}`);
    }
  }
});
