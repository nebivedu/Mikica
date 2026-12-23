import test from 'node:test';
import assert from 'node:assert/strict';
import { liveTwoHours } from './day.mjs';

test('two hours of ordinary life, day 3', () => {
  const { done, motions } = liveTwoHours(33);
  for (const name of ['sleep', 'groom', 'climb', 'eat', 'hunt', 'box', 'catnip', 'gift', 'meow', 'greet', 'knead']) assert.ok(done.has(name), `she never did ${name}`);
  assert.ok(motions.size > 22, [...motions].join());
});
