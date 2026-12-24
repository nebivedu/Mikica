import test from 'node:test';
import assert from 'node:assert/strict';
import { poseOf } from '../src/motions.js';

const eyesClosed = (clock) => poseOf('sit', 2, clock, { size: 1.5, phase: 0, speed: 0, vy: 0 }).lid > 0.9;
/** When she blinks within an hour, in seconds, and how long each blink lasts. */
const blinks = () => {
  const found = [];
  for (let n = 0; n < 3600 * 30; n++) {
    const at = n / 30;
    if (!eyesClosed(at)) continue;
    const last = found.at(-1);
    if (last && at - last.end < 0.05) last.end = at; else found.push({ start: at, end: at });
  }
  return found;
};

test('she blinks now and then, but never like a clock', () => {
  const all = blinks(), pauses = all.slice(1).map(({ start }, n) => start - all[n].end);
  assert.ok(all.length > 400 && all.length < 1100, `${all.length} blinks an hour`);
  assert.ok(Math.max(...pauses) < 14, `once she stared for ${Math.max(...pauses)} s`);
  const long = pauses.filter((pause) => pause > 0.8), mean = long.reduce((sum, one) => sum + one, 0) / long.length;
  const spread = Math.sqrt(long.reduce((sum, one) => sum + (one - mean) ** 2, 0) / long.length);
  assert.ok(spread / mean > 0.3, `the pauses are all about the same: ${mean.toFixed(1)} s, give or take ${spread.toFixed(1)}`);
  for (const every of [4.7, 11.3, 5, 6]) assert.ok(Array.from({ length: 40 }, (_, n) => eyesClosed(0.1 + n * every)).filter(Boolean).length < 20, `every ${every} s`);
});

test('sometimes she blinks twice, and every blink is short', () => {
  const all = blinks(), twice = all.filter(({ start }, n) => n > 0 && start - all[n - 1].end < 0.5).length;
  assert.ok(twice > all.length * 0.04 && twice < all.length * 0.4, `${twice} of ${all.length}`);
  assert.ok(all.every(({ start, end }) => end - start < 0.6), 'her eyes stay closed');
});
