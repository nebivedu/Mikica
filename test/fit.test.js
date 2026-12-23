import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { addProp, begin, createState, propOf, writeSaved } from '../src/state.js';
import { stay } from '../src/plans.js';
import { createScene } from '../src/scene.js';
import { box, choose, desk, drag, FLOOR_Y, live, placed, put } from './help.mjs';

const SIZE = 1.5;
const near = (a, b, by = 1.01) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`);
/** Top and bottom of a scratcher as it is drawn, without holes in between. */
function drawnFrom(state, id) {
  const parts = createScene().sprites(state).filter((one) => one.id.split(':')[0] === id).map(({ y, h, scale, x, w }) => ({ top: y, end: y + h * scale, x: x + (w * scale) / 2 })).sort((a, b) => a.top - b.top);
  const end = parts.reduce((low, part) => { assert.ok(part.top <= low + 0.01, `a hole at ${low}`); return Math.max(low, part.end); }, parts[0].top);
  return { top: parts[0].top, end, x: parts[0].x, count: parts.length };
}

test('a scratcher is exactly as high as the side of its window', () => {
  for (const h of [90, 163, 251, 300, 420]) {
    const windows = [box({ y: 780 - h, h })], now = put(placed(), 'scratcher', 280, 780 - h / 2, windows), mat = drawnFrom(now, now.props[0].id);
    near(mat.top, 780 - h);
    near(mat.end, 780);
    near(mat.x, 300 - 9);
    assert.ok(mat.count < 14, `${mat.count} pictures`);
  }
});

test('it stays as high as the window when the window is resized, moved or closed', () => {
  const now = put(placed(), 'scratcher', 1010, 640, [box()]), { id } = now.props[0];
  const other = live(now, 0.2, { world: desk({ windows: [box({ x: 250, y: 380, w: 800, h: 410 })] }) }), mat = drawnFrom(other, id);
  near(mat.top, 380); near(mat.end, 790); near(mat.x, 1050 + 9);
  const closed = drawnFrom(live(other, 0.5), id);
  near(closed.top, 380); near(closed.end, 790);
});

test('put anywhere on a window it goes to the nearer side', () => {
  for (const [x, side] of [[380, -1], [620, -1], [700, 1], [960, 1]]) {
    const now = put(placed(), 'scratcher', x, 650, [box()]);
    assert.deepEqual([now.props[0].tie.how, now.props[0].tie.side], ['side', side], `at ${x}`);
  }
});

test('on a window as wide as the screen it hangs inside its edge', () => {
  const windows = [box({ x: 0, y: 130, w: 1440, h: 690 })], now = put(placed(), 'scratcher', 200, 500, windows), mat = drawnFrom(now, now.props[0].id);
  near(mat.x, 9); near(mat.top, 130); near(mat.end, 820);
});

test('at a window that hangs high it goes on down until she can reach it, but never into the floor', () => {
  const high = put(placed(), 'scratcher', 290, 300, [box({ y: 200, h: 200 })]), mat = drawnFrom(high, high.props[0].id);
  near(mat.top, 200);
  assert.ok(mat.end > 660 && mat.end < FLOOR_Y, `it ends at ${mat.end}`);
  const low = put(placed(), 'scratcher', 290, 700, [box({ y: 500, h: 600 })]);
  assert.ok(drawnFrom(low, low.props[0].id).end <= FLOOR_Y + 1);
});

test('she never climbs higher than the scratcher goes', () => {
  for (const windows of [[box({ y: 330, h: 440 })], [box({ y: 200, h: 200 })], []]) {
    const world = desk({ windows }), up = [];
    let now = put(placed(), 'scratcher', 285, 690, windows);
    if (!windows.length) now = live(addProp(now, 'shelf', 300, 690 - 84 * SIZE, { on: 'air' }), 0.1);
    live(live(now, 0.1, { world }), 60, { world, each: (s) => { if (s.cat.wall) up.push(s.cat.y - drawnFrom(s, s.props[0].id).top); } });
    assert.ok(up.length > 10, 'she never climbed');
    assert.ok(Math.min(...up) > 0, `${Math.min(...up)} above it`);
  }
});

test('pulled off a window it is short again and stays in the hand', () => {
  const windows = [box({ y: 250, h: 560 })], now = put(placed(), 'scratcher', 285, 500, windows), { id } = now.props[0];
  const held = live(live(now, 0.05, { world: desk({ windows, cursor: { x: 291, y: 300 }, pressed: true }), events: [{ type: 'down', x: 291, y: 300, target: id }] }), 0.2, { world: desk({ windows, cursor: { x: 150, y: 300 }, pressed: true }) });
  const mat = drawnFrom(held, id);
  near(mat.end - mat.top, 84 * SIZE);
  assert.ok(mat.top <= 300 && mat.end >= 300, `the hand is at 300, the scratcher from ${mat.top} to ${mat.end}`);
});

test('after a restart it is as high as before', () => {
  const windows = [box({ y: 330, h: 440 })], world = desk({ windows }), now = put(placed(), 'scratcher', 285, 700, windows);
  const again = live(createState({ seed: 1, world, saved: writeSaved(now, 10), now: 20 }), 0.3, { world }), mat = drawnFrom(again, again.props[0].id);
  near(mat.top, 330); near(mat.end, 770);
});

test('clicked in the panel it goes to a window she can get onto', () => {
  const windows = [box({ id: 'full', x: 0, y: 30, w: 1440, h: 790 })], one = live(placed(), 0.2, { world: desk({ windows }), events: choose('climb.scratcher') });
  assert.equal(one.props[0].tie?.to, 'full');
  const two = live(placed(), 0.2, { world: desk({ windows: [box(), ...windows] }), events: choose('climb.scratcher') });
  assert.equal(two.props[0].tie?.to, 'w');
});

// ---- moving and resizing windows
const atop = (more = {}) => ({ ...placed({ x: 850, y: 500, on: 'w', left: 300, right: 1000, ...more }), plan: [stay('sleep', 600)] });
const slowly = (from, to, n = 30) => (s, at) => desk({ windows: [box(Object.fromEntries(['x', 'y', 'w', 'h'].map((key) => [key, from[key] + (to[key] - from[key]) * Math.min(1, at / n)])))] });
const HERE = { x: 300, y: 500, w: 700, h: 300 };

test('she stays on a window that is moved, and goes on sleeping', () => {
  for (const n of [1, 4, 30]) {
    const after = live(atop(), 2, { world: slowly(HERE, { ...HERE, x: 60, y: 380 }, n), each: (s) => assert.equal(s.cat.on, 'w') });
    near(after.cat.x, 610); near(after.cat.y, 380);
    assert.equal(after.cat.motion, 'sleep');
  }
});

test('she stays where she is while a window is resized at any side', () => {
  for (const to of [{ x: 300, y: 500, w: 900, h: 200 }, { x: 300, y: 500, w: 600, h: 300 }, { x: 100, y: 500, w: 900, h: 300 }, { x: 600, y: 500, w: 400, h: 300 }, { x: 300, y: 420, w: 700, h: 380 }]) {
    const after = live(atop(), 2, { world: slowly(HERE, to), each: (s) => assert.equal(s.cat.on, 'w') });
    near(after.cat.x, 850); near(after.cat.y, to.y);
    assert.equal(after.cat.motion, 'sleep');
  }
});

test('an edge that comes too close pushes her along instead of dropping her', () => {
  for (const [to, x0, x1] of [[{ ...HERE, w: 300 }, 540, 600], [{ x: 860, y: 500, w: 140, h: 300 }, 860, 940]]) {
    for (const n of [1, 30]) {
      const after = live(atop(), 2, { world: slowly(HERE, to, n), each: (s) => assert.equal(s.cat.on, 'w') });
      assert.ok(after.cat.x > x0 && after.cat.x < x1, `she is at ${after.cat.x}`);
      assert.equal(after.cat.motion, 'sleep');
    }
  }
});

test('when a window fills the screen and shrinks again she is still on it', () => {
  const big = { x: 0, y: 130, w: 1440, h: 690 }, after = live(live(atop(), 1, { world: slowly(HERE, big, 1) }), 1, { world: slowly(big, HERE, 1) });
  assert.equal(after.cat.on, 'w');
  near(after.cat.x, 850, 3);
});

test('things on a window stay on it too when it is resized', () => {
  const start = live(addProp(atop({ x: 400 }), 'plant', 900, 490), 0.5, { world: desk({ windows: [box()] }) }), { id } = start.props[0];
  const narrow = live(start, 2, { world: slowly(HERE, { ...HERE, w: 400 }) });
  assert.equal(propOf(narrow, id).on, 'w');
  assert.ok(propOf(narrow, id).x < 700 && propOf(narrow, id).x > 640);
  near(propOf(live(start, 2, { world: slowly(HERE, { x: 100, y: 500, w: 900, h: 300 }) }), id).x, 900);
});

test('the engine as a whole keeps her on a window that is dragged about', () => {
  const at = (x, w) => desk({ windows: [box({ x, w })] }), cat = create({ world: at(300, 700), seed: 5 });
  for (let n = 0; n < 60; n++) cat.tick({ ...at(300, 700), cursor: { x: 650, y: 470 } }, 1 / 30);
  cat.choose('ask.come');
  for (let n = 0; n < 900 && cat.status().on !== 'w'; n++) cat.tick({ ...at(300, 700), cursor: { x: 650, y: 470 } }, 1 / 30);
  assert.equal(cat.status().on, 'w');
  for (let n = 0; n < 120; n++) { cat.tick(at(300 + 200 * Math.sin(n / 9), 700 + 150 * Math.sin(n / 5)), 1 / 30); assert.equal(cat.status().on, 'w', `lost after ${n}`); }
});

test('scratchers from before that hung short on a window or at its side fit it after a restart', () => {
  const windows = [box({ y: 330, h: 440 })], world = desk({ windows });
  for (const [x, y, tie, side] of [[291, 520, { how: 'side', side: -1, down: 190, flush: false }, -1], [420, 610, { how: 'face', across: 120, down: 280 }, -1], [900, 610, { how: 'face', across: 600, down: 280 }, 1]]) {
    const old = JSON.parse(writeSaved(put(placed(), 'scratcher', 285, 700, windows), 10));
    const saved = JSON.stringify({ ...old, things: [{ ...old.things[0], x, y, tie, high: undefined }] }); // heights were not saved then
    const now = live(createState({ seed: 1, world, saved, now: 20 }), 0.3, { world }), mat = drawnFrom(now, now.props[0].id);
    assert.deepEqual([now.props[0].tie.how, now.props[0].tie.side], ['side', side]);
    near(mat.top, 330); near(mat.end, 770); near(mat.x, side < 0 ? 291 : 1009);
  }
});

test('a scratcher whose window is somewhere else after a restart keeps its height, or goes to the side of the window it is on now', () => {
  const now = put(placed(), 'scratcher', 285, 700, [box({ y: 330, h: 440 })]), saved = writeSaved(now, 10);
  const alone = desk(), loose = live(createState({ seed: 1, world: alone, saved, now: 20 }), 0.3, { world: alone }), mat = drawnFrom(loose, loose.props[0].id);
  near(mat.top, 330); near(mat.end, 770);
  assert.equal(live(loose, 0.3, { world: desk({ windows: [box({ y: 330, h: 440 })] }) }).props[0].tie.to, 'w', 'its window opened later');
  const moved = desk({ windows: [box({ x: 200, y: 300, h: 500 })] }), beside = live(createState({ seed: 1, world: moved, saved, now: 20 }), 0.3, { world: moved }), other = drawnFrom(beside, beside.props[0].id);
  near(other.top, 300); near(other.end, 800); near(other.x, 191);
});

test('after a restart two scratchers do not take the same side of a window, and damaged heights do no harm', () => {
  const upper = box({ id: 'a', y: 130, h: 250 }), lower = box({ id: 'b', y: 720, h: 100 }), both = [upper, lower];
  const now = put(put(placed(), 'scratcher', 285, 180, both), 'scratcher', 285, 790, both), saved = writeSaved(now, 10);
  assert.deepEqual(now.props.map(({ tie }) => [tie.to, tie.side]), [['a', -1], ['b', -1]]);
  for (const windows of [[box({ y: 130, h: 640 })], [lower], both]) {
    const world = desk({ windows }), again = live(createState({ seed: 1, world, saved, now: 20 }), 0.5, { world }), hung = again.props.filter(({ tie }) => tie?.to).map(({ tie }) => `${tie.to} ${tie.side}`);
    assert.equal(new Set(hung).size, hung.length, hung.join());
    assert.ok(hung.length > 0);
  }
  for (const high of [1e9, -5, 'tall', null]) {
    const data = JSON.parse(saved), world = desk(), again = live(createState({ seed: 1, world, saved: JSON.stringify({ ...data, things: data.things.map((thing) => ({ ...thing, high })) }), now: 20 }), 0.3, { world });
    again.props.forEach(({ id }) => { const mat = drawnFrom(again, id); assert.ok(mat.top >= 24 && mat.end > mat.top + 30 && mat.end <= FLOOR_Y + 1, `${high}: ${mat.top} to ${mat.end}`); });
  }
});
