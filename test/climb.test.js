import test from 'node:test';
import assert from 'node:assert/strict';
import { addProp, begin, createState, propOf, writeSaved } from '../src/state.js';
import { routeTo } from '../src/route.js';
import { scalePlan } from '../src/plans.js';
import { surfacesOf } from '../src/world.js';
import { surfacesWith } from '../src/things.js';
import { createDice } from '../src/rng.js';
import { box, choose, desk, doing, FLOOR_Y, live, placed } from './help.mjs';

const SIZE = 1.5;
const toolsFor = (state, world, seed = 1) => ({ world, dice: createDice(seed), dt: 1 / 30, surfaces: surfacesWith(surfacesOf(world, SIZE), state.props, world, SIZE) });
const send = (state, world, id, x, seed) => begin(state, 'climb', routeTo(state, toolsFor(state, world, seed), id, x));

test('she jumps straight up onto a window above her', () => {
  const world = desk({ windows: [box({ y: 690 })] });
  let widest = 0, start;
  const up = live(send(placed({ x: 600 }), world, 'w', 600), 12, { world, until: (s) => s.cat.on === 'w' && s.cat.motion !== 'land', each: (s) => {
    if (s.cat.motion === 'gather') start = s.cat.x;
    if (s.cat.motion === 'leap' || s.cat.motion === 'hang') widest = Math.max(widest, Math.abs(s.cat.x - start));
  } });
  assert.equal(up.cat.y, 690);
  assert.ok(widest < 20 * SIZE, `she flew ${widest} points sideways`);
});

test('she catches a high edge with her paws and pulls herself up', () => {
  const world = desk({ windows: [box({ y: 650 })] }), seen = [];
  const up = live(send(placed({ x: 600 }), world, 'w', 600), 14, { world, until: (s) => s.cat.on === 'w' && s.cat.motion === 'sit', each: (s) => { if (seen.at(-1) !== s.cat.motion) seen.push(s.cat.motion); } });
  for (const motion of ['lookUp', 'gather', 'leap', 'hang', 'pullUp']) assert.ok(seen.includes(motion), `${motion} is missing from ${seen}`);
  assert.equal(up.cat.y, 650);
  assert.equal(up.cat.grab, null);
});

test('she climbs up the side of a window onto its top', () => {
  const world = desk({ windows: [box({ y: 420 })] }), start = placed({ x: 120 });
  const plan = scalePlan(start, toolsFor(start, world), { id: 'w', side: -1 });
  let high = FLOOR_Y;
  const up = live(begin(start, 'climb', plan), 30, { world, until: (s) => s.cat.on === 'w' && s.cat.motion !== 'pullUp', each: (s) => { if (s.cat.motion === 'climb') high = Math.min(high, s.cat.y); } });
  assert.ok(high < 520, `she only climbed to ${high}`);
  assert.equal(up.cat.y, 420);
});

test('the side she climbs disappears and she simply falls', () => {
  const world = desk({ windows: [box({ y: 420 })] }), start = placed({ x: 120 });
  const plan = scalePlan(start, toolsFor(start, world), { id: 'w', side: -1 });
  const climbing = live(begin(start, 'climb', plan), 30, { world, until: (s) => s.cat.motion === 'climb' && s.cat.y < 600 });
  const down = live(climbing, 5, { until: (s) => s.cat.on === 'floor' });
  assert.equal(down.cat.wall, null);
});

test('parcels can be piled up and carried by a window, and she uses them as stairs', () => {
  const world = desk({ windows: [box({ y: 700, h: 100 })] });
  const first = live(addProp(placed({ x: 1200 }), 'parcel', 500, 600), 2, { world });
  const pile = live(addProp(first, 'parcel', 505, 400), 2, { world });
  const [below, above] = pile.props;
  assert.equal(below.on, 'w');
  assert.equal(above.on, below.id);
  assert.ok(Math.abs(above.y - (700 - 25 * SIZE)) < 1);
  const moved = live(pile, 0.2, { world: desk({ windows: [box({ x: 350, y: 640, h: 100 })] }) });
  assert.deepEqual([moved.props[0].x, moved.props[0].y], [below.x + 50, 640]);
  assert.ok(Math.abs(moved.props[1].x - above.x - 50) < 1 && Math.abs(moved.props[1].y - above.y + 60) < 1);
  const gone = live(pile, 4);
  assert.ok(gone.props.every((prop) => prop.on !== null), 'everything landed again');
  const waiting = { ...pile, cat: { ...placed({ x: 1100 }).cat } };
  const there = live(send(waiting, world, above.id, above.x), 25, { world, until: (s) => s.cat.on === above.id });
  assert.ok(there.cat.y < 640);
});

test('things on a window hide while another window covers them and come back afterwards', () => {
  const back = box({ x: 300, y: 500 }), front = { id: 'f', x: 100, y: 300, w: 400, h: 400 };
  const plant = live(addProp(placed({ x: 1200 }), 'plant', 400, 480), 1, { world: desk({ windows: [back] }) });
  assert.equal(plant.props[0].on, 'w');
  const covered = live(plant, 0.1, { world: desk({ windows: [front, back] }) });
  assert.equal(covered.props[0].hidden, true);
  assert.equal(covered.props[0].on, 'w');
  assert.equal(live(covered, 0.1, { world: desk({ windows: [back] }) }).props[0].hidden, false);
});

