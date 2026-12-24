import test from 'node:test';
import assert from 'node:assert/strict';
import { nextDelay } from '../src/game.js';
import { CAT_GROUND, CAT_H, CAT_W, createCatCanvas, drawCat } from '../src/drawcat.js';
import { createScene } from '../src/scene.js';
import { scalePlan, stay } from '../src/plans.js';
import { addProp, propOf, sizeOf } from '../src/state.js';
import { createDice } from '../src/rng.js';
import { surfacesOf } from '../src/world.js';
import { box, choose, desk, doing, DT, handAt, live, placed } from './help.mjs';

const far = desk({ cursor: { x: 1300, y: 100 } }), HEAD = 7;
const go = (x, pace = 'walk') => ({ do: 'go', x, pace });
const toolsFor = (world, seed = 1) => ({ world, dice: createDice(seed), dt: DT, surfaces: surfacesOf(world, 1.5), climbs: [] });
/** Every picture of the next seconds. */
function film(state, seconds, world = far) {
  const pictures = [state];
  live(state, seconds, { world, each: (s) => pictures.push(s) });
  return pictures;
}
const lowestDot = ({ pose }) => { const { color } = drawCat(createCatCanvas(), pose); return Math.floor(color.findLastIndex((dot) => dot) / CAT_W) - (CAT_GROUND - 1); };
/** Where a joint is on the screen, in dots. */
const spot = (s, x, y) => [s.cat.x / sizeOf(s) + s.cat.facing * s.pose[x], s.cat.y / sizeOf(s) - s.pose[y]];
const moved = (a, b, x, y) => { const [p, q] = [spot(a, x, y), spot(b, x, y)]; return Math.hypot(p[0] - q[0], p[1] - q[1]); };

test('she catches an edge with paws that are already there', () => {
  const world = desk({ windows: [box({ y: 600, h: 200 })], cursor: { x: 1300, y: 100 } });
  const pictures = film(doing(placed({ x: 600, facing: 1 }), { do: 'leap', x: 600, to: 'w', rise: 14, grab: true }, { do: 'pullUp', hang: 0.6 }, stay('sit', 2)), 2, world);
  const at = pictures.findIndex((s) => s.cat.motion === 'hang');
  assert.ok(at > 0);
  for (let n = at - 3; n < at + 4; n++) assert.ok(moved(pictures[n - 1], pictures[n], 'nfX', 'nfY') < 12, `her paw goes ${moved(pictures[n - 1], pictures[n], 'nfX', 'nfY').toFixed(1)} dots in one picture`);
});

test('from the side of a window she climbs over the corner without a jerk', () => {
  const world = desk({ windows: [box({ y: 600, h: 200 })], cursor: { x: 1300, y: 100 } }), start = placed({ x: 230, facing: 1 });
  const pictures = film(doing(start, ...scalePlan(start, toolsFor(world), { id: 'w', side: -1 }), stay('sit', 1)), 9, world);
  const at = pictures.findIndex((s, n) => n > 0 && pictures[n - 1].cat.motion === 'climb' && s.cat.motion !== 'climb');
  assert.equal(pictures[at].cat.motion, 'overTop');
  for (let n = at; n < at + 25; n++) {
    const [a, b] = [pictures[n - 1], pictures[n]], body = Math.max(moved(a, b, 'hipX', 'hipY'), moved(a, b, 'chestX', 'chestY'));
    assert.ok(body < 7, `her body goes ${body.toFixed(1)} dots in one picture, ${n - at} after the corner`);
  }
  assert.equal(pictures.at(-1).cat.on, 'w');
});

test('nothing of her is cut off, also when she hangs from a high feather', () => {
  const edges = (s) => { const { color } = drawCat(createCatCanvas(), s.pose); return color.some((dot, at) => dot && (at < CAT_W || at >= CAT_W * (CAT_H - 1) || at % CAT_W === 0 || at % CAT_W === CAT_W - 1)); };
  for (const up of [170, 220, 280]) {
    const hand = handAt(760, 830 - up), ready = live(placed({ x: 700, facing: 1 }), 0.3, { world: hand, events: choose('play.feather') });
    let caught = 0;
    live(ready, 40, { world: hand, until: (s) => { if (s.cat.clasp && caught++ < 12) assert.ok(!edges(s), `cut off with the feather ${up} up`); return caught >= 12; } });
  }
});

