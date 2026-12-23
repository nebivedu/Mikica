import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, createState, propOf, withCat, writeSaved } from '../src/state.js';
import { routeTo } from '../src/route.js';
import { surfacesOf } from '../src/world.js';
import { surfacesWith } from '../src/things.js';
import { climbsOf } from '../src/climbs.js';
import { createDice } from '../src/rng.js';
import { create } from '../src/index.js';
import { box, choose, desk, FLOOR_Y, live, placed } from './help.mjs';

const SIZE = 1.5, SHELF = 56 * SIZE;
const at = (x, y, windows = [], more = {}) => desk({ cursor: { x, y }, away: 0, windows, ...more });
/** Dragged out of the panel, held for a moment and let go; x and y are where the hand is, in the middle of the piece. */
const put = (state, kind, x, y, windows = []) => live(live(state, 0.2, { world: at(x, y, windows, { pressed: true }), events: [{ type: 'take', id: `climb.${kind}`, x, y }] }), 0.3, { world: at(x, y, windows), events: [{ type: 'up' }] });
const drag = (state, id, x, y, windows = []) => {
  const { x: px, y: py } = propOf(state, id), down = live(state, 0.05, { world: at(px, py - 4, windows, { pressed: true }), events: [{ type: 'down', x: px, y: py - 4, target: id }] });
  return live(live(down, 0.2, { world: at(x, y - 4, windows, { pressed: true }) }), 0.1, { world: at(x, y - 4, windows), events: [{ type: 'up' }] });
};
const toolsFor = (state, world, seed = 1) => {
  const surfaces = surfacesWith(surfacesOf(world, SIZE), state.props, world, SIZE);
  return { world, dice: createDice(seed), dt: 1 / 30, surfaces, climbs: climbsOf(state.props, surfaces, world, SIZE) };
};
const send = (state, world, id, x) => begin(state, 'climb', routeTo(state, toolsFor(state, world), id, x));
const last = (state) => state.props.at(-1);
const near = (a, b, by = 1.01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);

test('a shelf clicks onto the side of a window and goes with it, also when the window gets wider', () => {
  const now = put(placed(), 'shelf', 1000 + 50, 640, [box()]), shelf = last(now);
  near(shelf.x, 1000 + SHELF / 2);
  assert.equal(shelf.tie.to, 'w');
  const after = live(now, 0.2, { world: desk({ windows: [box({ x: 280, y: 450, w: 760 })] }) });
  near(last(after).x, 1040 + SHELF / 2);
  near(last(after).y, shelf.y - 50);
});

test('near the top of a window it lines up with the edge, so she can walk from one to the other', () => {
  const windows = [box()], now = put(placed(), 'shelf', 260, 515, windows), shelf = last(now);
  near(shelf.y - 12 * SIZE, 500);
  near(shelf.x, 300 - SHELF / 2);
  const start = withCat(now, { on: 'w', x: 500, y: 500, left: 300 }), world = desk({ windows });
  const there = live(send(start, world, shelf.id, shelf.x), 12, { world, until: (s) => s.cat.on === shelf.id, each: (s) => assert.ok(['stand', 'sit', 'walk', 'trot'].includes(s.cat.motion), `no ${s.cat.motion} needed`) });
  near(there.cat.y, 500);
});

test('a piece jumps to its joint while it is still in the hand', () => {
  const held = live(placed(), 0.2, { world: at(1050, 640, [box()], { pressed: true }), events: [{ type: 'take', id: 'climb.shelf', x: 1050, y: 640 }] });
  near(last(held).x, 1000 + SHELF / 2);
  assert.ok(held.grip);
});

test('shelves and bridges click onto each other at the same height, and she walks along the whole row without a jump', () => {
  let now = put(placed(), 'shelf', 300, 700);
  now = put(now, 'shelf', 300 + SHELF + 14, 709);
  now = put(now, 'bridge', 300 + SHELF * 1.5 + 63 * SIZE - 12, 690);
  const [a, b, c] = now.props, level = (p, dots) => p.y - dots * SIZE;
  near(b.x - a.x, SHELF);
  near(level(a, 12), level(b, 12));
  near(level(c, 8), level(b, 12));
  near(c.x - b.x, (28 + 63) * SIZE);
  const world = desk(), start = withCat(now, { on: a.id, x: a.x, y: level(a, 12), left: a.x }), seen = new Set(), on = new Set();
  live(send(start, world, c.id, c.x), 20, { world, until: (s) => s.cat.on === c.id && !s.plan.some((step) => step.do === 'cross'), each: (s) => { seen.add(s.cat.motion); on.add(s.cat.on); } });
  assert.ok(!seen.has('leap') && !seen.has('gather'), [...seen].join());
  assert.deepEqual([...on], [a.id, b.id, c.id]);
});

