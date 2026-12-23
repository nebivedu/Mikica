import { clamp } from './raster.js';
import { ALL, lasts, MOST, offers, TOPS } from './catalog.js';
import { addProp, bodyPoint, dropProp, need, play, propOf, setMotion, setProp, SIZES, sizeOf, VOICES, withCat } from './state.js';
import { bedPlan, effect, FOOD, giftPlan, greetPlan, HELD, napPlan, stay, walkTo, zoomies } from './plans.js';
import { bedOf } from './ideas.js';
import { hearts, interrupt } from './acts.js';
import { MOUSE_FUEL } from './props.js';
import { surfaceUnder } from './world.js';

const DRAG = 6;              // points the mouse moves before a click becomes a drag
const LIFT = 32;             // dots a lying cat has to be pulled up before she is picked up
const FASTEST = 1500;        // throwing speed limit
const SNAP = 14;             // dots below an edge that still count as put down on it
const BUSY = new Set(['held', 'fall', 'eat', 'treat', 'gift', 'pet', 'rub', 'crazy']);
const PURR_AS = { sleep: 'purrSleep', purrSleep: 'purrSleep', loaf: 'purrLoaf', perch: 'purrLoaf', flop: 'purrFlop', sploot: 'purrFlop', belly: 'purrFlop', box: 'purrBox', duck: 'purrBox' };
const AFTER_PURR = new Set(['sleep', 'love', 'sit', 'box', 'duck']); // petted again in one of these, she starts purring again
const LYING = new Set(['sleep', 'loaf', 'perch', 'flop', 'sploot', 'belly', 'bellyRub', 'roll', 'purrSleep', 'purrLoaf', 'purrFlop']);
const isLying = (state) => LYING.has(state.cat.motion) && state.cat.on !== null;

/** Cursor speed, how long it has been still, and drags that have begun. While she has the cursor, it is where she holds it. */
export function trackCursor(state, { world, dt }) {
  const { x, y } = state.stolen ?? world.cursor, before = state.cursor;
  const far = Math.hypot(x - before.x, y - before.y);
  const f = Math.min(1, dt * 14), step = Math.max(dt, 0.001);
  const cursor = {
    x, y, moved: far, still: far > 1.5 ? 0 : before.still + dt,
    vx: before.vx + ((x - before.x) / step - before.vx) * f, vy: before.vy + ((y - before.y) / step - before.vy) * f,
  };
  const seen = { ...state, cursor, tugged: state.stolen ? state.tugged + world.tug : 0 }, { grip } = state;
  if (!grip || grip.moved || Math.hypot(x - grip.x, y - grip.y) < DRAG) return seen;
  if (grip.what === 'cat' && (grip.rub || isLying(state))) {
    const up = grip.y - y;
    if (up < LIFT * sizeOf(state) || up < Math.abs(x - grip.x)) return { ...seen, grip: { ...grip, rub: true } }; // a hand on her belly, not under it
  }
  const prop = propOf(state, grip.what);
  const held = { ...seen, grip: { ...grip, rub: false, moved: true, ...(prop && grip.dx === undefined ? { dx: prop.x - grip.x, dy: prop.y - grip.y } : {}) } };
  return grip.what === 'cat' ? play(interrupt(held, 'held', []), 'mrrp', 0.6) : held;
}

function letGo(state, tools) {
  const { grip, cursor } = state, free = { ...state, grip: null };
  const speed = { vx: clamp(cursor.vx, -FASTEST, FASTEST), vy: clamp(cursor.vy, -FASTEST, FASTEST) };
  if (grip.what !== 'cat') return putThing(free, propOf(state, grip.what), speed, tools);
  const after = tools.dice.pick([[stay('shake', 0.9), stay('groom', 4.4)], [stay('sit', 2, { face: 'cursor' }), effect('meow'), stay('meow', 0.9)], [stay('bow', 2.9)]]);
  return interrupt(withCat(free, { ...speed, on: null, aim: null, motion: 'drop', motionT: 0 }), 'fall', [{ do: 'air' }, stay('land', 0.38), ...after]);
}

