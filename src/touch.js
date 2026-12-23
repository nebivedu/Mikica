import { clamp } from './raster.js';
import { addProp, bodyPoint, dropProp, need, play, propOf, setProp, SIZES, sizeOf, VOICES, withCat } from './state.js';
import { effect, FOOD, giftPlan, greetPlan, HELD, stay, towelPlan, walkTo, zoomies } from './plans.js';
import { hearts, interrupt } from './acts.js';
import { MOUSE_FUEL } from './props.js';
import { FLOOR } from './world.js';

const DRAG = 6;              // points the mouse moves before a click becomes a drag
const FASTEST = 1500;        // throwing speed limit
const BUSY = new Set(['held', 'fall', 'eat', 'treat', 'gift', 'pet']);
const PURR_AS = { sleep: 'purrSleep', purrSleep: 'purrSleep', loaf: 'purrLoaf', perch: 'purrLoaf', flop: 'purrFlop', belly: 'purrFlop', box: 'purrBox' };
const AFTER_PURR = new Set(['sleep', 'love', 'sit', 'box']); // petted again in one of these, she starts purring again

/** Cursor speed, how long it has been still, and drags that have begun. */
export function trackCursor(state, { world, dt }) {
  const { x, y } = world.cursor, before = state.cursor;
  const far = Math.hypot(x - before.x, y - before.y);
  const f = Math.min(1, dt * 14), step = Math.max(dt, 0.001);
  const cursor = {
    x, y, moved: far, still: far > 1.5 ? 0 : before.still + dt,
    vx: before.vx + ((x - before.x) / step - before.vx) * f, vy: before.vy + ((y - before.y) / step - before.vy) * f,
  };
  const { grip } = state;
  if (!grip || grip.moved || Math.hypot(x - grip.x, y - grip.y) < DRAG) return { ...state, cursor };
  const held = { ...state, cursor, grip: { ...grip, moved: true } };
  return grip.what === 'cat' ? play(interrupt(held, 'held', []), 'mrrp', 0.6) : held;
}

function letGo(state, { dice }) {
  const { grip, cursor } = state;
  const free = { ...state, grip: null };
  const speed = { vx: clamp(cursor.vx, -FASTEST, FASTEST), vy: clamp(cursor.vy, -FASTEST, FASTEST) };
  if (grip.what !== 'cat') return setProp(free, grip.what, { ...speed, on: null, interest: 1, ...(propOf(state, grip.what)?.kind === 'mouse' ? { fuel: MOUSE_FUEL } : {}) });
  const after = dice.pick([[stay('groom', 4.4)], [stay('sit', 2, { face: 'cursor' }), effect('meow'), stay('meow', 0.9)], [stay('bow', 2.9)]]);
  return interrupt(withCat(free, { ...speed, on: null, aim: null, motion: 'drop', motionT: 0, swing: 0 }), 'fall',
    [{ do: 'air' }, stay('land', 0.4), ...after]);
}

function tapCat(state, { dice }) {
  const taps = [...state.taps, state.clock].filter((at) => state.clock - at < 2.5);
  const tapped = { ...state, taps };
  if (state.cat.on === null) return tapped;
  if (taps.length >= 6) { // enough is enough
    const away = state.cat.x - state.cat.facing * 130 * sizeOf(state);
    return interrupt(play({ ...tapped, taps: [] }, 'mrrp'), 'offended', [stay('swipe', 0.5), { do: 'go', x: away, pace: 'trot' }, stay('groom', 6)]);
  }
  if (state.cat.motion === 'sleep') return interrupt(play(tapped, 'mrrp', 0.5), 'wake', [stay('yawn', 2), stay('sit', 5, { face: 'cursor' })]);
  if (taps.length >= 2 && state.clock - taps.at(-2) < 0.45) {
    return interrupt(play(tapped, 'chirp'), 'hop', [{ do: 'leap', x: state.cat.x, to: state.cat.on, rise: 34 }, stay('land', 0.3), stay('sit', 2, { face: 'cursor' })]);
  }
  return interrupt(tapped, 'hello', dice.pick([
    [effect('say', { sound: 'chirp' }), stay('beg', 3, { face: 'cursor' })],
    [effect('meow'), stay('meow', 0.9, { face: 'cursor' }), stay('sit', 2, { face: 'cursor' })],
    [stay('love', 2.6, { face: 'cursor' }), effect('hearts', { count: 1 })],
    [stay('rub', 2.6), effect('hearts', { count: 1 })],
  ]));
}

