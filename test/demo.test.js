import test from 'node:test';
import assert from 'node:assert/strict';
import * as Mikica from '../src/index.js';
import { SCENES } from '../demo/scenes.js';
import { clipsShow } from './clips.mjs';

test('every clip of the demo shows what it promises, part 1', () => clipsShow(0, 3));

test('the demo leaves nothing out', () => {
  const shown = JSON.stringify(SCENES);
  for (const { id, items } of Mikica.create({ world: { w: 900, h: 600 } }).panel().tabs) {
    for (const { id: what } of items) { const name = what.split('.').at(-1); assert.ok(shown.includes(`${id}.${name}`) || shown.includes(`"${name}"`), `${what} is in no clip`); }
  }
});
