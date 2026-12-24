import test from 'node:test';
import assert from 'node:assert/strict';
import { addProp, createState } from '../src/state.js';
import { step } from '../src/game.js';
import { choose, desk, DT, FLOOR_Y, live, placed } from './help.mjs';

const at = (x, y, more = {}) => desk({ cursor: { x, y }, away: 0, ...more });
const take = (state, id, x, y) => live(live(state, 0.3, { world: at(x, y, { pressed: true }), events: [{ type: 'take', id, x, y }] }), 2, { world: at(x, y), events: [{ type: 'up' }] });

test('food on a tree in the corner of the screen is reached, not jumped at for ever', () => {
  for (const [kind, x, y] of [['tree', 1428, 735], ['tree', 12, 735], ['steps', 1410, 764], ['house', 1428, 762]]) {
    const start = live(addProp(placed(), kind, x, FLOOR_Y), 1);
    let jumps = 0, up = false;
    live({ ...addProp(start, 'fish', x, y), needs: { food: 0.3, energy: 0.9, fun: 0.6, love: 0.6 } }, 60, { each: (s) => { const flies = s.cat.on === null; if (flies && !up) jumps++; up = flies; } });
    assert.ok(jumps < 20, `${kind} at ${x}: ${jumps} jumps`);
  }
});

const inHouse = () => live(live(placed({ x: 900 }), 0.1, { events: choose('place.house') }), 60, { until: (s) => s.cat.motion === 'den' && s.cat.inside });

test('she gets up when her house goes away', () => {
  const now = inHouse();
  const gone = live({ ...now, props: [] }, 0.5);
  assert.notEqual(gone.cat.motion, 'den');
  assert.equal(gone.cat.inside, null);
  const moved = live({ ...now, props: now.props.map((prop) => ({ ...prop, x: prop.x - 300 })) }, 0.5);
  assert.notEqual(moved.cat.motion, 'den');
});

test('petted in her house she purrs in there and stays', () => {
  const now = inHouse(), { x, y } = now.cat;
  const petted = live(now, 1.5, { world: (s, n) => at(x + 14 * Math.sin(n / 4), y - 20) });
  assert.equal(petted.doing, 'pet');
  assert.equal(petted.cat.motion, 'purrDen');
  assert.ok(petted.cat.inside);
  live(petted, 40, { until: (s) => s.cat.inside === null && s.doing !== 'pet' });
});

test('who had silenced her keeps it that way, and old sound settings do no harm', () => {
  const settings = (saved) => createState({ world: desk(), now: 0, saved: JSON.stringify({ at: 0, settings: saved }) }).settings;
  assert.equal(settings({ voice: 'off', fx: 'none', mute: true }).voice, 'off');
  assert.equal(settings({ fx: 'soft', mute: true }).voice, 'normal');
});

test('a tap shorter than one picture still lets go of the churu', () => {
  const held = live(placed(), 0.5, { world: at(500, 500), events: choose('feed.churu') });
  assert.equal(held.props[0].held, 'click');
  const after = step(held, at(500, 500), [{ type: 'down', x: 500, y: 500, target: null }, { type: 'up' }], DT);
  assert.equal(after.props[0].held, null);
});

test('a hidden half eaten portion does not swallow the next one', () => {
  const now = placed(), fish = addProp(now, 'fish', 300, 500, { left: 0.5, hidden: true, on: 'w' });
  const served = step(fish, desk({ windows: [{ id: 'v', x: 100, y: 200, w: 500, h: 500 }, { id: 'w', x: 200, y: 500, w: 300, h: 200 }] }), choose('feed.fish'), DT);
  assert.equal(served.props.filter(({ kind }) => kind === 'fish').length, 2);
});

test('one parcel is no course yet', () => {
  const parcel = live(addProp(placed(), 'parcel', 400, 828), 1);
  assert.ok(live(parcel, 0.2, { events: choose('ask.course') }).props.length > 5);
  const steps = take(placed(), 'place.steps', 400, 800);
  assert.equal(live(steps, 0.2, { events: choose('ask.course') }).props.length, 1, 'what somebody built is left as it is');
});

test('she never walks off the screen on a bridge at its edge', () => {
  const bridge = live(addProp(placed({ x: 200 }), 'bridge', 30, 700, { on: 'air', fresh: true }), 60, { each: (s) => assert.ok(s.cat.x >= 0, `she is at ${s.cat.x}`) });
  assert.equal(bridge.props.length, 1);
});

test('a feather on the floor does not hold her eyes', () => {
  const lying = live(addProp(placed(), 'feather', 200, 828), 1), looked = (dx) => live({ ...lying, plan: [{ do: 'stay', motion: 'sit', secs: 60 }], stepT: 0, doing: 'watch' }, 2, { world: at(lying.cat.x + dx, 760) }).look;
  assert.ok(Math.abs(looked(140).x - looked(-140).x) > 0.4, 'she looks at the cursor');
});
