import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../src/catalog.js';
import { create } from '../src/index.js';
import { WIDE } from '../src/spots.js';
import { surfacesOf } from '../src/world.js';
import { box, choose, desk, live, placed } from './help.mjs';

const SIZE = 1.5;
const overlaps = (props) => props.flatMap((a, n) => props.slice(n + 1).filter((b) => a.on === b.on && Math.abs(a.x - b.x) < ((WIDE[a.kind] + WIDE[b.kind]) / 2) * SIZE - 1).map((b) => `${a.kind} and ${b.kind}`));

test('things that are clicked one after the other stand side by side, not on top of each other', () => {
  for (const x of [120, 700, 1350]) {
    let state = placed({ x });
    for (const kind of CATALOG.place) state = live(state, 0.3, { events: choose(`place.${kind}`) });
    state = live(state, 4);
    assert.equal(state.props.length, CATALOG.place.length);
    assert.ok(state.props.every(({ on }) => on === 'floor'), state.props.map(({ kind, on }) => `${kind} ${on}`).join());
    assert.deepEqual(overlaps(state.props), [], `she was at ${x}`);
    assert.ok(state.props.every((prop) => prop.x - (WIDE[prop.kind] / 2) * SIZE >= -1 && prop.x + (WIDE[prop.kind] / 2) * SIZE <= 1441), 'none reaches over the edge of the screen');
  }
});

test('the first thing still comes right next to her', () => {
  const state = live(placed({ x: 700 }), 3, { events: choose('place.cushion') });
  assert.ok(Math.abs(state.props[0].x - 700) < 130);
});

test('on a window they stand side by side too, as long as there is room', () => {
  const world = desk({ windows: [box({ x: 300, y: 450, w: 800 })] });
  let state = placed({ x: 700, y: 450, on: 'w', left: 300, right: 1100 });
  for (const kind of ['cushion', 'plant', 'books']) state = live(state, 0.3, { world, events: choose(`${kind === 'cushion' ? 'place' : 'decor'}.${kind}`) });
  state = live(state, 4, { world });
  assert.deepEqual([state.props.map(({ on }) => on), overlaps(state.props)], [['w', 'w', 'w'], []]);
});

test('when she sits on her tree, new things do not land on top of it', () => {
  const tree = live(placed({ x: 700 }), 3, { events: choose('place.tree') }), { id, x, y } = tree.props[0];
  const up = { ...tree, plan: [], doing: 'wait', cat: { ...tree.cat, x: x + 9, y: y - 87, on: `${id}:1`, motion: 'sit' } };
  const after = live(up, 3, { events: choose('decor.parcel') }), parcel = after.props.find(({ kind }) => kind === 'parcel');
  assert.equal(parcel.on, 'floor');
  assert.ok(Math.abs(parcel.x - x) > 60);
});

test('every width is that of the picture', () => {
  const cat = create({ world: desk(), seed: 3 }), arts = Object.fromEntries(cat.panel().tabs.flatMap(({ items }) => items).map((item) => [item.id.split('.')[1], item.art]));
  for (const [kind, wide] of Object.entries(WIDE)) assert.ok(Math.abs(cat.picture(arts[kind]).w - wide) <= 1, `${kind}: ${cat.picture(arts[kind]).w}`);
});

test('from a window right below the menu bar things fall to the floor, side by side as well', () => {
  const world = desk({ windows: [box({ x: 0, y: 25, w: 1440, h: 790 })] }), ledge = surfacesOf(world, 1.5).find(({ id }) => id === 'w');
  assert.ok(ledge.sunk);
  let state = live(placed({ x: 700, y: ledge.y, on: 'w', left: 0, right: 1440 }), 0.5, { world });
  assert.equal(state.cat.on, 'w');
  for (const kind of ['cushion', 'tower', 'house']) state = live({ ...state, cat: { ...state.cat, x: 700, y: ledge.y, on: 'w', vx: 0, vy: 0, facing: -1 } }, 2.5, { world, events: choose(`place.${kind}`) });
  state = live(state, 3, { world });
  assert.deepEqual([state.props.map(({ on }) => on), overlaps(state.props)], [['floor', 'floor', 'floor'], []]);
});