test('the whole row follows the first piece, and a piece pulled out leaves it', () => {
  let now = put(put(placed(), 'shelf', 300, 700), 'shelf', 300 + SHELF + 10, 702);
  const [a, b] = now.props;
  now = drag(now, a.id, 600, 500);
  near(propOf(now, b.id).x - propOf(now, a.id).x, SHELF);
  now = drag(now, b.id, 1200, 300);
  assert.equal(propOf(now, b.id).tie, null);
  near(propOf(now, a.id).x, 600, 4);
});

test('pieces can never hang on each other in a circle', () => {
  let now = put(put(put(placed(), 'shelf', 300, 700), 'shelf', 300 + SHELF, 700), 'shelf', 300 + 2 * SHELF, 700);
  const [a, , c] = now.props;
  now = drag(now, a.id, c.x + SHELF, c.y);
  assert.equal(propOf(now, a.id).tie, null);
  assert.ok(now.props.every((prop) => Number.isFinite(prop.x + prop.y)));
});

test('a scratcher on the side of a window brings her up where she cannot jump', () => {
  const windows = [box({ y: 330, h: 440 })], world = desk({ windows }), now = put(placed(), 'scratcher', 285, 700, windows), mat = last(now);
  near(mat.x, 300 - 6 * SIZE);
  const seen = new Set();
  const up = live(send(now, world, 'w', 500), 30, { world, until: (s) => s.cat.on === 'w' && s.cat.motion !== 'pullUp' && s.cat.motion !== 'hang', each: (s) => seen.add(s.cat.motion) });
  assert.ok(seen.has('climb') && seen.has('pullUp'), [...seen].join());
  assert.equal(up.cat.y, 330);
});

test('a scratcher hangs under the end of a shelf and leads onto it', () => {
  let now = put(placed(), 'shelf', 600, 420);
  now = put(now, 'scratcher', 600 + 24 * SIZE, 420 + 50 * SIZE);
  now = put(now, 'scratcher', 600 + 24 * SIZE, 420 + 135 * SIZE);
  const [shelf, upper, lower] = now.props, world = desk();
  near(upper.x, shelf.x + 22 * SIZE);
  near(upper.y - 84 * SIZE, shelf.y);
  near(lower.y - 84 * SIZE, upper.y);
  const seen = new Set();
  live(send(now, world, shelf.id, shelf.x), 40, { world, until: (s) => s.cat.on === shelf.id && s.cat.motion !== 'pullUp', each: (s) => seen.add(s.cat.motion) });
  assert.ok(seen.has('climb'));
});

test('she sharpens her claws on a new scratcher at once', () => {
  const windows = [box({ y: 400, h: 420 })], world = desk({ windows });
  const now = live(placed(), 0.2, { world, events: choose('climb.scratcher') });
  assert.equal(last(now).tie.to, 'w');
  live(now, 30, { world, until: (s) => s.doing === 'new' && s.cat.motion === 'claw' });
  live(now, 60, { world, until: (s) => s.cat.on === 'w' });
});

test('without any window a scratcher still works', () => {
  const now = live(placed(), 0.2, { events: choose('climb.scratcher') });
  live(now, 30, { until: (s) => s.cat.motion === 'claw' });
  live(now, 40, { each: (s) => assert.ok(s.cat.y <= FLOOR_Y + 1 && s.cat.x >= 0 && s.cat.x <= 1440) });
});

test('put flat on a window it goes with the window, and a window in front hides it', () => {
  const windows = [box()], now = put(placed(), 'shelf', 650, 650, windows), shelf = last(now);
  assert.equal(shelf.tie.how, 'face');
  const after = live(now, 0.2, { world: desk({ windows: [box({ x: 340, y: 470 })] }) });
  near(last(after).x, shelf.x + 40);
  near(last(after).y, shelf.y - 30);
  const covered = live(now, 0.2, { world: desk({ windows: [box({ id: 'front', x: 600, y: 600, w: 200, h: 200 }), box()] }) });
  assert.equal(last(covered).hidden, true);
  assert.equal(last(live(covered, 0.2, { world: desk({ windows }) })).hidden, false);
});

test('when the window closes the pieces stay in the air with her on them, and find their window again', () => {
  const windows = [box()], now = put(placed(), 'shelf', 260, 640, windows), shelf = last(now);
  const on = withCat(now, { on: shelf.id, x: shelf.x, y: shelf.y - 12 * SIZE, left: shelf.x });
  const gone = live(begin(on, 'watch', [{ do: 'stay', motion: 'sit', secs: 60 }]), 1);
  near(last(gone).x, shelf.x);
  assert.equal(gone.cat.on, shelf.id);
  near(last(live(gone, 0.2, { world: desk({ windows: [box({ x: 400 })] }) })).x, shelf.x + 100);
});