function tapProp(state, prop, { dice }) {
  const size = sizeOf(state), away = Math.sign(prop.x - state.cursor.x) || 1;
  if (prop.kind === 'note') return openNote(dropProp(state, prop.id), dice);
  if (prop.kind === 'rose' || prop.kind === 'leaf') return hearts(dropProp(need(state, { love: 0.03 }), prop.id), dice, 4);
  if (prop.kind === 'yarn') return setProp(state, prop.id, { vx: away * 190 * size, vy: -120 * size, on: null, interest: 1 });
  if (prop.kind === 'mouse') return play(setProp(state, prop.id, { fuel: MOUSE_FUEL, heading: away, interest: 1 }), 'squeak', 0.5);
  return state;
}

export function openNote(state, dice) {
  const { notes } = state;
  if (!notes.length) return state;
  const text = notes[state.notesRead % notes.length];
  return hearts(play({ ...state, notesRead: state.notesRead + 1, card: { text, until: state.clock + 14 } }, 'mrrp', 0.5), dice, 2);
}

/** Being stroked: the cursor moves back and forth over her. */
export function feelStrokes(state, { dt, dice }) {
  const size = sizeOf(state), { cat, cursor } = state;
  const over = Math.abs(cursor.x - cat.x - cat.facing * 4 * size) < 32 * size && cursor.y < cat.y && cursor.y > cat.y - 52 * size;
  const stroke = Math.min(400, state.stroke * Math.exp(-1.5 * dt) + (over && !state.grip ? Math.min(cursor.moved, 90) : 0));
  const felt = { ...state, stroke };
  if (stroke < 80 * size || cat.on === null) return felt;
  const again = state.doing === 'pet' && AFTER_PURR.has(cat.motion);
  if (state.doing === 'pet' && !again) return enjoy({ ...felt, petUntil: state.clock + 1.3 }, dt, dice);
  if (BUSY.has(state.doing) && !again) return felt;
  const motion = PURR_AS[cat.motion] ?? 'purrSit';
  const after = { purrSleep: [stay('sleep', 200)], purrBox: [stay('box', 12)] }[motion] ?? [stay('love', 2.4, { face: 'cursor' }), stay('sit', 3)];
  return interrupt({ ...felt, petUntil: state.clock + 1.3, petted: 0 }, 'pet', [{ do: 'purr', motion }, ...after]);
}

function enjoy(state, dt, dice) {
  const petted = state.petted + dt;
  const warm = need({ ...state, petted }, { love: dt * 0.012, fun: dt * 0.004 });
  const loved = dice.chance(dt * 1.5) ? hearts(warm, dice, 1) : warm;
  if (state.stepT === 0 || state.plan[0]?.do !== 'purr') return loved;
  if (petted > 7 && ['purrSit', 'purrLoaf'].includes(state.cat.motion) && state.cat.on === FLOOR && dice.chance(dt * 0.16)) {
    return { ...loved, plan: [{ do: 'purr', motion: 'purrFlop' }, stay('belly', 4), stay('flop', 4)], stepT: 0 };
  }
  if (petted > 16 && state.cat.motion === 'purrFlop' && dice.chance(dt * 0.12)) {
    return { ...play(loved, 'chirp'), stroke: 0, petted: 0, plan: [stay('kick', 1.6), stay('belly', 3), stay('love', 2.4)], stepT: 0 };
  }
  return loved;
}