test('before she lies down she walks her circle: her paws do not slide, and she ends where she began', () => {
  const pictures = film(doing(placed({ facing: 1 }), { do: 'circle', secs: 1.86 }, stay('loaf', 3)), 1.95);
  const xs = pictures.map((s) => s.cat.x / 1.5);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 6, 'she stays on the spot');
  assert.ok(Math.abs(xs.at(-1) - xs[0]) < 0.5, `she ends ${(xs.at(-1) - xs[0]).toFixed(1)} dots away`);
  let [slid, looked] = [0, 0];
  pictures.slice(8, 52).forEach((s, n, all) => {
    if (n === 0 || Math.abs(s.turn) < 0.99 || Math.abs(all[n - 1].turn) < 0.99) return;
    for (const foot of ['nf', 'ff', 'nh', 'fh']) if (s.pose[`${foot}Y`] < 0.4 && all[n - 1].pose[`${foot}Y`] < 0.4) { slid += moved(all[n - 1], s, `${foot}X`, `${foot}Y`) / DT; looked++; }
  });
  assert.ok(looked > 10 && slid / looked < 8, `paws on the ground slide ${(slid / looked).toFixed(1)} dots a second`);
});

test('at the side of the screen and at the end of a ledge there is room for her circle too', () => {
  for (const x of [24, 27, 1416]) for (const facing of [-1, 1]) {
    const later = live(placed({ x, facing }), 14, { world: far, events: choose('ask.sleep') });
    assert.equal(later.cat.motion, 'sleep', `from ${x} she is still busy with ${later.cat.motion}`);
  }
  const windows = [box({ id: 'front', x: 500, y: 300, w: 400, h: 400 }), box({ x: 100, y: 500, w: 600, h: 200 })], world = desk({ windows, cursor: far.cursor });
  const later = live(doing(placed({ x: 494, y: 500, on: 'w', facing: 1 }), { do: 'circle', secs: 1.86 }, stay('loaf', 9)), 4, { world });
  assert.equal(later.cat.on, 'w', 'she walks off the ledge');
});

test('on her back nothing goes through the floor and her eyes stay in her head', () => {
  for (const motion of ['belly', 'kick', 'bellyRub', 'roll', 'flop']) {
    film(doing(placed({ motion }), stay(motion, 20)), 5).slice(25).forEach((s, n) => {
      if (n % 5) return;
      const { color, part } = drawCat(createCatCanvas(), s.pose);
      assert.ok(lowestDot(s) <= 2, `${motion}: ${lowestDot(s)} dots below the floor`);
      const outside = color.filter((dot, at) => { const [r, g, b] = [dot & 255, (dot >> 8) & 255, (dot >> 16) & 255]; return r > 130 && g > 120 && b < 170 && r - b > 40 && part[at] !== HEAD; }).length;
      assert.ok(outside <= 3, `${motion}: ${outside} dots of her eyes are outside her head`);
    });
  }
});

test('her elbows stay above the floor when she lands and when she lies down', () => {
  const jump = film(doing(placed({ x: 600, facing: 1 }), { do: 'leap', x: 760, rise: 30 }, { do: 'stay', motion: 'land', secs: 0.36 }, stay('sit', 1)), 2);
  const down = film(doing(placed({ facing: 1 }), stay('sit', 1), stay('perch', 2)), 3);
  for (const s of [...jump, ...down]) if (s.cat.on !== null && s.cat.motion !== 'perch') assert.ok(lowestDot(s) <= 2, `${s.cat.motion}: ${lowestDot(s)} dots below the floor`);
});

test('under the menu bar she stays small when she has pulled herself up', () => {
  const low = { x: 0, y: 60, w: 1440, h: 700 }, world = desk({ windows: [box(low)], cursor: { x: 1300, y: 500 } });
  const hung = { ...placed({ x: 700, y: 60, on: 'w', low: true, facing: 1, motion: 'hang' }) };
  for (const s of film(doing(hung, { do: 'pullUp', hang: 0.2 }, stay('sit', 2)), 2, world).slice(24)) assert.ok(s.pose.chestY < 13, `her chest is ${s.pose.chestY.toFixed(1)} dots up while she does ${s.cat.motion}`);
});

