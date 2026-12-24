import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { bundle } from '../tools/build.mjs';

test('all of it fits into one script without a name that is used twice, and she lives in it', () => {
  const context = vm.createContext({});
  vm.runInContext(bundle(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/index.js')), context);
  const cat = context.Mikica.create({ world: { w: 1440, h: 900, floor: 830, top: 25 }, seed: 2 });
  assert.ok(cat.tick({ w: 1440, h: 900, floor: 830, top: 25 }, 0.03).sprites.length > 0);
});
