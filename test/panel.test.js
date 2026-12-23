import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { buildSounds } from '../tools/sounds.mjs';
import { desk } from './help.mjs';

const world = desk();
const born = (more = {}) => { const cat = create({ world, seed: 4, ...more }); for (let n = 0; n < 90; n++) cat.tick(world, 1 / 30); return cat; };
/** Everything heard in some seconds after a choice. */
const heard = (cat, id, seconds = 12) => {
  if (id) cat.choose(id);
  return Array.from({ length: seconds * 30 }).flatMap(() => { const { sounds, purr } = cat.tick(world, 1 / 30); return purr > 0 ? [...sounds, { name: 'purr', volume: purr }] : sounds; });
};
const isVoice = ({ name }) => /^(meow|chirp|mrrp)/.test(name);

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

test('muted, nothing is heard at all, and it is remembered', () => {
  const cat = born();
  assert.ok(heard(cat, 'ask.speak').length > 0);
  cat.choose('mute');
  assert.deepEqual(heard(cat, 'ask.speak'), []);
  assert.equal(cat.panel().mute.checked, true);
  const again = born({ saved: cat.save(5), now: 6 });
  assert.equal(again.panel().mute.checked, true);
  again.choose('mute');
  assert.ok(heard(again, 'ask.speak').length > 0);
});

test('meows and other sounds are set apart from each other', () => {
  const quiet = born();
  quiet.choose('voice.off');
  const steps = heard(quiet, 'feed.fish', 20);
  assert.ok(steps.length > 0 && !steps.some(isVoice), 'only eating is heard');
  const still = born();
  still.choose('fx.none');
  const voices = heard(still, 'ask.speak').concat(heard(still, 'feed.fish', 20));
  assert.ok(voices.some(isVoice) && voices.every(isVoice), 'only her voice is heard');
});

test('every sound she makes exists, is short of clipping and has no click at its ends', () => {
  const all = buildSounds(), names = new Set();
  for (let seed = 1; seed < 5; seed++) {
    const cat = born({ seed });
    for (const id of ['feed.fish', 'feed.kibble', 'feed.water', 'play.mouse', 'play.catnip', 'ask.zoomies']) heard(cat, id, 15).forEach(({ name }) => names.add(name));
  }
  for (const name of names) assert.ok(all[name], `${name} is missing`);
  for (const [name, wav] of Object.entries(all)) {
    const samples = new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length));
    const peak = samples.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
    assert.ok(peak > 2000 && peak < 32000, `${name} peaks at ${peak}`);
    assert.ok(Math.abs(samples[0]) < 700 && Math.abs(samples.at(-1)) < 700, `${name} clicks`);
  }
});

test('a small laptop speaker can play all of it: enough lies above 150 Hz', () => {
  for (const [name, wav] of Object.entries(buildSounds())) {
    const samples = Array.from(new Int16Array(wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length))), f = Math.exp((-2 * Math.PI * 150) / wav.readUInt32LE(24));
    const passed = [0, 0].reduce((now) => { let [low, before] = [0, 0]; return now.map((v) => { low = f * (low + v - before); before = v; return low; }); }, samples);
    const strength = (all) => Math.sqrt(all.reduce((sum, v) => sum + v * v, 0));
    assert.ok(strength(passed) > 0.4 * strength(samples), `${name}: only ${Math.round((100 * strength(passed)) / strength(samples))} % is left`);
  }
});

test('things that end up in the hand tell the panel to get out of the way', () => {
  const items = born().panel().tabs.flatMap((tab) => tab.items);
  assert.deepEqual(items.filter((item) => item.hand).map(({ id }) => id).sort(), ['feed.churu', 'play.feather', 'play.laser']);
});
