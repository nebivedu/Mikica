import test from 'node:test';
import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { nextIdea } from '../src/ideas.js';
import { createDice } from '../src/rng.js';
import { climbsOf } from '../src/climbs.js';
import { surfacesWith } from '../src/things.js';
import { ledgesOf, surfacesOf } from '../src/world.js';
import { stay } from '../src/plans.js';
import { addProp, createState, HOUR, setProp, sizeOf, writeSaved } from '../src/state.js';
import { WIDE } from '../src/spots.js';
import { NOTES } from '../src/words.js';
import { box, choose, desk, doing, DT, handAt, live, placed } from './help.mjs';

const big = box({ id: 'big', x: 0, y: 25, w: 1440, h: 805 }), under = (changes = {}) => desk({ windows: [big], cursor: { x: 700, y: 500 }, ...changes });
const with_ = (state, needs, more = {}) => ({ ...state, needs: { ...state.needs, ...needs }, ...more });
const busyHand = (state, still = 0.2) => ({ ...state, cursor: { ...state.cursor, still } });
/** What she would think of next, with many different throws of the dice. */
function ideas(state, world, count = 60) {
  const size = sizeOf(state), base = surfacesOf(world, size), ledges = ledgesOf(world, size), surfaces = surfacesWith(base, state.props, world, size);
  return Array.from({ length: count }, (_, seed) => nextIdea(state, { world, dice: createDice(seed + 1), dt: DT, base, ledges, surfaces, climbs: climbsOf(state.props, surfaces, world, size) }));
}
const onTop = (x = 700) => { const world = under(), y = surfacesOf(world, 1.5).find(({ id }) => id === 'big').y; return placed({ x, y, on: 'big', low: true, motion: 'perch' }); };

test('she does not fall asleep on the title bar of a big window, and keeps off its buttons', () => {
  const world = under(), naps = ideas(with_(onTop(), { energy: 0.1 }), world, 90).filter(({ name }) => name === 'sleep');
  assert.ok(naps.length > 5);
  for (const { plan } of naps) assert.ok(plan.slice(0, plan.findIndex(({ motion }) => motion === 'sleep')).some(({ do: how, to }) => how === 'leap' && to === 'floor'), 'she sleeps up there');
  const slept = live(with_(onTop(), { energy: 0.05 }), 400, { world, until: (s) => s.cat.motion === 'sleep' });
  assert.equal(slept.cat.on, 'floor');
  const goals = (state, names, step) => ideas(state, world, 300).filter(({ name }) => names.includes(name)).map(({ plan }) => plan.find(step)?.x).filter(Number.isFinite);
  const landing = goals(placed({ x: 100 }), ['climb'], (item) => item.do === 'leap' && item.to === 'big'), walking = goals(onTop(150), ['pace', 'sniff'], (item) => item.do === 'go');
  assert.ok(landing.length > 5 && walking.length > 5, `${landing.length} jumps, ${walking.length} walks`);
  assert.ok(Math.min(...landing, ...walking) >= 120, `she goes to ${Math.min(...landing, ...walking).toFixed(0)}, onto the buttons`);
});

test('asked to sleep on a title bar, or when the window grows under her, she sleeps somewhere else', () => {
  const asked = live(onTop(), 20, { world: under(), events: choose('ask.sleep'), until: (s) => s.cat.motion === 'sleep' });
  assert.deepEqual([asked.cat.motion, asked.cat.on], ['sleep', 'floor']);
  const small = desk({ windows: [box({ id: 'big' })], cursor: { x: 700, y: 700 } });
  const asleep = live(doing(placed({ x: 700, y: 500, on: 'big', motion: 'sleep' }), stay('sleep', 600, { nap: 1 })), 2, { world: small });
  const later = live(asleep, 25, { world: under(), until: (s) => s.cat.motion === 'sleep' && s.cat.on === 'floor' });
  assert.deepEqual([later.cat.motion, later.cat.on], ['sleep', 'floor']);
  const towel = addProp(onTop(), 'towel', 700, onTop().cat.y, { on: 'big' }), soft = live(towel, 40, { world: under(), events: choose('ask.sleep'), until: (s) => s.cat.motion === 'sleep' });
  assert.equal(live(soft, 20, { world: under() }).cat.motion, 'sleep', 'on her towel she may stay');
});