test('put down a little too low, a thing still stands on the window', () => {
  const world = desk({ windows: [box()], cursor: { x: 600, y: 512 } });
  const books = addProp(placed({ x: 1200 }), 'books', 600, 512), id = books.props[0].id;
  const held = live({ ...books, grip: { what: id, x: 600, y: 512, dx: 0, dy: 0, moved: true } }, 0.4, { world });
  const put = live(held, 1, { world, events: [{ type: 'up' }] });
  assert.deepEqual([propOf(put, id).on, propOf(put, id).y], ['w', 500]);
});

test('a thing pulled out of the panel hangs on the cursor until it is let go', () => {
  const world = desk({ windows: [box()], cursor: { x: 620, y: 300 } });
  const taken = live(placed({ x: 1200 }), 0.3, { world, events: [{ type: 'take', id: 'decor.plant', x: 620, y: 300 }] });
  assert.equal(taken.grip.what, taken.props[0].id);
  assert.ok(Math.abs(taken.props[0].x - 620) < 2);
  assert.equal(live(taken, 2, { world, events: [{ type: 'up' }] }).props[0].on, 'w');
  for (const id of ['decor.gold', 'ask.sit', 'size.large', '']) assert.equal(live(placed(), 0.1, { events: [{ type: 'take', id, x: 1, y: 1 }] }).props.length, 0);
});

test('she eats on a window too, when the food is there', () => {
  const world = desk({ windows: [box({ y: 700 })] });
  const hungry = { ...placed({ x: 1200 }), needs: { food: 0.3, energy: 0.8, fun: 0.5, love: 0.5 } };
  const fed = live(addProp(hungry, 'fish', 600, 640), 40, { world, until: (s) => s.props[0]?.left === 0 });
  assert.equal(fed.cat.on, 'w');
});

test('she sleeps on her cushion and on her cat tree', () => {
  for (const kind of ['cushion', 'tree']) {
    const start = live(addProp(placed({ x: 400 }), kind, 900, 700), 1);
    const asleep = live(start, 60, { events: choose('ask.sleep'), until: (s) => s.cat.motion === 'sleep' });
    assert.ok(String(asleep.cat.on).startsWith(kind), `${kind}: she sleeps on ${asleep.cat.on}`);
  }
});

test('she scratches her tree, sniffs the flowers and watches the fish', () => {
  for (const [kind, motion] of [['tree', 'claw'], ['plant', 'sniff'], ['fishbowl', 'chatter']]) {
    let done = false;
    for (let seed = 1; seed < 12 && !done; seed++) {
      const start = addProp(placed({ x: 500 }, seed), kind, 700, FLOOR_Y, { on: 'floor' });
      live(start, 60, { each: (s) => { done ||= s.doing === 'enjoy' && s.cat.motion === motion; } });
    }
    assert.ok(done, `${kind}: never ${motion}`);
  }
});

test('her things are saved and stand there again after a restart', () => {
  const start = live(addProp(addProp(placed(), 'plant', 400, FLOOR_Y, { on: 'floor' }), 'yarn', 500, FLOOR_Y, { on: 'floor' }), 0.1);
  const again = live(createState({ world: desk(), saved: writeSaved(start, 5), now: 6 }), 1);
  assert.deepEqual(again.props.map(({ kind, x, on }) => [kind, x, on]), [['plant', 400, 'floor']]);
  const broken = createState({ world: desk(), saved: JSON.stringify({ things: [{ kind: 'constructor', x: 1, y: 1 }, null, { kind: 'plant', x: 'a' }, { kind: 'books', x: 1e9, y: -1e9 }] }), now: 6 });
  assert.equal(broken.props.length, 1);
  assert.ok(broken.props[0].x <= 1440 && broken.props[0].y > 0);
});

test('no more than six of a thing, and tidying leaves her place alone', () => {
  let now = placed();
  for (let n = 0; n < 8; n++) now = live(now, 0.2, { events: choose('decor.parcel') });
  assert.equal(now.props.length, 6);
  const mixed = live(now, 0.2, { events: choose('play.yarn') });
  assert.equal(live(mixed, 0.1, { events: choose('clear.play') }).props.length, 6);
  assert.equal(live(mixed, 0.1, { events: choose('clear.decor') }).props.filter((p) => p.kind === 'parcel').length, 0);
});

test('a ball rolls off the end of a window and falls to the floor', () => {
  const world = desk({ windows: [box()] });
  const ball = addProp(placed({ x: 1300 }), 'yarn', 960, 500, { on: 'w', vx: 200, ledgeLeft: 300 });
  assert.equal(live(ball, 3, { world, until: (s) => s.props[0].on === 'floor' }).props[0].y, FLOOR_Y);
});

test('she turns around instead of flipping over', () => {
  const start = { ...placed({ facing: 1 }), turn: 1 }, turns = [];
  live(doing(start, { do: 'face', x: 100 }), 1, { each: (s) => turns.push(s.turn) });
  assert.ok(turns.filter((turn) => Math.abs(turn) < 0.9).length >= 3, 'something between left and right');
  assert.equal(turns.at(-1), -1);
});
