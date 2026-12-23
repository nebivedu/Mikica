import test from 'node:test';
import assert from 'node:assert/strict';
import { addProp, begin, withCat } from '../src/state.js';
import { createScene } from '../src/scene.js';
import { bedPlan, boxPlan, enjoyPlan, piecePlan, stay } from '../src/plans.js';
import { MOTIONS } from '../src/motions.js';
import { surfacesOf } from '../src/world.js';
import { surfacesWith } from '../src/things.js';
import { HOLE, HOLE_X, HOLE_Y } from '../src/course.js';
import { createDice } from '../src/rng.js';
import { desk, live, placed } from './help.mjs';

const SIZE = 1.5;
/** Dots of her that can be seen and lie where bad(u, v) says so; u and v are dots in the picture of the thing. */
function poking(scene, state, id, bad) {
  const all = scene.sprites(state), her = all.find((one) => one.id === 'cat'), front = all.find((one) => one.id === `${id}:front`), back = all.find((one) => one.id === id);
  const dotsOf = (one) => { const bytes = scene.pixels(one.art); return new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4); };
  const [mine, cover] = [dotsOf(her), dotsOf(front)], [ox, oy] = [Math.round((her.x - back.x) / SIZE), Math.round((her.y - back.y) / SIZE)];
  let count = 0;
  mine.forEach((dot, at) => {
    if (!dot) return;
    const [u, v] = [(at % her.w) + ox, Math.floor(at / her.w) + oy];
    const covered = front.z > her.z && u >= 0 && v >= 0 && u < front.w && v < front.h && cover[v * front.w + u];
    if (!covered && bad(u, v, back)) count += 1;
  });
  return count;
}
function scene(kind, side = -1, cursor = { x: 100, y: 100 }) {
  const world = desk({ cursor }), fixed = kind === 'hammock';
  const state = live(addProp(placed({ x: 700 + side * 160 }), kind, 700, fixed ? 700 : 829, fixed ? { on: 'air' } : {}), 0.4, { world });
  const surfaces = surfacesWith(surfacesOf(world, SIZE), state.props, world, SIZE);
  return { world, state, prop: state.props[0], surfaces, tools: (n) => ({ world, dice: createDice(n), dt: 1 / 30, surfaces, climbs: [] }) };
}
const planWith = (makes, wanted) => { for (let n = 1; n < 80; n++) { const plan = makes(n); if (plan.some((one) => one.do === wanted)) return plan; } throw new Error(`no ${wanted}`); };
const outsideHole = (u, v) => Math.hypot(u - HOLE_X, v - HOLE_Y) > HOLE + 2;

test('in her house nothing of her shows but what is in the round door', () => {
  for (const side of [-1, 1]) for (const cursor of [{ x: 100, y: 100 }, { x: 700, y: 760 }, { x: 1300, y: 500 }]) {
    const { world, state, prop, tools } = scene('house', side, cursor), pictures = createScene(), plan = planWith((n) => enjoyPlan(state, prop, tools(n)), 'den');
    let seen = 0;
    live(begin(state, 'enjoy', plan), 40, { world, each: (s, n) => {
      if (s.cat.motion !== 'den' || s.cat.motionT < 0.4 || n % 5) return;
      seen += 1;
      assert.equal(poking(pictures, s, prop.id, outsideHole), 0, `${n}: she sticks out`);
    } });
    assert.ok(seen > 20);
  }
});

test('she goes into her house through the door, not through the wall', () => {
  for (const side of [-1, 1]) {
    const { world, state, prop, tools } = scene('house', side), pictures = createScene(), sizes = [];
    live(begin(state, 'enjoy', planWith((n) => enjoyPlan(state, prop, tools(n)), 'den')), 24, { world, each: (s) => { // one visit; later she likes to go in again
      const all = pictures.sprites(s), her = all.find((one) => one.id === 'cat');
      assert.ok(all.filter((one) => one.id.startsWith('house')).every((one) => one.z < her.z), 'the house is before her');
      if (Math.abs(s.cat.x - prop.x) < 90 * SIZE) sizes.push(poking(pictures, s, prop.id, outsideHole));
    } });
    const jumps = sizes.slice(1).filter((size, n) => Math.abs(size - sizes[n]) > 700);
    assert.equal(jumps.length, 0, `she vanishes or appears at once: ${jumps}`);
    assert.ok(sizes.includes(0) && sizes.at(-1) > 300);
  }
});

