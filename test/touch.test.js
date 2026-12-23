import test from 'node:test';
import assert from 'node:assert/strict';
import { step } from '../src/game.js';
import { addProp, createState } from '../src/state.js';
import { readWorld } from '../src/world.js';

const desk = (cursor = { x: 100, y: 300 }) => readWorld({ w: 1440, h: 900, floor: 830, top: 25, cursor, away: 1, hour: 14 });
const go = (state, seconds, events = [], cursor) => {
  let now = state;
  for (let n = 0; n < seconds * 30; n++) now = step(now, desk(cursor), n === 0 ? events : [], 1 / 30);
  return now;
};
const ready = (seed = 3) => {
  let state = { ...createState({ seed, world: desk(), notes: ['one'] }), nextGift: 1e9, nextMeow: 1e9 };
  while (state.cat.on === null || state.cat.motion === 'land') state = go(state, 0.1);
  return state;
};
const tap = (state, target = 'cat') => {
  const at = { x: state.cat.x, y: state.cat.y - 40 };
  return go(go(state, 0.04, [{ type: 'down', target, ...at }], at), 0.04, [{ type: 'up' }], at);
};

test('a click makes her react in different ways', () => {
  const seen = new Set();
  for (let seed = 1; seed < 30; seed++) {
    const tapped = tap(ready(seed));
    assert.equal(tapped.doing, 'hello');
    seen.add(tapped.plan.map((item) => item.motion ?? item.what).join());
  }
  assert.ok(seen.size >= 4);
});

test('a double click makes her hop, too many clicks offend her', () => {
  const twice = tap(tap(ready()));
  assert.equal(twice.doing, 'hop');
  let poked = ready();
  const places = [];
  for (let n = 0; n < 40 && poked.doing !== 'offended'; n++) { poked = tap(poked); places.push(poked.cat.x); }
  assert.equal(poked.doing, 'offended');
  assert.ok(Math.abs(go(poked, 4).cat.x - places.at(-1)) > 100);
});

test('a click wakes her gently', () => {
  const asleep = go(ready(), 12, [{ type: 'choose', id: 'ask.sleep' }]);
  assert.equal(asleep.cat.motion, 'sleep');
  assert.equal(tap(asleep).doing, 'wake');
});

test('yarn can be thrown, the mouse wound up again, presents are collected with hearts', () => {
  const base = ready();
  const yarn = go(addProp(base, 'yarn', 400, 830, { on: 'floor' }), 0.1);
  const id = yarn.props[0].id;
  let held = go(yarn, 0.04, [{ type: 'down', target: id, x: 400, y: 820 }], { x: 400, y: 820 });
  for (let n = 1; n < 8; n++) held = go(held, 0.034, [], { x: 400 + n * 25, y: 820 - n * 20 });
  const thrown = go(held, 0.034, [{ type: 'up' }], { x: 600, y: 660 });
  assert.ok(thrown.props[0].vx > 100);
  const mouse = addProp(base, 'mouse', 500, 830, { on: 'floor', fuel: 0 });
  assert.ok(tap(mouse, mouse.props[0].id).props[0].fuel > 10);
  const rose = addProp(base, 'rose', 500, 830, { on: 'floor' });
  const taken = tap(rose, rose.props[0].id);
  assert.equal(taken.props.length, 0);
  assert.ok(taken.bits.some(({ kind }) => kind === 'heart'));
  const note = addProp(base, 'note', 500, 830, { on: 'floor' });
  const read = tap(note, note.props[0].id);
  assert.equal(read.card.text, 'one');
  assert.equal(go(read, 0.04, [{ type: 'down', target: null, x: 9, y: 9 }]).card, null);
});

test('a thrown cat bounces off the edge of the screen and stays on it', () => {
  const base = ready();
  let held = go(base, 0.04, [{ type: 'down', target: 'cat', x: base.cat.x, y: 800 }], { x: base.cat.x, y: 800 });
  for (let n = 1; n < 10; n++) held = go(held, 0.034, [], { x: 1000 + n * 45, y: 700 - n * 30 });
  let flying = go(held, 0.034, [{ type: 'up' }], { x: 1420, y: 400 });
  for (let n = 0; n < 150; n++) { flying = go(flying, 0.034); assert.ok(flying.cat.x >= 0 && flying.cat.x <= 1440); }
  assert.equal(flying.cat.on, 'floor');
});
