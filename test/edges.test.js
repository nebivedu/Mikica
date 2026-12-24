import test from 'node:test';
import assert from 'node:assert/strict';
import { step, nextDelay } from '../src/game.js';
import { readWorld } from '../src/world.js';
import { addProp, begin, createState, propOf, withCat } from '../src/state.js';
import { createScene } from '../src/scene.js';
import { catnipPlan, cupPlan, stay } from '../src/plans.js';
import { surfacesOf } from '../src/world.js';
import { createDice } from '../src/rng.js';
import { MOVES } from '../src/moves.js';

const DT = 1 / 30, FLOOR_Y = 830;
const desk = (changes = {}) => readWorld({ w: 1440, h: 900, floor: FLOOR_Y, top: 25, cursor: { x: 700, y: 300 }, away: 10, hour: 14, ...changes });
const live = (state, seconds, { world = desk(), events = [], each } = {}) => {
  let now = state;
  for (let n = 0; n < seconds / DT; n++) {
    now = step(now, typeof world === 'function' ? world(now, n) : world, n === 0 ? events : [], DT);
    each?.(now, n);
  }
  return now;
};
const choose = (id) => [{ type: 'choose', id }];
/** On the floor at x, or on a window, with nothing planned. */
const placed = (changes = {}, seed = 3) => begin(withCat({ ...createState({ seed, world: desk(), notes: ['one'] }), nextGift: 1e9, nextMeow: 1e9 },
  { x: 700, y: FLOOR_Y, vy: 0, on: 'floor', aim: null, motion: 'sit', motionT: 1, ...changes }), 'watch', []);
const doing = (state, ...plan) => begin(state, 'watch', plan);
const window = (changes = {}) => ({ id: 'w', x: 300, y: 420, w: 700, h: 300, ...changes });

test('put down a little too low, she stands on the floor at once', () => {
  const cursor = { x: 700, y: 765 };
  const held = live({ ...placed(), grip: { what: 'cat', x: 600, y: 700, moved: true } }, 0.5, { world: desk({ cursor }) });
  let lowest = 0;
  live(held, 2, { world: desk({ cursor }), events: [{ type: 'up' }], each: ({ cat }) => { lowest = Math.max(lowest, cat.y); } });
  assert.ok(lowest <= FLOOR_Y + 5, `she sank to ${lowest}`);
});

test('when the screen gets smaller, she and her food come back into view', () => {
  const small = desk();
  const hungry = { ...placed({ x: 2300 }), needs: { food: 0.3, energy: 0.8, fun: 0.5, love: 0.5 } };
  const fish = live(addProp(hungry, 'fish', 2000, 300), 1, { world: desk({ w: 2560 }) });
  const later = live(fish, 40, { world: small });
  assert.ok(later.cat.x > 0 && later.cat.x < 1440, `she is at ${later.cat.x}`);
  assert.ok(later.needs.food > 0.5, 'she ate the fish');
  const sleeping = live(doing(placed({ x: 2200, motion: 'sleep' }), stay('sleep', 900)), 8, { world: small });
  assert.ok(sleeping.cat.x < 1440 && sleeping.cat.motion === 'sleep', `${sleeping.cat.motion} at ${sleeping.cat.x}`);
});

test('food that is taken away before the first bite does not make her happy', () => {
  const start = { ...addProp(placed(), 'fish', 760, FLOOR_Y - 1), needs: { food: 0.3, energy: 0.8, fun: 0.5, love: 0.5 } };
  let now = start;
  while (now.plan[0]?.do !== 'eat') now = live(now, DT);
  const fun = now.needs.fun;
  const after = live({ ...now, props: [] }, 1);
  assert.ok(after.needs.fun <= fun && !after.bits.some((bit) => bit.kind === 'heart'));
});

test('called while she is fetching a gift, she runs back in', () => {
  for (const id of ['ask.sleep', 'ask.sit', 'play.box', 'feed.fish']) {
    let now = live(placed({ x: 300 }), DT, { events: choose('ask.gift') });
    while (now.cat.x > -100) now = live(now, DT);
    let steps = 0, before = now.cat.x;
    const later = live(now, 6, { events: choose(id), each: ({ cat }) => { steps = Math.max(steps, Math.abs(cat.x - before)); before = cat.x; } });
    assert.ok(later.cat.x > 0, `${id}: she is at ${later.cat.x}`);
    assert.ok(steps < 60, `${id}: she jumped ${steps} points at once`);
  }
});

test('a box that was moved once does not keep the pictures coming', () => {
  const box = addProp(placed({ x: 1200 }), 'box', 300, FLOOR_Y, { on: 'floor' });
  const id = box.props[0].id;
  const dragged = live({ ...box, grip: { what: id, x: 250, y: 800, moved: true } }, 0.5, { world: desk({ cursor: { x: 300, y: 700 } }) });
  const dropped = live(dragged, 3, { events: [{ type: 'up' }] });
  const asleep = live(doing(dropped, stay('sleep', 900)), 8);
  assert.equal(propOf(asleep, id).on, 'floor');
  assert.ok(nextDelay({ ...asleep, bits: [] }) >= 1 / 8, 'a sleeping cat needs few pictures');
});

