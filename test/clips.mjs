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

/** One of several shares of all clips shows what it promises. */
export function clipsShow(share, of) {
  for (const scene of SCENES.filter((_, n) => n % of === share)) {
    const seen = watch(scene);
    for (const what of scene.shows) assert.ok(seen.has(what), `${scene.id} never shows ${what}, only ${[...seen].filter(Boolean).join(' ')}`);
  }
}