test('lying down she gets up in two beats: first her hips, then the rest, and only then she goes', () => {
  for (const motion of ['loaf', 'sploot', 'flop']) {
    const pictures = film(doing(placed({ motion, facing: 1 }), stay(motion, 3), go(1000)), 5).slice(90), first = pictures.findIndex((s) => s.cat.motion === 'rise');
    assert.ok(first >= 0, `${motion}: she pops up`);
    const rising = pictures.slice(first), away = rising.findIndex((s) => s.cat.motion === 'walk');
    assert.ok(away * DT > 0.3 && away * DT < 0.8, `${motion}: she goes after ${(away * DT).toFixed(2)} s`);
    const reach = (key, y) => rising.findIndex((s) => s.pose[key] > y);
    assert.ok(reach('hipY', 13) < reach('chestY', 14), `${motion}: hips after ${reach('hipY', 13)}, chest after ${reach('chestY', 14)} pictures`);
    rising.slice(1, away + 8).forEach((s, n) => assert.ok(moved(rising[n], s, 'chestX', 'chestY') < 4, `${motion}: her chest jumps`));
  }
  const startled = film(doing(placed({ motion: 'loaf', facing: 1 }), stay('loaf', 1), go(1000, 'run')), 2);
  assert.ok(!startled.some((s) => s.cat.motion === 'rise'), 'in a hurry she just runs');
});

test('she wakes slowly, walks with a quiet tail and slides a little when she stops from a run', () => {
  const woken = film(doing(placed({ motion: 'sleep' }), stay('sleep', 2), stay('yawn', 2)), 4).slice(59), headUp = woken.findIndex((s) => s.pose.chestY > 15.5);
  assert.ok(headUp * DT > 0.45, `she sits after ${(headUp * DT).toFixed(2)} s`);
  const waves = film(doing(placed({ facing: 1 }), go(1300)), 5).slice(60, 120).map((s) => s.pose.tailWave);
  assert.ok(Math.max(...waves) - Math.min(...waves) < 0.8, `her tail swings ${(Math.max(...waves) - Math.min(...waves)).toFixed(2)}`);
  const skid = film(doing(placed({ x: 200, facing: 1 }), go(900, 'run'), stay('sit', 1)), 6).filter((s) => s.cat.motion === 'skid').length;
  assert.ok(skid * DT > 0.18, `the skid is seen for ${(skid * DT).toFixed(2)} s`);
});

test('climbing out of her box she is behind its front until she is above it', () => {
  const inside = live(doing(live(addProp(placed({ x: 700 }), 'box', 700, 830), 0.2), { do: 'inBox', id: 'box-0', secs: 1 }, { do: 'leap', x: 860, rise: 26 }, stay('sit', 2)), 0.5), scene = createScene();
  assert.ok(propOf(inside, 'box-0'));
  for (const s of film(inside, 1.6).filter(({ cat }) => ['gather', 'leap'].includes(cat.motion) && Math.abs(cat.x - 700) < 12)) {
    const sprites = scene.sprites(s), z = (id) => sprites.find((sprite) => sprite.id === id).z;
    assert.ok(z('box-0:front') > z('cat'), `${s.cat.motion} at ${s.cat.x.toFixed(0)}, ${s.cat.y.toFixed(0)}: she is drawn over the front`);
  }
});

test('asleep she can be seen breathing, and it costs few pictures', () => {
  const asleep = film(doing(placed({ motion: 'sleep', nap: 0 }), stay('sleep', 60)), 12).slice(150), breath = asleep.map((s) => s.pose.breath);
  assert.ok(Math.max(...breath) - Math.min(...breath) > 3.5);
  const calm = asleep.filter((s) => nextDelay(s) > 0.09).length;
  assert.ok(calm > asleep.length * 0.8, `${calm} of ${asleep.length} pictures are calm`);
});
