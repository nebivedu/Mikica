import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { desk } from './help.mjs';

test('no page of the panel has more than nine things, because that is what fits, and every thing has a picture', () => {
  const cat = create({ world: desk(), seed: 3 });
  for (const { id, items } of cat.panel().tabs) {
    assert.ok(items.length > 0 && items.length <= 9, `${id} has ${items.length}`);
    for (const { art } of items) assert.ok(cat.picture(art), `${id}: ${art}`);
  }
});

test('the hints are short enough for two lines next to a button', () => {
  for (const lang of ['en', 'sl']) {
    const cat = create({ world: desk(), seed: 3, lang });
    for (const { id, hint } of cat.panel().tabs) assert.ok(hint.length <= 82, `${lang} ${id}: ${hint.length}`);
  }
});

test('the menu names her, the panel does so only once', () => {
  const cat = create({ world: desk(), seed: 3 }), { name, mood } = cat.panel();
  assert.equal(cat.menu()[0].title, `${name} ${mood}`);
  assert.ok(!mood.includes(name));
});
