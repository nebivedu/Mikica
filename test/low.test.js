import test from 'node:test';
import assert from 'node:assert/strict';
import { readWorld, surfacesOf, wallsOf } from '../src/world.js';
import { scalePlan, stay } from '../src/plans.js';
import { createDice } from '../src/rng.js';
import { climbsOf } from '../src/climbs.js';
import { step } from '../src/game.js';
import { CAT_GROUND, CAT_W, createCatCanvas, drawCat } from '../src/drawcat.js';
import { propOf } from '../src/state.js';
import { box, choose, desk, doing, live, placed } from './help.mjs';

const BAR = 25, SIZE = 1.5; // the menu bar, and her size
const big = (top, more = {}) => box({ x: 0, y: BAR + top, w: 1440, h: 780 - top, ...more });
const edgeOf = (world) => surfacesOf(world, SIZE).find(({ id }) => id === 'w');
const on = (top, more) => { const world = desk({ windows: [big(top)] }), { y, left, right } = edgeOf(world); return { world, state: placed({ x: 600, y, on: 'w', left, right, ...more }) }; };
/** How far she reaches up from where she stands, in points. */
const heightOf = ({ pose }) => { const { color } = drawCat(createCatCanvas(), pose); return (CAT_GROUND - Math.floor(color.findIndex((dot) => dot) / CAT_W)) * SIZE; };

test('the edge of a window that reaches up to the menu bar is a place for her too, a little lower', () => {
  for (const top of [0, 12, 40, 54, 70, 92]) {
    const world = desk({ windows: [big(top)] }), edge = edgeOf(world);
    assert.ok(edge, `${top} points under the menu bar there is no place for her`);
    assert.ok(edge.y >= BAR + top && edge.y - BAR >= 54 - 0.5, `at ${edge.y}`);
    assert.ok(edge.y - (BAR + top) <= 54, 'it is still the title bar');
    assert.equal(edge.low, true);
    assert.equal(edge.sunk, top < 54);
  }
  assert.ok(!edgeOf(desk({ windows: [box({ y: 300 })] })).low);
});

test('a window that lies beyond the menu bar, or is only a strip, is no place for her', () => {
  assert.equal(edgeOf(desk({ windows: [box({ x: 0, y: -40, w: 1440, h: 900 })] })), undefined);
  assert.equal(edgeOf(desk({ windows: [box({ x: 0, y: 25, w: 1440, h: 40 })] })), undefined);
});

test('of two big windows only the front one counts', () => {
  const world = readWorld({ w: 1440, h: 900, top: BAR, floor: 830, windows: [big(0), big(6, { id: 'back' })] });
  assert.deepEqual(surfacesOf(world, SIZE).map(({ id }) => id), ['floor', 'w']);
});

test('up there she makes herself small: she lies instead of sitting and creeps instead of walking', () => {
  for (const top of [0, 60]) {
    for (const motion of ['sit', 'front', 'tilt', 'listen', 'stand', 'tailFlick', 'love', 'bow', 'stretch', 'loaf', 'knead', 'meow']) { // asleep she would go down first
      const { world, state } = on(top), after = live(doing(state, stay(motion, 9)), 3, { world });
      assert.equal(after.cat.on, 'w');
      assert.ok(heightOf(after) <= 62, `${motion} is ${heightOf(after)} points high`);
    }
    const { world, state } = on(top), tallest = [];
    const walked = live(doing(state, { do: 'go', x: 900, pace: 'run' }), 20, { world, until: ({ cat }) => Math.abs(cat.x - 900) < 2, each: (now, n) => { if (n > 12) tallest.push(heightOf(now)); } });
    assert.ok(Math.abs(walked.cat.x - 900) < 2, `she only got to ${walked.cat.x}`);
    assert.ok(Math.max(...tallest) <= 62, `creeping she is ${Math.max(...tallest)} points high`);
  }
});

test('back where there is room she sits and walks as always', () => {
  const { world, state } = on(0), lying = live(doing(state, stay('sit', 60)), 2, { world });
  assert.notEqual(lying.cat.motion, 'sit');
  const moved = live(lying, 1, { world: desk({ windows: [big(300, { h: 400 })] }) });
  assert.deepEqual([moved.cat.on, moved.cat.motion], ['w', 'sit']);
});

test('she gets up there by herself, stays a while and comes down again, but does not live there', () => {
  const world = desk({ windows: [big(0)], away: 30, cursor: { x: 1300, y: 500 } });
  const shares = [1, 2, 3].map((seed) => { let [up, all, times, before] = [0, 0, 0, false]; live(placed({}, seed), 1500, { world, each: ({ cat }) => { all++; const now = cat.on === 'w'; if (now) up++; if (now && !before) times++; before = now; } }); return { share: up / all, times }; });
  assert.ok(shares.every(({ times }) => times >= 1), JSON.stringify(shares));
  assert.ok(shares.some(({ share }) => share > 0.04) && shares.every(({ share }) => share < 0.5), JSON.stringify(shares));
});

test('she can also climb the side of a window that is nearly as high as the screen', () => {
  const window = big(0, { x: 300, w: 800 }), world = desk({ windows: [window] }), surfaces = surfacesOf(world, SIZE), state = placed({ x: 200 });
  const tools = { world, surfaces, dice: createDice(1), climbs: climbsOf([], surfaces, world, SIZE) }, wall = wallsOf(world, surfaces, SIZE).find(({ side }) => side === -1);
  const up = live(doing(state, ...scalePlan(state, tools, wall)), 30, { world, until: ({ cat }) => cat.on === 'w' });
  assert.equal(up.cat.y, edgeOf(world).y);
});

test('her things do not end up in front of a window that fills the screen', () => {
  const world = desk({ windows: [big(0)] }), there = live(placed({ x: 700 }), 3, { world, events: choose('place.cushion') });
  assert.equal(there.props[0].on, 'floor');
  const { state } = on(0), given = live(doing(state, stay('sit', 30)), 4, { world, events: choose('play.yarn'), until: ({ props }) => props[0].on !== null });
  assert.equal(given.props[0].on, 'floor');
});

test('a thing on a window stays in sight when the window is pushed up to the menu bar, and falls when there is no edge left', () => {
  const low = desk({ windows: [box({ y: 400 })] }), put = live(placed({ x: 500, y: 400, on: 'w', left: 300, right: 1000 }), 3, { world: low, events: choose('place.cushion') });
  assert.equal(put.props[0].on, 'w');
  const high = live(put, 1, { world: desk({ windows: [box({ y: BAR + 40 })] }) });
  assert.deepEqual([high.props[0].on, high.props[0].hidden, high.props[0].y], ['w', false, BAR + 40]);
  assert.equal(live(high, 2, { world: desk({ windows: [box({ y: BAR })] }) }).props[0].on, 'floor');
});

test('petted up there she purrs lying down', () => {
  const { world, state } = on(0), y = edgeOf(world).y;
  const petted = live(doing(state, stay('sit', 60)), 3, { world: (now, n) => ({ ...world, away: 0, cursor: { x: now.cat.x + 14 * Math.sin(n / 2), y: y - 20 } }) });
  assert.deepEqual([petted.doing, petted.cat.motion], ['pet', 'purrLoaf']);
  assert.ok(propOf(step(petted, world, [], 0.03), 'none') === undefined);
});
