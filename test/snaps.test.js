import test from 'node:test';
import assert from 'node:assert/strict';
import { addProp, begin, createState, propOf, withCat, writeSaved } from '../src/state.js';
import { stay } from '../src/plans.js';
import { createScene } from '../src/scene.js';
import { box, choose, desk, drag, FLOOR_Y, handAt, live, placed, put } from './help.mjs';

const SIZE = 1.5;
const topOf = (prop, size = SIZE) => prop.y - (prop.high ?? 84) * size;
const near = (a, b, by = 1.01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
const A = box({ id: 'a', y: 200, h: 500 }), B = box({ id: 'b', y: 420, w: 500, h: 300 });

test('a scratcher waits for its own window and does not move to another one with the same side', () => {
  for (const [mine, other] of [[A, B], [box({ id: 'a', x: 0, y: 130, w: 1440, h: 690 }), box({ id: 'b', x: 0, y: 500, w: 700, h: 320 })]]) {
    const now = put(placed(), 'scratcher', mine.x + 15, 460, [mine, other]);
    assert.equal(now.props[0].tie.to, 'a');
    const gone = live(now, 1, { world: desk({ windows: [other] }) });
    near(topOf(gone.props[0]), mine.y);
    const back = live(gone, 1, { world: desk({ windows: [mine, other] }) });
    assert.equal(back.props[0].tie.to, 'a');
    assert.equal(back.props[0].hidden, false);
  }
});

test('she sleeps on when the window under her cushion snaps to another place or gets smaller at once', () => {
  for (const to of [{ x: 620, w: 700 }, { x: 620, w: 380 }, { x: 300, w: 300 }, { x: 0, w: 720 }]) {
    for (const at of [400, 800]) {
      const before = desk({ windows: [box()] }), start = live(addProp(placed({ x: 700, y: 500, on: 'w', left: 300, right: 1000 }), 'cushion', at, 490), 0.5, { world: before });
      const { id } = start.props[0], y = 500 - 6 * SIZE;
      const asleep = live(begin(withCat(start, { x: at, y, on: id, left: at, right: at }), 'sleep', [stay('sleep', 600)]), 0.3, { world: before });
      live(asleep, 1, { world: desk({ windows: [box(to)] }), each: (s) => { assert.equal(s.cat.on, id); assert.equal(s.cat.motion, 'sleep'); assert.equal(propOf(s, id).hidden, false); } });
    }
  }
});

test('a window in front of the middle of a long scratcher does not hide all of it', () => {
  const high = box({ id: 'a', y: 130, w: 600, h: 200 }), front = box({ id: 'f', x: 100, y: 380, w: 600, h: 120 });
  const now = put(placed(), 'scratcher', 285, 230, [front, high]);
  assert.equal(now.props[0].tie?.to, 'a');
  assert.equal(live(put(placed(), 'scratcher', 285, 230, [high]), 0.5, { world: desk({ windows: [front, high] }) }).props[0].hidden, false);
  assert.equal(live(now, 0.5, { world: desk({ windows: [box({ id: 'f', x: 100, y: 60, w: 600, h: 400 }), high] }) }).props[0].hidden, true, 'its top is covered');
});

test('she never climbs out of sight at the top of the screen', () => {
  const windows = [box({ y: 130, h: 690 })], small = put({ ...placed(), settings: { ...placed().settings, size: 'small' } }, 'scratcher', 285, 500, windows);
  const large = live(live(small, 0.5), 60, { events: choose('size.large'), each: (s) => { if (s.cat.wall) assert.ok(s.cat.y > 25, `her feet are at ${s.cat.y}`); } });
  assert.ok(topOf(large.props[0], 2) >= 24, `its top is at ${topOf(large.props[0], 2)}`);
  let climbed = 0;
  const above = [box({ y: -100, h: 500 })];
  live(put(placed({ x: 400 }), 'scratcher', 285, 300, above), 60, { world: desk({ windows: above }), each: (s) => { if (s.cat.wall) { climbed += 1; assert.ok(s.cat.y > 25, `her feet are at ${s.cat.y}`); } } });
  assert.ok(climbed > 0);
});

test('two scratchers never hang in the same place', () => {
  const world = desk({ windows: [box()] });
  const apart = ({ props }) => props.forEach((one, n) => props.slice(n + 1).forEach((other) => assert.ok(Math.abs(one.x - other.x) > 9 || Math.abs(one.y - other.y) > 60, `${one.x},${one.y} and ${other.x},${other.y}`)));
  let clicked = placed();
  for (let n = 0; n < 4; n++) clicked = live(clicked, 0.4, { world, events: choose('climb.scratcher') });
  assert.equal(clicked.props.length, 4);
  apart(clicked);
  let dropped = placed();
  for (const x of [320, 980, 640]) dropped = put(dropped, 'scratcher', x, 650, [box()]);
  apart(dropped);
  const old = JSON.parse(writeSaved(dropped, 10)), things = [120, 160, 200].map((across) => ({ kind: 'scratcher', x: 300 + across, y: 700, tie: { how: 'face', across, down: 200 } }));
  apart(live(createState({ seed: 1, world, saved: JSON.stringify({ ...old, things }), now: 20 }), 0.5, { world }));
});

test('a piece hangs where it was shown in the hand', () => {
  const upper = box({ id: 't', y: 130, h: 200 }), lower = box({ id: 'u', y: 380, h: 420 });
  for (const windows of [[upper, lower], [lower, upper]]) {
    const held = live(placed(), 0.3, { world: handAt(285, 220, windows, { pressed: true }), events: [{ type: 'take', id: 'climb.scratcher', x: 285, y: 220 }] }), shown = held.props[0];
    const free = live(held, 0.3, { world: handAt(285, 220, windows), events: [{ type: 'up' }] }).props[0];
    near(free.x, shown.x); near(free.y, shown.y); near(topOf(free), topOf(shown));
    assert.equal(free.tie.to, 't');
  }
});

test('she does not fly across the screen when the window goes away just as she jumps at its side', () => {
  const at = (x) => desk({ windows: [box({ x, w: 420 })] }), now = live(put(placed({ x: 800 }), 'scratcher', 890, 700, [box({ x: 900, w: 420 })]), 0.1, { world: at(900) }), { id } = now.props[0];
  let before = null;
  const after = live(begin(withCat(now, { x: 846 }), 'climb', [{ do: 'scale', id, side: -1 }, { do: 'pullUp', hang: 0.2 }, { do: 'air' }, stay('sit', 2)]), 4, { world: at(200), each: (s) => {
    if (before) assert.ok(Math.abs(s.cat.x - before) < 30, `${before} -> ${s.cat.x}`);
    before = s.cat.x;
  } });
  assert.equal(after.cat.on, 'floor');
});

test('picked up out of her house she can be seen at once', () => {
  const start = live(addProp(placed({ x: 696 }), 'house', 700, 829), 0.3), { id } = start.props[0], scene = createScene();
  const inside = live(begin(start, 'enjoy', [{ do: 'enter', id }, { do: 'den', id, secs: 60 }]), 1);
  const dots = (s) => { const her = scene.sprites(s).find((one) => one.id === 'cat'); return scene.pixels(her.art).reduce((sum, v, n) => sum + (n % 4 === 3 && v ? 1 : 0), 0); };
  live(inside, 0.6, { world: (s, n) => desk({ cursor: { x: 696 + 50 * n, y: 800 - 25 * n }, pressed: true }), events: [{ type: 'down', x: 696, y: 800, target: 'cat' }], each: (s) => { if (s.cat.motion === 'dangle') assert.ok(dots(s) > 700, `${dots(s)} dots`); } });
});

test('a hammock saved before it grew finds its window again', () => {
  const windows = [box()], world = desk({ windows }), now = put(placed(), 'hammock', 1060, 540, windows), data = JSON.parse(writeSaved(now, 10));
  assert.equal(now.props[0].tie.how, 'side');
  const saved = JSON.stringify({ ...data, things: [{ ...data.things[0], x: 1048, y: 530, tie: { how: 'side', side: 1, down: 30, flush: true } }] });
  const again = live(createState({ seed: 1, world, saved, now: 20 }), 0.3, { world });
  assert.equal(again.props[0].tie.to, 'w');
  near(again.props[0].x, 1072);
});

test('beside a window that hardly shows above the floor it does not go into the floor', () => {
  const windows = [box({ y: 815, h: 60 })], now = put(placed(), 'scratcher', 290, 815, windows);
  assert.ok(now.props[0].y <= FLOOR_Y + 1, `it ends at ${now.props[0].y}`);
});

test('she stays on the part of a window that is still on the screen', () => {
  for (const [from, to] of [[{ x: 300, w: 700 }, { x: -250, w: 700 }], [{ x: 300, w: 700 }, { x: 900, w: 700 }]]) {
    const start = begin(placed({ x: from.x + (to.x < 0 ? 60 : 640), y: 500, on: 'w', left: 300, right: 1000 }), 'sleep', [stay('sleep', 600)]);
    for (const long of [1, 40]) live(start, 2, { world: (s, n) => desk({ windows: [box({ x: from.x + (to.x - from.x) * Math.min(1, n / long) })] }), each: (s) => { assert.equal(s.cat.on, 'w'); assert.ok(s.cat.x > 20 && s.cat.x < 1420); } });
  }
});

test('when the scratcher gets shorter while she climbs she goes up with its end', () => {
  const windows = [box({ y: 330, h: 440 })], world = desk({ windows });
  const climbing = live(put(placed({ x: 400 }), 'scratcher', 285, 690, windows), 40, { world, until: (s) => s.cat.wall });
  let seen = 0;
  live(climbing, 1, { world: desk({ windows: [box({ y: 330, h: 170 })] }), each: (s) => { if (s.cat.wall) { seen += 1; assert.ok(s.cat.y <= s.props[0].y + 1, `${s.cat.y} is below ${s.props[0].y}`); } } });
  assert.ok(seen > 0);
});

test('a scratcher under a low shelf ends at the floor', () => {
  const now = live(put(live(addProp(placed(), 'shelf', 500, 740, { on: 'air' }), 0.1), 'scratcher', 468, 765), 0.5), { y, tie, high } = now.props[1];
  assert.equal(tie?.how, 'under');
  near(y, FLOOR_Y);
  assert.equal(high, 60);
});

test('she does not leap at something that is suddenly far away', () => {
  const after = live(begin(placed({ x: 200 }), 'climb', [{ do: 'leap', x: 1300, to: 'w', rise: 16 }, { do: 'air' }, stay('sit', 5)]), 2, { world: desk({ windows: [box({ x: 1000, w: 400 })] }), each: (s) => assert.equal(s.cat.on, 'floor') });
  assert.equal(after.cat.x, 200);
});