test('petted in her house she stays behind the door', () => {
  const { world, state, prop } = scene('house'), pictures = createScene();
  const inside = live(withCat(begin(withCat(state, { x: 694 }), 'pet', [{ do: 'enter', id: prop.id }, stay('purrDen', 20)]), {}), 1, { world });
  live(inside, 5, { world, each: (s) => assert.equal(poking(pictures, s, prop.id, outsideHole), 0) });
});

test('in the tunnel her ears stay under its top', () => {
  for (const side of [-1, 1]) for (const run of [false, true]) {
    const { world, state, prop, tools } = scene('tunnel', side), pictures = createScene();
    const plan = run ? piecePlan(state, prop, tools(1)) : enjoyPlan(state, prop, tools(1));
    let seen = 0;
    live(begin(state, 'enjoy', plan), 25, { world, each: (s) => {
      if (s.cat.inside !== prop.id) return;
      seen += 1;
      assert.equal(poking(pictures, s, prop.id, (u, v, { w, h }) => u > 9 && u < w - 10 && (v < 0 || v >= h)), 0);
    } });
    assert.ok(seen > 10);
  }
});

test('the box covers all of her that is in it', () => {
  for (const side of [-1, 1]) {
    const { world, state, prop, tools } = scene('box', side), pictures = createScene(), seen = new Set();
    live(begin(state, 'box', boxPlan(state, prop, tools(4))), 40, { world, each: (s) => {
      if (!['box', 'duck'].includes(s.cat.motion)) return;
      seen.add(s.cat.motion);
      assert.equal(poking(pictures, s, prop.id, (u, v, { h }) => v >= h || (v > 10 && (u < 5 || u > 40))), 0, s.cat.motion);
    } });
    assert.deepEqual([...seen].sort(), ['box', 'duck']);
  }
});

test('in the hammock nothing of her hangs out below, whatever she does', () => {
  const { world, state, prop, surfaces } = scene('hammock'), top = surfaces.find((one) => one.thing === prop.id), pictures = createScene();
  for (const motion of Object.keys(MOTIONS).filter((name) => !['hang', 'pullUp', 'climb', 'leap', 'drop', 'dangle'].includes(name))) {
    for (const facing of [-1, 1]) for (const nap of motion === 'sleep' ? [0, 1, 2, 3] : [0]) {
      const lies = begin(withCat({ ...state, turn: facing }, { x: prop.x, y: top.y, on: top.id, left: top.left, right: top.right, facing, nap }), 'look', [stay(motion, 60, { nap })]);
      const now = live(lies, 1.5, { world }), below = poking(pictures, now, prop.id, (u, v, { w, h }) => v >= h || ((u < 0 || u >= w) && v > 12));
      assert.equal(below, 0, `${motion} ${nap}, facing ${facing}: ${below} dots`);
    }
  }
});

test('she curls up small on narrow beds and stretches out only where there is room', () => {
  const napsOn = (kind) => { const { state, prop, tools } = scene(kind); return new Set(Array.from({ length: 60 }, (_, n) => bedPlan(state, prop, tools(n + 1), 60).find((one) => one.motion === 'sleep').nap)); };
  for (const kind of ['cushion', 'tower', 'house', 'tree']) assert.deepEqual([...napsOn(kind)].sort(), [0, 2], kind);
  for (const kind of ['towel', 'hammock']) assert.equal(napsOn(kind).size, 4, kind);
});
