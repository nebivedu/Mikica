import test from 'node:test';
import assert from 'node:assert/strict';
import { readWorld, surfacesOf } from '../src/world.js';
import { createState, readSaved, writeSaved } from '../src/state.js';
import { moodOf, passTime } from '../src/needs.js';
import { createDice } from '../src/rng.js';

const box = (id, x, y, w, h) => ({ id, x, y, w, h });

test('the floor is always there, window tops only when they are wide enough; under the menu bar there is little room', () => {
  const world = readWorld({ w: 1440, h: 900, floor: 830, windows: [box('a', 200, 300, 600, 400), box('high', 0, 24, 1440, 800), box('thin', 900, 400, 80, 90)] });
  assert.deepEqual(surfacesOf(world, 2).map((s) => [s.id, s.low === true]), [['floor', false], ['a', false], ['high', true]]);
});

test('a window in front hides the part of the edge behind it', () => {
  const world = readWorld({ w: 1440, h: 900, windows: [box('front', 400, 200, 300, 400), box('back', 200, 300, 800, 400)] });
  const back = surfacesOf(world, 2).filter((s) => s.id === 'back').map(({ x0, x1 }) => [x0, x1]);
  assert.deepEqual(back, [[200, 400], [700, 1000]]);
});

test('broken input from the host becomes a usable world', () => {
  const world = readWorld({ w: NaN, h: 'x', windows: [null, { id: 1, x: 'a' }, box(2, 0, 300, 500, 100)], cursor: null, hour: 99 });
  assert.equal(world.windows.length, 1);
  assert.ok(world.w > 0 && world.floor > 0 && world.hour <= 24);
});

test('saving and loading keeps needs and settings; time away makes her hungry but never starving', () => {
  const state = createState({ world: readWorld({}), now: 1000 });
  const saved = writeSaved({ ...state, needs: { food: 0.9, energy: 0.2, fun: 0.5, love: 1 }, settings: { size: 'large', voice: 'quiet', lang: 'sl', fx: 'soft', mute: true, grab: false, met: true, drops: true } }, 1000);
  const soon = readSaved(saved, 1000);
  assert.deepEqual([soon.needs.food, soon.settings], [0.9, { size: 'large', voice: 'quiet', lang: 'sl', fx: 'soft', mute: true, grab: false, met: true, drops: true }]);
  const later = readSaved(saved, 1000 + 30 * 24 * 3600);
  assert.equal(later.needs.food, 0.25);
  assert.equal(later.needs.energy, 1);
});

test('a damaged save gives a fresh cat', () => {
  for (const saved of ['{oops', 'null', '[]', '{"needs":{"food":"x"},"settings":{"size":"constructor"}}', undefined]) {
    const { needs, settings } = readSaved(saved, 5);
    assert.ok(Object.values(needs).every((v) => v > 0 && v <= 1), String(saved));
    assert.equal(settings.size, 'medium');
  }
});

test('needs go down while awake, sleep restores energy, nothing reaches zero love', () => {
  const state = createState({ world: readWorld({}) });
  const awake = passTime(state, 3600);
  assert.ok(awake.needs.food < state.needs.food && awake.needs.energy < state.needs.energy);
  const asleep = passTime({ ...state, cat: { ...state.cat, motion: 'sleep' }, needs: { ...state.needs, energy: 0.1 } }, 900);
  assert.ok(asleep.needs.energy > 0.5);
  let neglected = state;
  for (let n = 0; n < 200; n++) neglected = passTime(neglected, 3600);
  assert.ok(neglected.needs.love >= 0.2);
  assert.equal(moodOf({ food: 0.1, energy: 1, fun: 1, love: 1 }), 'hungry');
});

test('dice repeat for the same seed and respect weights', () => {
  const [a, b] = [createDice(7), createDice(7)];
  assert.deepEqual([a.roll(), a.roll()], [b.roll(), b.roll()]);
  const dice = createDice(1);
  const picks = Array.from({ length: 300 }, () => dice.weighted([{ n: 1, weight: 9 }, { n: 2, weight: 1 }, { n: 3, weight: 0 }]).n);
  assert.ok(picks.filter((n) => n === 1).length > 220 && !picks.includes(3));
  assert.equal(dice.weighted([{ weight: 0 }]), undefined);
});
