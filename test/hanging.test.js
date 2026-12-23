import test from 'node:test';
import assert from 'node:assert/strict';
import { addProp, begin, createState, propOf, withCat, writeSaved } from '../src/state.js';
import { routeTo } from '../src/route.js';
import { surfacesOf } from '../src/world.js';
import { surfacesWith } from '../src/things.js';
import { climbsOf } from '../src/climbs.js';
import { createDice } from '../src/rng.js';
import { box, choose, desk, drag, FLOOR_Y, live, placed, put } from './help.mjs';

const SIZE = 1.5, SHELF = 56 * SIZE;
const near = (a, b, by = 1.01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const climbs = (state, windows = []) => { const world = desk({ windows }), surfaces = surfacesWith(surfacesOf(world, SIZE), state.props, world, SIZE); return climbsOf(state.props, surfaces, world, SIZE); };
const toolsFor = (state, world) => { const surfaces = surfacesWith(surfacesOf(world, SIZE), state.props, world, SIZE); return { world, dice: createDice(1), dt: 1 / 30, surfaces, climbs: climbsOf(state.props, surfaces, world, SIZE) }; };
const restarted = (state, world) => live(createState({ seed: 1, world, saved: writeSaved(state, 10), now: 20 }), 0.3, { world });

test('she never jumps to another place on a scratcher when a window comes over the top or goes away', () => {
  const tall = box({ y: 330, h: 440 }), lid = box({ id: 'lid', x: 200, y: 250, w: 300, h: 160 });
  for (const [first, then] of [[[tall], [lid, tall]], [[lid, tall], [tall]]]) {
    const now = put(placed(), 'scratcher', 285, 700, [tall]), mat = now.props[0], world = desk({ windows: first });
    for (const height of [760, 700, 640, 560, 450]) {
      const climbing = { ...live(begin(now, 'climb', [{ do: 'go', x: mat.x - 50 }, { do: 'scale', id: mat.id, side: -1 }, { do: 'pullUp', hang: 0.5 }]), 0.1, { world }) };
      let before = null;
      let changed = false;
      live(climbing, 14, { world: (s) => { changed ||= s.cat.wall !== null && s.cat.y < height; return desk({ windows: changed ? then : first }); }, each: (s) => {
        if (before) assert.ok(Math.hypot(s.cat.x - before.x, s.cat.y - before.y) < 75, `from ${before.x}, ${before.y} to ${s.cat.x}, ${s.cat.y}`);
        before = { x: s.cat.x, y: s.cat.y };
      } });
    }
  }
});

test('a scratcher that leads nowhere does not end the course', () => {
  let now = put(placed({ x: 100 }), 'scratcher', 300, 680);
  now = put(put(now, 'shelf', 700, 700), 'shelf', 1100, 690);
  const visited = new Set();
  live(live(now, 0.1, { events: choose('ask.course') }), 60, { each: (s) => visited.add(s.cat.on), until: (s) => s.doing !== 'course' });
  for (const { id } of now.props.slice(1)) assert.ok(visited.has(id), `${id} is not among ${[...visited]}`);
});

test('scratcher first and then a shelf: she gets onto the shelf', () => {
  const now = ['climb.scratcher', 'climb.shelf'].reduce((s, id) => live(s, 0.2, { events: choose(id) }), placed());
  assert.equal(now.props[1].tie?.how, 'over');
  assert.equal(climbs(now)[0].to, now.props[1].id);
  live(now, 90, { until: (s) => s.cat.on === now.props[1].id });
});

test('with a shelf on top of it, a scratcher beside a window leads onto the shelf', () => {
  const windows = [box({ y: 300, h: 500 })], mat = put(placed(), 'scratcher', 285, 740, windows);
  const now = put(mat, 'shelf', mat.props[0].x - 25 * SIZE, 300 - 4 * SIZE, windows);
  assert.equal(now.props[1].tie.how, 'over');
  near(now.props[1].y, 300);
  assert.equal(climbs(now, windows)[0].to, now.props[1].id);
  live(now, 120, { world: desk({ windows }), until: (s) => s.cat.on === now.props[1].id });
});

test('a scratcher close to the side of the screen still leads onto its window', () => {
  for (const gap of [20, 30, 50, 70, 90]) {
    for (const [x, hand] of [[gap, gap - 9], [1440 - gap - 600, 1440 - gap + 9]]) {
      const windows = [box({ x, w: 600, y: 420, h: 380 })], now = put(placed({ x: 720 }), 'scratcher', hand, 700, windows), [climb] = climbs(now, windows);
      assert.equal(climb.to, 'w', `gap ${gap} at ${x}`);
      const world = desk({ windows }), up = live(begin(now, 'climb', routeTo(now, toolsFor(now, world), 'w', x + 300)), 30, { world, until: (s) => s.cat.on === 'w' });
      assert.equal(up.cat.y, 420);
    }
  }
});

test('pieces behind another window hang on the right window after a restart', () => {
  const back = box({ id: 'back', x: 500, y: 300, w: 500, h: 420 }), front = box({ id: 'front', x: 250, y: 250, w: 400, h: 500 });
  let now = put(placed(), 'shelf', 460, 500, [back]);
  now = put(now, 'scratcher', 1009, 600, [back]);
  const cover = [front, box({ id: 'side', x: 900, y: 280, w: 300, h: 300 }), back], hidden = live(now, 0.2, { world: desk({ windows: cover }) });
  assert.ok(hidden.props.every((prop) => prop.hidden));
  const again = restarted(hidden, desk({ windows: cover }));
  assert.deepEqual(again.props.map(({ tie, hidden: covered }) => [tie?.to, tie?.how, covered]), [['back', 'side', true], ['back', 'side', true]]);
});

test('a row that was built from the middle still hangs together after a restart', () => {
  const windows = [box({ x: 700, w: 500 })], world = desk({ windows });
  let now = put(placed(), 'shelf', 700 - SHELF * 1.5, 600, []);
  now = put(put(now, 'shelf', 700 - SHELF * 2.5, 600, []), 'shelf', 700 - SHELF / 2, 600, []);
  const last = now.props.at(-1);
  now = live({ ...now, props: now.props.map((prop) => (prop.id === last.id ? { ...prop, tie: { to: 'w', how: 'side', side: -1, down: last.y - 500, flush: false } } : prop.id === now.props[0].id ? { ...prop, tie: { to: last.id, how: 'end', side: -1 } } : prop)) }, 0.2, { world });
  const moved = live(restarted(now, world), 0.3, { world: desk({ windows: [box({ x: 800, w: 500 })] }) });
  moved.props.forEach((prop, n) => near(prop.x, now.props[n].x + 100, 2));
});

test('a damaged save never ties anything to nothing or in a circle', () => {
  const tie = (to, more = {}) => ({ how: 'end', side: 1, to, ...more });
  const things = [{ kind: 'shelf', x: 300, y: 500, tie: tie(1) }, { kind: 'shelf', x: 400, y: 500, tie: tie(0) }, { kind: 'shelf', x: 500, y: 500, tie: tie(99) }, { kind: 'bogus', x: 1, y: 1 },
    { kind: 'shelf', x: 600, y: 500, tie: { how: 'side', side: 'left', down: null } }, { kind: 'post', x: 700, y: 800, tie: tie(0) }, { kind: 'shelf', x: 800, y: 500, tie: tie(5) }];
  const now = live(createState({ seed: 1, world: desk(), saved: JSON.stringify({ at: 0, things }), now: 1 }), 2);
  assert.equal(now.props.length, 6);
  assert.ok(now.props.every(({ x, y }) => Number.isFinite(x + y) && x >= 0 && x <= 1440 && y <= FLOOR_Y));
});

test('the whole row comes back onto the screen when its window closes at the side', () => {
  const small = [box({ x: 700, w: 300 })];
  let now = put(put(put(placed(), 'shelf', 1050, 640, small), 'shelf', 1130, 640, small), 'hammock', 1230, 650, small);
  assert.deepEqual(now.props.map(({ tie }) => tie?.how), ['side', 'end', 'end']);
  now = live(now, 0.5, { world: desk({ windows: [box({ x: 0, w: 1440 })] }) });
  now = live(now, 0.5);
  for (const { kind, x } of now.props) assert.ok(x > 30 && x < 1410, `${kind} is at ${x}`);
  near(now.props[1].x - now.props[0].x, SHELF);
  near(live(now, 0.3, { world: desk({ windows: small }) }).props[0].x, 1000 + SHELF / 2);
});

test('one shelf too many does not cut the row loose', () => {
  const windows = [box({ x: 1150, w: 280 })], world = desk({ windows });
  let now = live(placed(), 0.2, { world, events: choose('climb.shelf') });
  for (let n = 0; n < 14; n++) now = live(now, 0.1, { world, events: choose('climb.shelf') });
  assert.ok(now.props.length <= 12);
  const before = now.props.map(({ id, x }) => [id, x]), after = live(now, 0.3, { world: desk({ windows: [box({ x: 1130, w: 280 })] }) });
  const hung = after.props.filter((prop) => prop.tie);
  assert.ok(hung.length >= 11, `only ${hung.length} still hang`);
  for (const [id, x] of before.filter(([id]) => hung.some((prop) => prop.id === id))) near(propOf(after, id).x, x - 20, 1.5);
});

test('a row clicks in from as far away as a single piece', () => {
  const windows = [box({ x: 300, w: 400 })];
  for (const short of [10, 18, 25]) {
    const now = put(put(placed(), 'shelf', 850, 250, windows), 'shelf', 850 + SHELF, 250, windows), [a, b] = now.props;
    assert.equal(b.tie.to, a.id);
    const after = drag(now, a.id, 700 + SHELF / 2 - short, 640, windows);
    assert.equal(propOf(after, a.id).tie?.how, 'side', `${short} px away`);
    near(propOf(after, b.id).x, 700 + SHELF * 1.5);
  }
});

test('two scratchers without a window stand side by side', () => {
  const now = [1, 2, 3].reduce((s) => live({ ...s, plan: [{ do: 'stay', motion: 'sit', secs: 60 }] }, 0.1, { events: choose('climb.scratcher') }), placed());
  const places = now.props.map(({ x, y }) => `${Math.round(x)},${Math.round(y)}`);
  assert.equal(new Set(places).size, 3, places.join(' '));
});