/** Menu choices: feed.*, play.*, ask.*, size.*, voice.*, lang.*, tidy, note. */
function choose(state, id, tools) {
  const { world, dice } = tools;
  const [group, name] = String(id).split('.');
  const size = sizeOf(state);
  const x = clamp(state.cursor.x, 40 * size, world.w - 40 * size), y = clamp(state.cursor.y, world.top + 30, world.floor - 60 * size);
  const free = ['held', 'fall'].includes(state.doing) ? state : interrupt(state, 'notice', [stay(state.cat.motion === 'sleep' ? 'yawn' : 'sit', state.cat.motion === 'sleep' ? 1.6 : 0.3)]);
  if (group === 'feed' && (Object.hasOwn(FOOD, name) || name === 'churu')) return offer(free, name, x, y);
  if (group === 'play' && ['yarn', 'mouse', 'laser', 'feather', 'butterfly', 'box', 'towel', 'catnip'].includes(name)) return offer(free, name, x, y);
  if (group === 'ask' && Object.hasOwn(ASK, name)) return state.cat.on === null || state.grip ? state : interrupt(state, name, ASK[name](state, tools));
  if (group === 'size' && Object.hasOwn(SIZES, name)) return { ...state, settings: { ...state.settings, size: name } };
  if (group === 'voice' && Object.hasOwn(VOICES, name)) return { ...state, settings: { ...state.settings, voice: name }, nextMeow: state.clock + (VOICES[name]?.[0] ?? 0) };
  if (group === 'lang' && ['en', 'sl'].includes(name)) return { ...state, settings: { ...state.settings, lang: name } };
  if (group === 'note') return openNote(state, dice);
  if (group === 'tidy') return { ...state, props: [], card: null };
  return state;
}

/** One toy of a kind at a time; choosing something held by the cursor again puts it away. */
function offer(state, kind, x, y) {
  const had = state.props.some((prop) => prop.kind === kind);
  const others = { ...state, props: state.props.filter((prop) => prop.kind !== kind && !(HELD.includes(kind) && HELD.includes(prop.kind))) };
  if (had && (HELD.includes(kind) || kind === 'box' || kind === 'towel')) return others;
  const extra = kind === 'mouse' ? { fuel: MOUSE_FUEL, heading: x > state.cat.x ? 1 : -1 } : {};
  return play(addProp(others, kind, x, y, extra), 'chirp', 0.4);
}

const ASK = {
  come: (state) => greetPlan(state, state.cursor.x),
  sit: () => [stay('sit', 25, { face: 'cursor' })],
  sleep: (state) => {
    const towel = state.props.find((prop) => prop.kind === 'towel' && prop.on === FLOOR);
    return towel ? [stay('yawn', 2), ...towelPlan(state, towel, 900)] : [stay('yawn', 2), stay('knead', 3), stay('sleep', 900), stay('yawn', 2), stay('bow', 2.9)];
  },
  belly: (state) => [...walkTo(state, state.cat.x), stay('flop', 1), stay('belly', 9), stay('flop', 3)],
  zoomies: (state) => zoomies(state, 6),
  speak: () => [effect('meow'), stay('meow', 0.9, { face: 'cursor' }), stay('sit', 2, { face: 'cursor' })],
  gift: (state, tools) => giftPlan(state, tools.dice.pick(['note', 'note', 'rose']), tools),
};

export function handle(state, event, tools) {
  if (event.type === 'choose') return choose(state, event.id, tools);
  if (event.type === 'down') return state.card && !event.target ? { ...state, card: null } : { ...state, grip: event.target ? { what: event.target, x: event.x, y: event.y, moved: false } : null };
  if (event.type !== 'up' || !state.grip) return state;
  if (state.grip.moved) return letGo(state, tools);
  const { what } = state.grip, free = { ...state, grip: null }, prop = propOf(state, what);
  if (what === 'cat') return tapCat(free, tools);
  return prop ? tapProp(free, prop, tools) : free;
}

export const headAtPoint = (state) => bodyPoint(state, 10, 29);
