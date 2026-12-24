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
});

test('a half heart is a full one on the left and an empty one on the right, and all of them fit into their row', () => {
  const cat = born(), { dot } = cat.panel(), [full, half, empty] = ['heartFull', 'heartHalf', 'heartEmpty'].map((art) => ({ ...cat.picture(art), dots: [...cat.pixels(art)].map(String) }));
  for (const { w, h } of [full, half, empty]) assert.deepEqual([w, h], [full.w, full.h]);
  assert.ok(full.w * dot <= 15 && full.h * dot <= 15);
  const at = (heart, x, y) => heart.dots.slice((y * heart.w + x) * 4, (y * heart.w + x) * 4 + 4).join();
  for (let y = 0; y < full.h; y++) for (let x = 0; x < full.w; x++) {
    const [f, h, e] = [full, half, empty].map((heart) => at(heart, x, y));
    assert.ok(h === f || h === e, `dot ${x} ${y} is from neither`);
    if (f !== e) assert.equal(h === f, x < full.w / 2, `dot ${x} ${y} is on the wrong side`);
  }
});

test('every page has a picture of its own, all equally large', () => {
  const cat = born(), { tabs, settings, dot } = cat.panel(), icons = [...tabs, settings].map(({ icon }) => icon);
  assert.equal(new Set(icons.map((icon) => cat.pixels(icon).join())).size, 7);
  for (const icon of icons) {
    const { w, h } = cat.picture(icon);
    assert.deepEqual([w * dot, h * dot], [24, 24], icon);
  }
});

test('things that end up in the hand tell the panel to get out of the way', () => {
  const items = born().panel().tabs.flatMap((tab) => tab.items);
  assert.deepEqual(items.filter((item) => item.hand).map(({ id }) => id).sort(), ['feed.churu', 'play.feather', 'play.laser']);
});
