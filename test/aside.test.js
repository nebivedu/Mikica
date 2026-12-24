import test from 'node:test';
import assert from 'node:assert/strict';
import { box, desk, live, placed, put } from './help.mjs';

const HERE = box({ x: 500, y: 330, w: 640, h: 300 }), NEW_HAND = { x: 60, y: 60 };
const IN_DOCK = { ...HERE, x: 1290, y: 790, w: 64, h: 40 }, IN_STRIP = { ...HERE, x: 14, y: 240, w: 104, h: 96 };
const at = (window, more = {}) => desk({ windows: window ? [window] : [], cursor: NEW_HAND, ...more });
/** A scratcher at the right side of the window, and a cat that watches from the floor. */
const hung = () => live(put(placed({ x: 200 }), 'scratcher', 1160, 500, [HERE]), 1.5, { world: at(HERE) });
const rope = (state) => state.props.find(({ kind }) => kind === 'scratcher');
/** Whether the scratcher is all the time where it was. */
const watching = (start, seen = []) => ({ seen, each: (now) => { const { x, y, hidden } = rope(now); seen.push([Math.round(x - rope(start).x), Math.round(y - rope(start).y), hidden]); } });

test('a scratcher stays in the air while its window goes into the Dock, and is on it again when it comes back', () => {
  const start = hung(), { seen, each } = watching(start);
  assert.equal(rope(start).tie.to, 'w');
  const steps = [[IN_DOCK, 0.4], [null, 3], [IN_DOCK, 0.3], [HERE, 1]];
  const end = steps.reduce((now, [window, seconds]) => live(now, seconds, { world: at(window), each }), start);
  assert.deepEqual([...new Set(seen.map(String))], ['0,0,false'], 'it moved or went away for a moment');
  assert.equal(rope(end).tie.to, 'w');
});

test('a window that shrinks step by step on its way is put aside as well', () => {
  const start = live(placed({ x: 800, y: 330, on: 'w', left: 500, right: 1140 }), 1.5, { world: at(HERE) });
  const small = [[600, 280], [420, 200], [230, 110], [64, 40]].reduce((now, [w, h]) => live(now, 0.1, { world: at({ ...HERE, w, h }) }), start);
  assert.notEqual(small.cat.on, 'w');
});

test('put aside by Stage Manager, a window takes its scratcher along and brings it back', () => {
  const start = hung(), { seen, each } = watching(start), aside = live(start, 3, { world: at(IN_STRIP), each });
  assert.ok(seen.every(([x, y]) => x === 0 && y === 0), 'it went to the small window');
  assert.equal(rope(aside).hidden, true, 'it hangs in front of other windows');
  const other = live(aside, 2, { world: desk({ windows: [{ ...IN_STRIP, id: 'x', y: 400 }, IN_STRIP, { ...HERE, id: 'other' }] }) });
  assert.equal(rope(other).tie.to, 'w', 'it belongs to another window now');
  const back = rope(live(other, 0.5, { world: at(HERE) }));
  assert.deepEqual([back.hidden, back.x, back.y], [false, rope(start).x, rope(start).y]);
});

test('she does not ride into the Dock or to the side of the screen on a window', () => {
  for (const small of [IN_DOCK, IN_STRIP]) {
    const start = live(placed({ x: 800, y: 330, on: 'w', left: 500, right: 1140 }), 0.5, { world: at(HERE) });
    assert.equal(start.cat.on, 'w');
    live(start, 2, { world: at(small), each: ({ cat }) => { assert.notEqual(cat.on, 'w'); assert.ok(Math.abs(cat.x - 800) < 250, `she is at ${cat.x}`); } });
  }
});

test('a window that somebody makes small stays a window', () => {
  const start = hung(), smaller = (_, n) => at({ ...HERE, w: Math.max(200, 640 - n * 12), h: Math.max(150, 300 - n * 5) }, { pressed: true });
  const small = live(start, 2, { world: smaller }), after = rope(live(small, 2, { world: at({ ...HERE, w: 200, h: 150 }) }));
  assert.equal(after.hidden, false);
  assert.ok(Math.abs(after.x - 710) < 12, `it is at ${after.x}`);
});