/** Lets a thing go: it flies as fast as the hand was, or settles on the edge it was put on, even if that was a little too low. */
function putThing(state, prop, speed, { surfaces }) {
  if (!prop) return state;
  const size = sizeOf(state), thrown = lasts(prop.kind) ? 0 : 1; // furniture stays where it is put, toys fly
  const calm = !thrown || Math.hypot(speed.vx, speed.vy) < 420;
  const edge = calm && surfaces.find((s) => s.thing !== prop.id && prop.y > s.y && prop.y - s.y < SNAP * size && prop.x >= s.x0 && prop.x <= s.x1);
  const flight = edge ? { vx: 0, vy: 0, y: edge.y - 1 } : { vx: speed.vx * thrown, vy: speed.vy * thrown };
  return setProp(state, prop.id, { ...flight, on: null, interest: 1, ...(prop.kind === 'mouse' ? { fuel: MOUSE_FUEL } : {}) });
}

function tapCat(state, tools) {
  const { dice } = tools, taps = [...state.taps, state.clock].filter((at) => state.clock - at < 2.5);
  const tapped = { ...state, taps };
  if (state.cat.on === null || state.doing === 'crazy') return tapped;
  if (taps.length >= 6) { // enough is enough
    const away = state.cat.x - state.cat.facing * 130 * sizeOf(state);
    return interrupt(play({ ...tapped, taps: [] }, 'mrrp'), 'offended', [stay('swipe', 0.5), { do: 'go', x: away, pace: 'trot' }, stay('tailFlick', 3), stay('groom', 5)]);
  }
  if (state.cat.motion === 'sleep') return interrupt(play(tapped, 'mrrp', 0.5), 'wake', [stay('yawn', 2), stay('sit', 5, { face: 'cursor' })]);
  if (taps.length >= 2 && state.clock - taps.at(-2) < 0.45) {
    return interrupt(play(tapped, 'chirp'), 'hop', [{ do: 'leap', x: state.cat.x, to: state.cat.on, rise: 40 }, stay('land', 0.36), stay('front', 2)]);
  }
  return interrupt(tapped, 'hello', dice.pick([
    [effect('say', { sound: 'chirp' }), stay('beg', 3, { face: 'cursor' })],
    [effect('meow'), stay('meow', 0.9, { face: 'cursor' }), stay('sit', 2, { face: 'cursor' })],
    [stay('love', 2.6, { face: 'cursor' }), effect('hearts', { count: 1 })],
    [stay('rub', 2.6), effect('hearts', { count: 1 })],
    [effect('say', { sound: 'chirp' }), stay('tilt', 3.5)],
  ]));
}

function tapProp(state, prop, { dice }) {
  const size = sizeOf(state), away = Math.sign(prop.x - state.cursor.x) || 1;
  if (prop.kind === 'note') return openNote(dropProp(state, prop.id), dice);
  if (prop.kind === 'rose' || prop.kind === 'leaf') return hearts(dropProp(need(state, { love: 0.03 }), prop.id), dice, 4);
  if (prop.kind === 'yarn') return setProp(state, prop.id, { vx: away * 190 * size, vy: -120 * size, on: null, interest: 1 });
  if (prop.kind === 'mouse') return play(setProp(state, prop.id, { fuel: MOUSE_FUEL, heading: away, interest: 1 }), 'squeak', 0.5);
  if (lasts(prop.kind)) return setProp(state, prop.id, { vy: -70 * size, on: null }); // a little hop
  return state;
}

export function openNote(state, dice) {
  const { notes } = state;
  if (!notes.length) return state;
  const text = notes[state.notesRead % notes.length];
  return hearts(play({ ...state, notesRead: state.notesRead + 1, card: { text, until: state.clock + 14 } }, 'mrrp', 0.5), dice, 2);
}

/** Being stroked: the cursor moves back and forth over her, or a hand held down rubs her belly while she lies. */
export function feelStrokes(state, tools) {
  const { dt, dice } = tools, size = sizeOf(state), { cat, cursor, grip } = state;
  if (state.stolen) return state;
  if (grip?.rub) return rubBelly(state, tools);
  const over = Math.abs(cursor.x - cat.x - cat.facing * 4 * size) < 32 * size && cursor.y < cat.y && cursor.y > cat.y - 52 * size;
  const stroke = Math.min(400, state.stroke * Math.exp(-1.5 * dt) + (over && !grip ? Math.min(cursor.moved, 90) : 0));
  const felt = { ...state, stroke };
  if (stroke < 80 * size || cat.on === null) return felt;
  const again = state.doing === 'pet' && AFTER_PURR.has(cat.motion);
  if (state.doing === 'pet' && !again) return enjoy({ ...felt, petUntil: state.clock + 1.3 }, dt, dice);
  if (BUSY.has(state.doing) && !again) return felt;
  const motion = PURR_AS[cat.motion] ?? 'purrSit';
  const after = { purrSleep: [stay('sleep', 200)], purrBox: [stay('box', 12)] }[motion] ?? [stay('love', 2.4, { face: 'cursor' }), stay('sit', 3)];
  return interrupt({ ...felt, petUntil: state.clock + 1.3, petted: 0 }, 'pet', [{ do: 'purr', motion }, ...after]);
}

