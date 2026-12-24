import test from 'node:test';
import assert from 'node:assert/strict';
import { begin } from '../src/state.js';
import { box, choose, desk, handAt, live, placed } from './help.mjs';

/** The hand is at the button first, and after some seconds at the place it wants her to come to. */
const pointing = (path, windows = []) => (_, n) => { const at = path.findLast(([from]) => n / 30 >= from); return handAt(at[1], at[2], windows); };
const come = (path, seconds, { windows = [], from = 700, ...more } = {}) => live(placed({ x: from }), seconds, { world: pointing(path, windows), events: choose('ask.come'), ...more });

test('called, she looks up and waits until the hand shows her where', () => {
  const button = [[0, 1200, 300]], waiting = come(button, 1.2);
  assert.ok(Math.abs(waiting.cat.x - 700) < 3, `she already ran to ${waiting.cat.x}`);
  assert.equal(waiting.doing, 'come');
  const there = come([[0, 1200, 300], [1, 250, 760]], 9, { until: (s) => s.bubble?.topic === 'greet' });
  assert.ok(Math.abs(there.cat.x - 250) < 70, `she greets at ${there.cat.x}, not at the hand`);
});

test('she never runs towards the button first', () => {
  let furthest = 0;
  come([[0, 1200, 300], [0.8, 200, 760]], 6, { each: (s) => { furthest = Math.max(furthest, s.cat.x); } });
  assert.ok(furthest < 720, `she went to ${furthest}`);
});

test('a hand that stays where it is gets her too, after a short while', () => {
  const there = come([[0, 1200, 760]], 9, { until: (s) => s.bubble?.topic === 'greet' });
  assert.ok(Math.abs(there.cat.x - 1200) < 70, `she greets at ${there.cat.x}`);
});

test('when the hand has gone on in the meantime, she follows it', () => {
  const there = come([[0, 1200, 300], [1, 250, 760], [2.4, 1000, 760]], 16, { until: (s) => s.bubble?.topic === 'greet' });
  assert.ok(Math.abs(there.cat.x - 1000) < 70, `she greets at ${there.cat.x}`);
});

test('she comes up to a hand above a window', () => {
  const windows = [box({ x: 800, y: 560, w: 500, h: 240 })];
  const there = come([[0, 300, 200], [1, 1000, 520]], 16, { windows, until: (s) => s.bubble?.topic === 'greet' });
  assert.equal(there.cat.on, 'w');
});

test('it does not matter how high above the window the hand is, or whether it is on its title bar', () => {
  const windows = [box({ x: 800, y: 560, w: 500, h: 240 })], greeted = (s) => s.bubble?.topic === 'greet';
  for (const y of [120, 575]) assert.equal(come([[0, 300, 200], [1, 1000, y]], 16, { windows, until: greeted }).cat.on, 'w', `with the hand at ${y}`);
  assert.equal(come([[0, 300, 200], [1, 1000, 740]], 16, { windows, until: greeted }).cat.on, 'floor', 'the hand is far down in the window');
});

test('a hand that never rests is not followed for ever', () => {
  const restless = (_, n) => handAt(700 + 500 * Math.sin(n / 9), 700);
  const done = live(placed(), 60, { world: restless, events: choose('ask.come'), until: (s) => s.doing !== 'come' });
  assert.ok(done.clock < 60);
});

const tall = [box({ x: 300, y: 330, w: 700, h: 470 })];
/** At the side of a window, or in the middle of a jump. */
const climbing = () => live(begin(placed({ x: 120 }), 'climb', [{ do: 'scale', id: 'w', side: -1 }]), 20, { world: desk({ windows: tall }), until: (s) => s.cat.wall && s.cat.y < 650 });
const jumping = () => live(begin(placed(), 'hop', [{ do: 'leap', x: 700, to: 'floor', rise: 60 }]), 5, { until: (s) => s.cat.on === null });

test('asked while she climbs, she lets go and does it', () => {
  const start = climbing(), sat = live(start, 6, { world: desk({ windows: tall }), events: choose('ask.sit'), until: (s) => s.doing === 'sit' && s.cat.on !== null });
  assert.equal(sat.cat.wall, null);
  assert.equal(sat.asked, null);
});

test('asked in the middle of a jump, she does it when she has landed', () => {
  assert.equal(live(jumping(), 4, { events: choose('ask.belly'), until: (s) => s.doing === 'belly' }).asked, null);
  const there = live(jumping(), 12, { world: pointing([[0, 1200, 300], [0.2, 250, 760]]), events: choose('ask.come'), until: (s) => s.bubble?.topic === 'greet' });
  assert.ok(Math.abs(there.cat.x - 250) < 70 && there.clock < 9, `she greets at ${there.cat.x} after ${there.clock} s`);
});

test('asked twice, she does what she was asked last', () => {
  const twice = live(live(jumping(), 0.05, { events: choose('ask.belly') }), 4, { events: choose('ask.sit'), until: (s) => ['sit', 'belly'].includes(s.doing) });
  assert.equal(twice.doing, 'sit');
});

test('she still comes when the window under her closes while she waits', () => {
  const windows = [box({ x: 400, y: 560, w: 500, h: 240 })], start = placed({ x: 700, y: 560, on: 'w', left: 400, right: 900 });
  const there = live(start, 14, { world: (_, n) => (n < 15 ? handAt(1200, 300, windows) : handAt(n < 60 ? 1200 : 200, n < 60 ? 300 : 760)), events: choose('ask.come'), until: (s) => s.bubble?.topic === 'greet' });
  assert.ok(Math.abs(there.cat.x - 200) < 70, `she greets at ${there.cat.x}`);
});