test('after a restart everything still hangs together', () => {
  const windows = [box()], world = desk({ windows });
  const now = put(put(put(placed(), 'shelf', 260, 640, windows), 'shelf', 260 - SHELF, 640, windows), 'scratcher', 230 - SHELF * 1.5 + 10, 640 + 60 * SIZE, windows);
  const again = live(createState({ seed: 1, world, saved: writeSaved(now, 10), now: 20 }), 1, { world });
  assert.deepEqual(again.props.map(({ kind, tie }) => [kind, tie?.how]), now.props.map(({ kind, tie }) => [kind, tie?.how]));
  const moved = live(again, 0.2, { world: desk({ windows: [box({ x: 360 })] }) });
  moved.props.forEach((prop, n) => near(prop.x, now.props[n].x + 60, 2));
});

test('pressed again and again, shelves build a connected row by themselves', () => {
  const windows = [box({ x: 500, w: 500 })], world = desk({ windows });
  const now = [1, 2, 3].reduce((s) => live(s, 0.3, { world, events: choose('climb.shelf') }), placed({ x: 300 }));
  assert.deepEqual(now.props.map(({ tie }) => tie?.how), ['side', 'end', 'end']);
  assert.equal(new Set(now.props.map(({ x }) => Math.round(x))).size, 3);
});

test('joints hold when she and her things change size', () => {
  const windows = [box()], world = desk({ windows });
  const now = put(put(placed(), 'shelf', 260, 640, windows), 'shelf', 260 - SHELF, 640, windows);
  const [a, b] = live(now, 0.3, { world, events: choose('size.large') }).props;
  near(a.x, 300 - 56);
  near(a.x - b.x, 112);
});

test('she sleeps in the hammock, behind its front', () => {
  const windows = [box({ y: 600 })], world = desk({ windows });
  const now = put(placed(), 'hammock', 250, 690, windows), hammock = last(now);
  const asleep = live({ ...live(now, 0.1, { world, events: choose('ask.sleep') }) }, 60, { world, until: (s) => s.cat.motion === 'sleep' });
  assert.ok(asleep.cat.on.startsWith(hammock.id));
});

test('she never gets lost when pieces, windows and her size change all the time', () => {
  let now = placed();
  const dice = createDice(9), kinds = ['shelf', 'scratcher', 'bridge', 'hammock'];
  for (let n = 0; n < 60; n++) {
    const windows = Array.from({ length: Math.floor(dice.between(0, 3)) }, (_, id) => box({ id: `w${id}`, x: dice.between(-100, 1100), y: dice.between(100, 700), w: dice.between(150, 700), h: dice.between(100, 400) }));
    if (n % 3 === 0) now = put(now, dice.pick(kinds), dice.between(0, 1440), dice.between(30, 830), windows);
    if (n % 7 === 3) now = { ...now, props: now.props.filter((_, k) => k !== 1) };
    if (n % 11 === 5) now = live(now, 0.1, { events: choose(dice.pick(['size.small', 'size.medium', 'size.large', 'ask.course'])) });
    now = live(now, 3, { world: desk({ windows }), each: (s) => assert.ok(Number.isFinite(s.cat.x + s.cat.y) && s.cat.y <= FLOOR_Y + 1, `${n}: ${s.cat.x}, ${s.cat.y}`) });
  }
  assert.equal(live(begin({ ...now, props: [] }, 'watch', []), 8).cat.y, FLOOR_Y);
});

test('scratching is heard, on a post as well as on a window', () => {
  for (const [id, windows] of [['place.post', []], ['climb.scratcher', [box({ y: 400, h: 420 })]]]) {
    const world = desk({ windows }), heard = [];
    live(live(placed(), 0.1, { world, events: choose(id) }), 30, { world, each: (s) => { if (s.cat.motion === 'claw') heard.push(...s.sounds.map(({ name }) => name)); } });
    assert.ok(heard.filter((name) => name === 'claw').length >= 3, `${id}: only ${heard}`);
  }
});

test('the host is told to keep an eye on the windows as soon as a piece hangs on one', () => {
  const windows = [box()], world = desk({ windows }), cat = create({ world, seed: 4 });
  const rest = () => { let last; for (let n = 0; n < 120; n++) last = cat.tick(world, 1 / 30); return last.resting; };
  assert.equal(rest(), true);
  cat.take('climb.shelf', 260, 640);
  cat.tick(desk({ windows, cursor: { x: 260, y: 640 }, pressed: true }), 1 / 30);
  cat.release();
  assert.equal(cat.tick(world, 1 / 30).resting, false);
});