const ENOUGH = [stay('belly', 2.5), stay('roll', 2.5), stay('flop', 4)];

/** She rolls onto her back for it. After a while she may hug the hand and kick, as cats do. */
function rubBelly(state, { dt, dice }) {
  const size = sizeOf(state), { cat, cursor } = state;
  if (cat.on === null) return state;
  const over = Math.abs(cursor.x - cat.x) < 44 * size && Math.abs(cursor.y - cat.y + 14 * size) < 40 * size;
  const felt = over && cursor.still < 0.5 ? { ...state, petUntil: state.clock + 1.2 } : state;
  if (state.doing !== 'rub') return interrupt({ ...felt, petUntil: state.clock + 1.2, petted: 0, stroke: 0 }, 'rub', [{ do: 'purr', motion: 'bellyRub' }, ...ENOUGH]);
  if (state.clock > felt.petUntil) return felt;
  const petted = state.petted + dt;
  const warm = need({ ...felt, petted }, { love: dt * 0.018, fun: dt * 0.006 }), loved = dice.chance(dt * 1.2) ? hearts(warm, dice, 1) : warm;
  if (cat.motion !== 'bellyRub' && cat.motion !== 'kick') return { ...loved, plan: [{ do: 'purr', motion: 'bellyRub' }, ...ENOUGH], stepT: 0, memo: null }; // still at it
  if (cat.motion === 'bellyRub' && petted > 5 && dice.chance(dt * 0.22)) return { ...play({ ...loved, petted: 1 }, 'chirp', 0.5), plan: [stay('kick', 1.5), { do: 'purr', motion: 'bellyRub' }, ...ENOUGH], stepT: 0 };
  return loved;
}

function enjoy(state, dt, dice) {
  const petted = state.petted + dt;
  const warm = need({ ...state, petted }, { love: dt * 0.012, fun: dt * 0.004 });
  const loved = dice.chance(dt * 1.5) ? hearts(warm, dice, 1) : warm;
  if (state.stepT === 0 || state.plan[0]?.do !== 'purr') return loved;
  if (petted > 7 && ['purrSit', 'purrLoaf'].includes(state.cat.motion) && dice.chance(dt * 0.16)) {
    return { ...loved, plan: [{ do: 'purr', motion: 'purrFlop' }, stay('roll', 2.5), stay('belly', 4), stay('flop', 4)], stepT: 0 };
  }
  if (petted > 16 && state.cat.motion === 'purrFlop' && dice.chance(dt * 0.12)) {
    return { ...play(loved, 'chirp'), stroke: 0, petted: 0, plan: [stay('kick', 1.6), stay('belly', 3), stay('love', 2.4)], stepT: 0 };
  }
  return loved;
}

/** Menu choices: feed.*, play.*, place.*, decor.*, ask.*, size.*, voice.*, lang.*, grab, tidy, note. */
function choose(state, id, tools) {
  const { dice } = tools, [group, name] = String(id).split('.');
  const set = (changes) => ({ ...state, settings: { ...state.settings, ...changes } });
  if (group === 'ask' && offers(group, name)) return state.cat.on === null || state.grip ? state : interrupt(state, name, ASK[name](state, tools));
  if (offers(group, name)) return offer(noticing(state), name, HELD.includes(name) || name === 'butterfly' ? atCursor(state, tools) : besideHer(state, tools));
  if (id === 'decor.clear') return { ...state, props: state.props.filter((prop) => !lasts(prop.kind)) };
  if (group === 'size' && Object.hasOwn(SIZES, name)) return set({ size: name });
  if (group === 'voice' && Object.hasOwn(VOICES, name)) return { ...set({ voice: name }), nextMeow: state.clock + (VOICES[name]?.[0] ?? 0) };
  if (group === 'lang' && ['en', 'sl'].includes(name)) return set({ lang: name });
  if (group === 'grab') return set({ grab: !state.settings.grab });
  if (group === 'note') return openNote(state, dice);
  if (group === 'tidy') return { ...state, props: state.props.filter((prop) => lasts(prop.kind)), card: null };
  return state;
}

/** She looks up from whatever she is doing. */
function noticing(state) {
  if (['held', 'fall', 'crazy'].includes(state.doing) || state.cat.on === null) return state;
  const drowsy = state.cat.motion === 'sleep';
  return interrupt(state, 'notice', [stay(drowsy ? 'yawn' : 'sit', drowsy ? 1.6 : 0.3)]);
}

