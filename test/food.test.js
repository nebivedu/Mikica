import test from 'node:test';
import assert from 'node:assert/strict';
import { choose, desk, live, placed } from './help.mjs';

const NEEDS = { food: 0.5, energy: 0.8, fun: 0.5, love: 0.5 };
const hungry = () => ({ ...placed({}, 5), needs: NEEDS });
const foods = (state, kind) => state.props.filter((prop) => prop.kind === kind);

for (const kind of ['fish', 'kibble', 'water']) {
  test(`pressing ${kind} again while she eats makes the portion full again`, () => {
    const half = live(hungry(), 40, { events: choose(`feed.${kind}`), until: (s) => foods(s, kind)[0]?.left < 0.6 });
    const again = live(half, 0.1, { events: choose(`feed.${kind}`) });
    assert.equal(foods(again, kind).length, 1, 'it is the same dish');
    assert.ok(foods(again, kind)[0].left > 0.8, `only ${foods(again, kind)[0].left} is there`);
    assert.equal(again.doing, 'eat', 'she goes on eating');
    live(again, 60, { until: (s) => foods(s, kind)[0]?.left === 0 });
  });
}

test('an untouched portion gets company, up to three, and she eats them all', () => {
  let now = hungry();
  for (let n = 0; n < 5; n++) now = live(now, 0.2, { events: choose('feed.shrimp') });
  assert.equal(foods(now, 'shrimp').length, 3);
  const places = foods(now, 'shrimp').map(({ x }) => Math.round(x));
  assert.equal(new Set(places).size, 3, 'next to each other');
  live(now, 120, { until: (s) => !foods(s, 'shrimp').some((p) => p.left > 0) });
});

test('full she still takes a treat, but after three she has had enough and the panel says so', () => {
  let now = { ...hungry(), needs: { ...NEEDS, food: 1 } };
  for (let n = 0; n < 3; n++) {
    now = live(now, 60, { events: choose('feed.fish'), until: (s) => foods(s, 'fish')[0]?.left === 0 });
    now = live(now, 8);
  }
  const refused = live(now, 40, { events: choose('feed.fish'), until: (s) => foods(s, 'fish')[0]?.refused });
  assert.equal(foods(refused, 'fish')[0].left, 1);
  assert.ok(refused.stuffedUntil > refused.clock);
  live(refused, 40, { events: choose('feed.fish'), until: (s) => foods(s, 'fish')[0]?.refused > refused.clock + 100 });
});

const at = (x, y, more = {}) => desk({ cursor: { x, y }, away: 0, ...more });
const pull = (id, x, y) => [{ type: 'take', id, x, y }];

for (const kind of ['churu', 'feather']) {
  test(`${kind} dragged out of the panel stays where the mouse is released`, () => {
    const id = kind === 'churu' ? 'feed.churu' : 'play.feather';
    const held = live(hungry(), 0.6, { world: at(500, 700, { pressed: true }), events: pull(id, 500, 700) });
    assert.ok(Math.abs(held.props[0].x - 500) < 40, 'it is in the hand');
    const let_go = live(held, 0.05, { world: at(500, 700), events: [{ type: 'up' }] });
    const later = live(let_go, 4, { world: at(1200, 300), until: (s) => foods(s, kind)[0]?.on === 'floor' });
    const [thing] = foods(later, kind);
    assert.ok(thing && Math.abs(thing.x - 1200) > 300, 'it no longer follows the cursor');
    assert.equal(thing.on, 'floor');
  });
}

test('she eats a churu that lies on the floor', () => {
  const held = live(hungry(), 0.4, { world: at(500, 760, { pressed: true }), events: pull('feed.churu', 500, 760) });
  const done = live(live(held, 0.05, { world: at(500, 760), events: [{ type: 'up' }] }), 50, { world: at(1200, 300), until: (s) => !foods(s, 'churu').length });
  assert.ok(done.needs.food > held.needs.food + 0.05);
});

test('even when nobody says that the mouse was released, nothing stays stuck to the cursor', () => {
  const held = live(hungry(), 0.4, { world: at(500, 700, { pressed: true }), events: pull('feed.churu', 500, 700) });
  assert.ok(!live(held, 1, { world: at(900, 400) }).props.some((prop) => prop.held));
});

test('chosen with a click it follows the cursor until the next click', () => {
  const start = live(hungry(), 1, { world: at(500, 400), events: choose('feed.churu') });
  assert.ok(start.props[0].held);
  const moved = live(start, 0.3, { world: at(620, 420) });
  assert.equal(moved.props[0].x, 620);
  const clicked = live(moved, 0.1, { world: at(620, 420, { pressed: true }) });
  assert.ok(!clicked.props[0].held);
  const laser = live(hungry(), 0.5, { world: at(500, 400), events: choose('play.laser') });
  assert.equal(live(laser, 0.1, { world: at(500, 400, { pressed: true }) }).props.length, 0, 'the light goes out');
});

test('the first gentle stroke is petting already', () => {
  const start = placed();
  const petted = live(start, 0.7, { world: (s, n) => at(690 + n * 2, 800) });
  assert.equal(petted.doing, 'pet');
  assert.ok(petted.cat.motion.startsWith('purr'));
  assert.ok(live(petted, 1.5, { world: (s, n) => at(700 + 20 * Math.sin(n / 5), 800) }).bits.some((bit) => bit.kind === 'heart'), 'hearts come up');
});

test('a cursor that only rests on her or flies past is not petting', () => {
  assert.notEqual(live(placed(), 3, { world: at(700, 800) }).doing, 'pet');
  assert.notEqual(live(placed(), 0.3, { world: (s, n) => at(300 + n * 260, 800) }).doing, 'pet');
});

test('with something in the hand, passing over her is play and not petting', () => {
  for (const kind of ['play.laser', 'play.feather', 'feed.churu']) {
    const start = live(placed(), 0.1, { world: at(640, 800), events: choose(kind) });
    live(start, 4, { world: (s, n) => at(700 + 40 * Math.sin(n / 6), 806), each: (s) => assert.notEqual(s.doing, 'pet', kind) });
  }
});
