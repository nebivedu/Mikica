import test from 'node:test';
import assert from 'node:assert/strict';
import * as Mikica from '../src/index.js';
import { SCENES } from '../demo/scenes.js';
import { openStage } from '../demo/stage.js';

/** Everything that happened in a clip: motions, plans, places, and a few special moments. */
function watch(scene) {
  const stage = openStage(Mikica, scene), seen = new Set();
  while (!stage.ended()) {
    const frame = stage.step(), { motion, doing, on, things, step } = stage.cat.status();
    [motion, doing, `on:${on}`, `things:${things.length}`, step, frame.stolen && 'stolen', frame.card && 'card'].forEach((what) => seen.add(what));
  }
  return seen;
}

test('every clip of the demo shows what it promises', () => {
  for (const scene of SCENES) {
    const seen = watch(scene);
    for (const what of scene.shows) assert.ok(seen.has(what), `${scene.id} never shows ${what}, only ${[...seen].filter(Boolean).join(' ')}`);
  }
});

test('the demo leaves nothing out', () => {
  const shown = JSON.stringify(SCENES);
  for (const { id, items } of Mikica.create({ world: { w: 900, h: 600 } }).panel().tabs) {
    for (const { id: what } of items) { const name = what.split('.').at(-1); assert.ok(shown.includes(`${id}.${name}`) || shown.includes(`"${name}"`), `${what} is in no clip`); }
  }
});