function atCursor(state, { world }) {
  const size = sizeOf(state);
  return { x: clamp(state.cursor.x, 40 * size, world.w - 40 * size), y: clamp(state.cursor.y, world.top + 30, world.floor - 60 * size) };
}

/** Above a free place next to her, on the same window if she sits on one. */
function besideHer(state, { world, surfaces }) {
  const size = sizeOf(state), { cat } = state, here = surfaceUnder(surfaces, cat.on, cat.x) ?? surfaces[0];
  const [low, high] = [Math.max(24 * size, here.x0 + 14 * size), Math.min(world.w - 24 * size, here.x1 - 14 * size)];
  const [front, back] = [cat.facing, -cat.facing].map((side) => cat.x + side * 74 * size);
  const x = front > low && front < high ? front : back > low && back < high ? back : clamp(front, low, Math.max(low, high));
  return { x, y: Math.max(world.top + 24, Math.min(cat.y, world.floor) - 110 * size) };
}

const MANY = (kind) => Object.hasOwn(TOPS, kind); // these can be had several times

/** One toy of a kind at a time; choosing something held by the cursor again puts it away. */
function offer(state, kind, { x, y }, taken = false) {
  const same = state.props.filter((prop) => prop.kind === kind);
  if (MANY(kind)) {
    const tooMany = same.length >= MOST ? same[0].id : state.props.filter((prop) => lasts(prop.kind)).length >= ALL ? state.props.find((prop) => lasts(prop.kind)).id : null;
    return play(addProp(dropProp(state, tooMany), kind, x, y), 'chirp', 0.4);
  }
  const others = { ...state, props: state.props.filter((prop) => prop.kind !== kind && !(HELD.includes(kind) && HELD.includes(prop.kind))) };
  if (same.length && !taken && (HELD.includes(kind) || kind === 'box' || kind === 'towel')) return others;
  const extra = kind === 'mouse' ? { fuel: MOUSE_FUEL, heading: x > state.cat.x ? 1 : -1 } : {};
  return play(addProp(others, kind, x, y, extra), 'chirp', 0.4);
}

/** Pulled out of the panel: it is in the hand at once and falls where it is let go. */
function take(state, { id, x, y }, tools) {
  const [group, name] = String(id).split('.');
  if (group === 'ask' || !offers(group, name)) return state;
  if (HELD.includes(name) || name === 'butterfly') return choose(state, id, tools);
  const given = offer(noticing(state), name, { x, y }, true), dy = 8 * sizeOf(state);
  return { ...given, grip: { what: given.props.at(-1).id, x, y, dx: 0, dy, moved: true } };
}

const ASK = {
  come: (state, tools) => greetPlan(state, state.cursor.x, tools),
  sit: () => [stay('sit', 6, { face: 'cursor' }), stay('front', 19)],
  sleep: (state, tools) => {
    const bed = bedOf(state, tools);
    return bed ? [stay('yawn', 2), ...bedPlan(state, bed, tools, 900)] : napPlan(state, tools, 900);
  },
  belly: () => [stay('flop', 1), stay('roll', 1.6), stay('belly', 9), stay('flop', 3)],
  zoomies: (state, tools) => zoomies(state, tools, 6),
  speak: () => [effect('meow'), stay('meow', 0.9, { face: 'cursor' }), stay('sit', 2, { face: 'cursor' })],
  gift: (state, tools) => giftPlan(state, tools.dice.pick(['note', 'note', 'rose']), tools),
};

export function handle(state, event, tools) {
  if (event.type === 'choose') return choose(state, event.id, tools);
  if (event.type === 'take') return take(state, event, tools);
  if (event.type === 'down' && state.stolen) return { ...state, stolen: null, plan: state.plan.slice(1), stepT: 0, memo: null }; // a click gets the cursor back
  if (event.type === 'down') return state.card && !event.target ? { ...state, card: null } : { ...state, grip: event.target ? { what: event.target, x: event.x, y: event.y, moved: false } : null };
  if (event.type !== 'up' || !state.grip) return state;
  if (state.grip.moved) return letGo(state, tools);
  const { what, rub } = state.grip, free = { ...state, grip: null }, prop = propOf(state, what);
  if (rub) return free;
  if (what === 'cat') return tapCat(free, tools);
  return prop ? tapProp(free, prop, tools) : free;
}

export const headAtPoint = (state) => bodyPoint(state, 10, 29);
