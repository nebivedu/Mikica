import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { desk } from './help.mjs';

const world = desk();
const born = (more = {}) => { const cat = create({ world, seed: 4, ...more }); for (let n = 0; n < 90; n++) cat.tick(world, 1 / 30); return cat; };
test('needs are shown as five hearts that can be half full', () => {
  const saved = JSON.stringify({ needs: { food: 0.5, energy: 1, fun: 0.71, love: 0.3 } });
  const cat = create({ world, seed: 4, saved });
  const [food, energy, fun, love] = cat.panel().needs;
  assert.deepEqual(food.hearts, ['heartFull', 'heartFull', 'heartHalf', 'heartEmpty', 'heartEmpty']);
  assert.deepEqual(energy.hearts, Array(5).fill('heartFull'));
  assert.deepEqual(fun.hearts, ['heartFull', 'heartFull', 'heartFull', 'heartHalf', 'heartEmpty']);
  assert.ok(love.low && !food.low);
  for (const art of ['heartFull', 'heartHalf', 'heartEmpty']) assert.deepEqual(cat.picture(art), { w: 7, h: 7 });
});

test('things that end up in the hand tell the panel to get out of the way', () => {
  const items = born().panel().tabs.flatMap((tab) => tab.items);
  assert.deepEqual(items.filter((item) => item.hand).map(({ id }) => id).sort(), ['feed.churu', 'play.feather', 'play.laser']);
});