test('she does not slide behind a toy that keeps moving, but she does up to one that lies still', () => {
  const chase = (cursorX) => { const kinds = { skid: 0, all: 0 }; let s = live(placed({ x: 300 }), 0.2, { world: handAt(700, 800), events: choose('play.laser') });
    for (let n = 0; n < 40 / DT; n++) { s = live(s, DT, { world: handAt(cursorX(n * DT), 800) }); kinds.all++; if (s.cat.motion === 'skid') kinds.skid++; } return kinds.skid * DT; };
  assert.ok(chase((t) => 700 + 330 * Math.sin(t * 0.4)) < 1, 'she glides behind the laser');
  const run = []; live(doing(placed({ x: 200 }), { do: 'go', x: 900, pace: 'run' }), 8, { each: (s) => run.push(s.cat.motion) });
  assert.ok(run.includes('skid'), 'she no longer slides at all');
});

test('a click on her box while she is in it does not throw her out', () => {
  const world = desk(), start = live(addProp(placed({ x: 700 }), 'box', 700, 830), 0.2, { world }), id = start.props[0].id;
  const inside = live(doing(start, { do: 'inBox', id, secs: 20 }), 2, { world }), at = { x: 731, y: 806 };
  const after = live(inside, 1, { world: handAt(at.x, at.y), events: [{ type: 'down', target: id, ...at }, { type: 'up', ...at }] });
  assert.equal(after.plan[0].do, 'inBox');
});

test('a toy that somebody moves about is never boring', () => {
  for (const kind of ['laser', 'feather']) {
    const world = handAt(900, 760), held = live(placed(), 0.2, { world, events: choose(`play.${kind}`) }), id = held.props[0].id;
    const tired = busyHand(with_(setProp(held, id, { interest: 0.05 }), { energy: 0.5 })), hunts = ideas(tired, world, 100).filter(({ name }) => name === 'hunt').length;
    assert.ok(hunts >= 94, `${kind}: she plays ${hunts} of 100 times`);
    const left = ideas(busyHand(tired, 30), world, 100).filter(({ name }) => name === 'hunt').length;
    assert.ok(left < 60, `${kind}: held still for half a minute, still ${left} of 100`);
  }
});

test('rested she only dozes for a moment, tired she sleeps long', () => {
  const naps = (energy, more = {}) => ideas(with_(placed(), { energy }), desk({ away: 1, ...more }), 900).filter(({ name }) => name === 'sleep').map(({ plan }) => plan.find(({ motion }) => motion === 'sleep').secs);
  const [rested, tired, alone] = [naps(0.95), naps(0.1), naps(0.95, { away: 900 })];
  assert.ok(rested.length < tired.length / 4, `rested ${rested.length} naps, tired ${tired.length}`);
  const calm = naps(0.8, { away: 1 }).concat(ideas(busyHand(with_(placed(), { energy: 0.85 }), 60), desk({ away: 1 }), 3000).filter(({ name }) => name === 'sleep').map(({ plan }) => plan.find(({ motion }) => motion === 'sleep').secs));
  assert.ok(calm.length > 0 && Math.max(...calm) <= 60 + 0.2 * 1800, `${calm.length} naps of up to ${Math.max(...calm).toFixed(0)} s`);
  assert.ok(Math.max(...tired) > 400 && Math.max(...alone) > 400);
});

test('what hangs on the cursor stays there while it is used', () => {
  const world = (state, n) => handAt(700 + 200 * Math.sin(n / 20), 700), after = live(live(placed(), 0.1, { world: handAt(700, 700), events: choose('play.laser') }), 200, { world });
  assert.ok(after.props.some(({ kind, held }) => kind === 'laser' && held), 'the laser went out by itself');
});

test('on a crowded floor nothing new is put right on top of something else', () => {
  const world = desk({ w: 1280, h: 800, floor: 730 }), large = { ...placed({ y: 730 }), settings: { ...placed().settings, size: 'large' } };
  const kinds = ['cushion', 'towel', 'house', 'tree', 'tower', 'steps', 'tunnel', 'hoop', 'plant', 'fishbowl', 'books', 'parcel', 'post', 'plant', 'books'];
  const full = kinds.reduce((state, kind) => live(state, 0.7, { world, events: choose(`${{ plant: 'decor', fishbowl: 'decor', books: 'decor', parcel: 'decor' }[kind] ?? 'place'}.${kind}`) }), large);
  const xs = full.props.filter(({ kind }) => WIDE[kind]).map(({ x }) => x / sizeOf(full)).sort((a, b) => a - b), gaps = xs.slice(1).map((x, n) => x - xs[n]);
  assert.equal(xs.length, kinds.length);
  assert.ok(Math.min(...gaps) > 6, `only ${Math.min(...gaps).toFixed(1)} dots apart`);
});