test('churu right above her head is eaten too', () => {
  for (const off of [-4, 0, 4]) {
    const treat = addProp({ ...placed(), needs: { food: 0.3, energy: 0.8, fun: 0.5, love: 0.5 } }, 'churu', 700 + off, 750, { held: 'click' });
    const later = live(treat, 25, { world: desk({ cursor: { x: 700 + off, y: 750 }, away: 0 }) });
    assert.ok(!later.props.some((prop) => prop.kind === 'churu' && prop.left > 0.2), `${off}: ${later.props[0]?.left} left`);
  }
});

const withCup = () => {
  const world = desk({ windows: [window()] });
  const up = placed({ x: 900, y: 420, on: 'w', left: 300 });
  const plan = cupPlan(up, { world, surfaces: surfacesOf(world, 1.5) });
  return live(begin(up, 'cup', plan), 0.5, { world });
};

test('a cup rides on its window and falls when the window closes', () => {
  const state = withCup(), cup = state.props[0];
  assert.equal(cup.on, 'w');
  const moved = live(state, 0.1, { world: desk({ windows: [window({ x: 200, y: 460 })] }) });
  assert.deepEqual([moved.props[0].x, moved.props[0].y], [cup.x - 100, 460]);
  const closed = live(state, 2, { world: desk() });
  assert.ok(!closed.props.some((prop) => prop.kind === 'cup'), 'it broke on the floor');
});

test('she pushes the cup off the edge where the window is now', () => {
  const moving = (_, n) => desk({ windows: [window({ x: n < 30 ? 300 : 200 })] });
  let furthest = 0;
  const broken = live(withCup(), 14, { world: moving, each: ({ props }, n) => props.filter((p) => n > 31 && p.kind === 'cup' && p.on).forEach((p) => { furthest = Math.max(furthest, p.x); }) });
  assert.ok(furthest > 880 && furthest < 920, `the cup jumped to ${furthest}`);
  assert.ok(!broken.props.some((prop) => prop.kind === 'cup'));
});

test('a hungry cat asks for food, but not somebody who is typing or not there', () => {
  const meowsIn = (voice, changes) => {
    let asked = 0;
    const start = { ...placed(), nextMeow: 0, cursor: { ...placed().cursor, still: 10 }, settings: { ...placed().settings, voice } };
    let now = start;
    for (let n = 0; n < 2400 / 0.2; n++) {
      now = step({ ...now, needs: { ...now.needs, food: 0.2 } }, desk(changes), [], 0.2);
      asked += now.bubble?.topic === 'hungry' && now.bubble.since === now.clock ? 1 : 0;
    }
    return asked;
  };
  assert.equal(meowsIn('normal', { away: 1 }), 0, 'somebody is typing');
  assert.equal(meowsIn('normal', { away: 5000, hour: 2 }), 0, 'nobody is there');
  assert.ok(meowsIn('normal', { away: 10 }) >= 3, 'she still asks');
});

test('petted again while she sleeps, she purrs again', () => {
  const stroke = (_, n) => desk({ cursor: { x: 700 + 35 * Math.sin(n / 1.5), y: 800 }, away: 0 });
  const nap = live(doing(placed({ motion: 'sleep' }), stay('sleep', 600)), 1);
  const petted = live(nap, 4, { world: stroke });
  assert.equal(petted.cat.motion, 'purrSleep');
  const calm = live(petted, 10);
  assert.equal(calm.cat.motion, 'sleep');
  assert.equal(live(calm, 4, { world: stroke }).cat.motion, 'purrSleep');
});

test('petted in her box she purrs in the box and stays behind its front', () => {
  const box = addProp(placed({ motion: 'box' }), 'box', 700, FLOOR_Y, { on: 'floor' });
  const inside = doing(box, { do: 'inBox', id: box.props[0].id, secs: 60 });
  const petted = live(inside, 3, { world: (_, n) => desk({ cursor: { x: 700 + 35 * Math.sin(n / 1.5), y: 790 }, away: 0 }) });
  assert.equal(petted.cat.motion, 'purrBox');
  const sprites = createScene().sprites(petted);
  const z = (end) => sprites.find(({ id }) => id.endsWith(end)).z;
  assert.ok(z(':front') > z('cat'));
  assert.equal(live(petted, 3).cat.motion, 'box');
});

test('a hop lands where she was, even when another window covers the middle of hers', () => {
  const world = desk({ windows: [window({ id: 'front', x: 600, y: 300, w: 120, h: 400 }), window({ x: 300, w: 900 })] });
  const up = { ...placed({ x: 1000, y: 420, on: 'w', left: 300 }), stepT: 0.2 };
  const [leapt] = MOVES.leap(up, { do: 'leap', x: 1000, to: 'w', rise: 34 }, { world, dt: DT, dice: createDice(1), surfaces: surfacesOf(world, 1.5) });
  assert.ok(Math.abs(leapt.cat.vx) < 5, `she flies sideways at ${leapt.cat.vx}`);
});

test('catnip on the floor below a window brings her down only once', () => {
  const up = placed({ x: 900, y: 420, on: 'w', left: 300 });
  const world = desk({ windows: [window()] }), tools = { world, dice: createDice(1), surfaces: surfacesOf(world, 1.5) };
  const down = catnipPlan(addProp(up, 'catnip', 400, FLOOR_Y, { on: 'floor' }), { id: 'catnip-0', x: 400, on: 'floor' }, tools).filter((item) => item.do === 'leap');
  assert.equal(down.length, 1);
});