test('a window that was always small is a window like any other', () => {
  const small = box({ x: 500, y: 600, w: 180, h: 150 }), start = live(put(placed({ x: 200 }), 'scratcher', 690, 680, [small]), 2, { world: at(small) });
  assert.equal(rope(start).hidden, false);
  assert.equal(rope(live(start, 1, { world: at({ ...small, x: 700 }) })).x - rope(start).x, 200);
});

/** What macOS 26 really tells about a window of 640 x 300 at 300, 330 on its way into the Dock and back: seconds, x, y, w, h. */
const GENIE = [[0.06, 300, 330, 648, 300], [0.03, 300, 330, 692, 300], [0.1, 300, 331, 721, 301], [0.1, 367, 433, 823, 301], [0.09, 920, 663, 389, 261], [0.09, 1206, 801, 107, 123]];
const BACK = [[0.11, 1269, 883, 46, 41], [0.06, 1103, 741, 209, 183], [0.05, 735, 593, 572, 301], [0.04, 425, 468, 806, 301], [0.09, 328, 400, 816, 301], [0.13, 300, 330, 700, 300]];
const SCALE = [[0.04, 305, 333, 637, 299], [0.06, 385, 378, 586, 278], [0.08, 891, 671, 270, 137], [0.08, 1269, 896, 46, 28]];
const DIARY = box({ x: 300, y: 330, w: 640, h: 300 });
const go = (start, frames, each) => frames.reduce((now, [seconds, x, y, w, h]) => live(now, seconds, { world: at({ ...DIARY, x, y, w, h }), each }), start);

test('nothing goes along with a window while macOS shrinks it into the Dock and brings it back', () => {
  for (const [away, back] of [[GENIE, BACK], [SCALE, SCALE.toReversed()], [GENIE.slice(3, 4), BACK.slice(2, 3)], [SCALE.slice(2, 3), SCALE.slice(1, 2)]]) { // seen often, or only once on the way
    const start = live(put(placed({ x: 200 }), 'scratcher', 955, 500, [DIARY]), 1.5, { world: at(DIARY) }), { seen, each } = watching(start);
    assert.equal(rope(start).tie.to, 'w');
    const end = live(go(live(go(start, away, each), 2, { world: at(null), each }), back, each), 1, { world: at(DIARY), each });
    assert.deepEqual([...new Set(seen.map(String))], ['0,0,false']);
    assert.equal(rope(end).tie.to, 'w');
  }
});

test('she is not carried off while her window shrinks into the Dock', () => {
  const start = live(placed({ x: 600, y: 330, on: 'w', left: 300, right: 940 }), 0.5, { world: at(DIARY) });
  assert.equal(start.cat.on, 'w');
  const end = live(go(start, GENIE, ({ cat }) => assert.ok(Math.abs(cat.x - 600) < 80, `she is at ${cat.x}`)), 2, { world: at(null) });
  assert.notEqual(end.cat.on, 'w');
});

test('a window that gets another size by itself has it soon, also when it never rests', () => {
  const start = live(put(placed({ x: 200 }), 'scratcher', 955, 500, [DIARY]), 1.5, { world: at(DIARY) }), wide = { ...DIARY, w: 840, h: 420 };
  assert.equal(rope(live(start, 0.6, { world: at(wide) })).x - rope(start).x, 200);
  const breathing = live(start, 4, { world: (_, n) => at({ ...DIARY, w: 740 + 60 * Math.sin(n / 5) }) });
  assert.ok(rope(breathing).x - rope(start).x > 20, 'it waits for ever');
});

test('a window that jumps aside while a button is down was not made small by hand', () => {
  const start = live(placed({ x: 800, y: 330, on: 'w', left: 500, right: 1140 }), 0.5, { world: at(HERE) });
  const end = live(start, 1, { world: (_, n) => at(IN_STRIP, { pressed: n < 6 }) });
  assert.notEqual(end.cat.on, 'w');
});
