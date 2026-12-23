import test from 'node:test';
import assert from 'node:assert/strict';
import { addProp, createState, propOf, writeSaved } from '../src/state.js';
import { CATALOG, COURSE, TOPS } from '../src/catalog.js';
import { choose, desk, FLOOR_Y, live, placed } from './help.mjs';

const NEW = ['post', 'tower', 'house', 'steps', 'shelf', 'bridge', 'tunnel', 'hoop'];
const at = (x, y, more = {}) => desk({ cursor: { x, y }, away: 0, ...more });
const put = (state, kind, x, y) => {
  const held = live(state, 0.3, { world: at(x, y, { pressed: true }), events: [{ type: 'take', id: `${CATALOG.climb.includes(kind) ? 'climb' : 'place'}.${kind}`, x, y }] });
  return live(held, 1.2, { world: at(x, y), events: [{ type: 'up' }] });
};
const run = (state, seconds, options) => live(state, seconds, { events: choose('ask.course'), ...options });

test('all pieces are in her place', () => {
  for (const kind of NEW) assert.ok((CATALOG.place.includes(kind) || CATALOG.climb.includes(kind)) && Object.hasOwn(TOPS, kind), kind);
});

test('shelves and bridges stay in the air where they are put, everything else falls down', () => {
  for (const kind of ['shelf', 'bridge']) {
    const [thing] = put(placed(), kind, 400, 500).props;
    assert.equal(thing.on, 'air', kind);
    assert.ok(Math.abs(thing.y - 500) < 30, `${kind} is at ${thing.y}`);
  }
  for (const kind of ['tower', 'house', 'steps', 'tunnel', 'hoop', 'post']) assert.equal(put(placed(), kind, 400, 500).props[0].y, FLOOR_Y, kind);
});

test('a shelf is still in its place after a restart', () => {
  const before = put(placed(), 'shelf', 400, 500), saved = writeSaved(before, 1000);
  const [after] = live(createState({ seed: 1, world: desk(), saved, now: 1010 }), 1).props;
  assert.deepEqual([after.kind, after.on, Math.round(after.y)], ['shelf', 'air', Math.round(before.props[0].y)]);
});

test('she climbs a tower level by level instead of in one jump', () => {
  const start = put(placed({ x: 900 }), 'tower', 500, 700), levels = new Set();
  live(run(start, 0.1), 40, { each: (s) => { if (s.cat.on?.startsWith('tower')) levels.add(s.cat.on); }, until: () => levels.size >= 3 });
});

test('a high shelf is reached over the shelves below it', () => {
  let now = placed({ x: 900 });
  for (const [x, y] of [[800, 730], [650, 640], [500, 550], [350, 460]]) now = put(now, 'shelf', x, y);
  const visited = [];
  live(run(now, 0.1), 90, { each: (s) => { if (s.cat.on?.startsWith('shelf') && visited.at(-1) !== s.cat.on) visited.push(s.cat.on); }, until: () => new Set(visited).size === 4 });
});

test('she runs through the tunnel, covered by its front, and jumps through the hoop', () => {
  const start = put(put(placed({ x: 200 }), 'tunnel', 500, 800), 'hoop', 900, 800);
  const seen = new Set(); let high = 0;
  live(run(start, 0.1), 60, {
    each: (s) => {
      if (!s.cat.inside) return;
      const { kind, x } = propOf(s, s.cat.inside);
      if (Math.abs(s.cat.x - x) < 15) { seen.add(kind); if (kind === 'hoop') high = Math.max(high, FLOOR_Y - s.cat.y); }
    },
    until: () => seen.size === 2,
  });
  assert.ok(high > 20, `she was only ${high} points up in the hoop`);
});

test('she looks out of her house', () => {
  const start = put(placed({ x: 900 }), 'house', 500, 800);
  live(start, 900, { until: (s) => s.cat.inside && s.doing === 'enjoy' && Math.abs(s.cat.x - s.props[0].x) < 40 && s.stepT > 2 });
});

test('asked to run without anything standing there, she gets a first course', () => {
  const now = run(placed(), 3);
  assert.ok(now.props.filter(({ kind }) => COURSE.includes(kind)).length >= 5);
  live(now, 120, { until: (s) => s.doing !== 'course' });
});

test('nothing gets lost when a piece is taken away while she runs', () => {
  let now = put(put(put(placed(), 'steps', 400, 800), 'shelf', 560, 650), 'bridge', 800, 600);
  now = run(now, 4);
  for (const { id } of now.props) now = live({ ...now, props: now.props.filter((prop) => prop.id !== id) }, 3);
  assert.equal(live(now, 6).cat.y, FLOOR_Y);
});

test('sharp corner cases: pieces at the very edge of the screen', () => {
  for (const [x, y] of [[0, 0], [1440, 900], [5, 830]]) {
    for (const kind of NEW) {
      const [thing] = put(placed(), kind, x, y).props;
      assert.ok(thing.x >= 0 && thing.x <= 1440 && thing.y <= FLOOR_Y && thing.y > 25, `${kind} ${x},${y}: ${thing.x},${thing.y}`);
    }
  }
  const many = Array.from({ length: 30 }).reduce((now) => live(now, 0.04, { events: choose('climb.shelf') }), placed());
  assert.ok(many.props.length <= 12);
  assert.ok(addProp);
});

test('she tries out what is new at once, and the newest of several', () => {
  for (const kind of ['post', 'tree', 'tower', 'house', 'steps', 'tunnel', 'hoop', 'cushion', 'plant']) {
    const now = live(placed(), 12, { events: choose(`${kind === 'plant' ? 'decor' : 'place'}.${kind}`), until: (s) => s.doing === 'new' });
    assert.ok(now.props.every(({ fresh }) => !fresh) || live(now, 0.2).props.every(({ fresh }) => !fresh), `${kind} is only new once`);
  }
  let now = live(placed(), 0.2, { events: choose('place.post') });
  now = live(now, 0.2, { events: choose('place.hoop') });
  now = live(now, 12, { until: (s) => s.doing === 'new' });
  assert.equal(live(now, 40, { until: (s) => s.doing !== 'new' }).props.length, 2);
});

test('things that were there from the start are not new', () => {
  const saved = JSON.stringify({ at: 0, things: [{ kind: 'post', x: 500, y: 800 }] });
  let now = createState({ seed: 4, world: desk(), saved, now: 0 });
  now = live(now, 4, { each: (s) => assert.notEqual(s.doing, 'new') });
});