test('she can be put on a window even when the hand is a little too low', () => {
  for (const [windows, id, y, off] of [[[box()], 'w', 500, 12], [[big], 'big', 60, 24]]) {
    const top = surfacesOf(desk({ windows }), 1.5).find((s) => s.id === id).y, feet = top + off;
    const carried = { ...placed({ x: 700, y: feet, on: null, motion: 'dangle' }), grip: { what: 'cat', moved: true, x: 700, y: 400 }, cursor: { x: 704, y: feet - 51, vx: 0, vy: 0, still: 1 }, pressed: true };
    const put = live(carried, 1.5, { world: handAt(704, feet - 51, windows), events: [{ type: 'up' }] });
    assert.equal(put.cat.on, id, `${off} points below the edge at ${y}`);
  }
});

test('put down on a small window she does not jump up to the big one behind it', () => {
  for (const [y, off] of [[110, -12], [110, -4], [125, -4], [135, -12], [135, 6]]) {
    const windows = [box({ id: 'small', x: 500, y, w: 400, h: 300 }), big], feet = y + off;
    const carried = { ...placed({ x: 700, y: feet, on: null, motion: 'dangle' }), grip: { what: 'cat', moved: true, x: 700, y: 400 }, cursor: { x: 704, y: feet - 51, vx: 0, vy: 0, still: 1 }, pressed: true };
    assert.equal(live(carried, 1.5, { world: handAt(704, feet - 51, windows), events: [{ type: 'up' }] }).cat.on, 'small', `feet ${off} from the edge at ${y}`);
  }
});

test('while somebody types her steps and thuds are quieter', () => {
  const loudest = (still) => {
    const cat = create({ world: desk({ away: 0 }), seed: 4 }); let most = 0;
    for (let n = 0; n < 60 / DT; n++) {
      const moving = still ? 0 : 8 * Math.sin(n / 3);
      if (n === 1200) cat.choose('feed.kibble');
      for (const { name, volume } of cat.tick({ ...desk({ away: 0 }), cursor: { x: 700 + moving, y: 100 } }, DT).sounds) if (n > 1200 && !/^(meow|chirp|mrrp)/.test(name)) most = Math.max(most, volume); // her voice stays as it is
    }
    return most;
  };
  const [typing, there] = [loudest(true), loudest(false)];
  assert.ok(there > 0.1 && typing < there * 0.6, `typing ${typing.toFixed(2)}, else ${there.toFixed(2)}`);
});

test('after a night without her she says hello when the app starts again', () => {
  const now = 1.7e9, saved = writeSaved(placed(), now - 14 * HOUR); // seconds
  const back = createState({ seed: 5, saved, now, world: desk({ away: 0 }) });
  live(back, 20, { world: desk({ away: 0 }), until: (s) => s.doing === 'greet' });
  const soon = createState({ seed: 5, saved: writeSaved(placed(), now - 60), now, world: desk({ away: 0 }) });
  let greeted = false; live(soon, 10, { world: desk({ away: 0 }), each: (s) => { greeted ||= s.doing === 'greet'; } });
  assert.ok(!greeted, 'after a minute there is nothing to greet');
});

test('the box stays until it is put away, and she tries a new one at once', () => {
  const world = desk({ away: 0 }), boxed = live(placed(), 2, { world, events: choose('play.box') });
  const old = live(setProp(boxed, boxed.props[0].id, { t: 1500 }), 3, { world });
  assert.equal(old.props.filter(({ kind }) => kind === 'box').length, 1);
  const names = ideas(with_(boxed, {}, { recent: [] }), world, 80).map(({ name }) => name);
  assert.ok(names.every((name) => name === 'box' || name === 'meow'), [...new Set(names)].join());
  const boxes = (state) => ideas(state, world, 200).filter(({ name }) => name === 'box').length;
  assert.ok(boxes(with_(boxed, {}, { recent: ['box'] })) < 40, 'she jumps right back into it');
  const back = live(createState({ seed: 5, saved: writeSaved(boxed, 1.7e9), now: 1.7e9 + 100, world }), 1.5, { world });
  assert.ok(boxes(with_(back, {}, { recent: [] })) < 160, 'after a restart the old box counts as new');
});

test('undo never brings a second towel or box', () => {
  for (const [kind, page] of [['towel', 'place'], ['box', 'play']]) {
    const events = [`${page}.${kind}`, `away.${kind}`, `${page}.${kind}`, 'undo'];
    const after = events.reduce((state, id) => live(state, 0.5, { events: choose(id) }), placed());
    assert.equal(after.props.filter((prop) => prop.kind === kind).length, 1, `${kind}: ${after.props.map((prop) => prop.kind)}`);
  }
});

test('she has enough to say for many weeks, in both languages', () => {
  assert.equal(NOTES.en.length, NOTES.sl.length);
  for (const notes of Object.values(NOTES)) {
    assert.ok(notes.length >= 40 && new Set(notes).size === notes.length);
    for (const note of notes) assert.ok(note.length <= 90 && /[.!?]$/.test(note), note);
  }
});
