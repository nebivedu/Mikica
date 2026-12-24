import { clamp } from './raster.js';
import { ALL, IN_AIR, isFixed, lasts } from './catalog.js';
import { HANG_DROP, STAND } from './poses.js';
import { STILL } from './springs.js';
import { FLOOR } from './world.js';
import { jointFor, leadsTo, onWindow } from './joints.js';
import { canHang, packTie, readHigh, readTie } from './ties.js';

/** Points per dot. On a Retina screen every half point is one real pixel, so all of these stay sharp. */
export const SIZES = Object.freeze({ small: 1, medium: 1.5, large: 2 });
export const VOICES = Object.freeze({ off: null, quiet: [900, 2100], normal: [240, 600], chatty: [50, 150] }); // seconds between meows
export const LOUDNESS = Object.freeze({ none: 0, soft: 0.4, full: 0.85 }); // of everything that is not her voice
const FRESH = Object.freeze({ food: 0.75, energy: 0.8, fun: 0.6, love: 0.6 });
export const HOUR = 3600;

const share = (value, fallback) => (Number.isFinite(value) ? clamp(value, 0, 1) : fallback);

const readThings = (things) => (Array.isArray(things) ? things : [])
  .map((item, n) => ({ ...item, n })).filter((item) => lasts(item.kind) && Number.isFinite(item.x) && Number.isFinite(item.y)).slice(0, ALL)
  .map(({ kind, x, y, high, n, tie, tied }) => ({ kind, x, y, high: readHigh(high, kind), n, tie: readTie(tie, kind), tied: tied === true })); // n is its place in the save, by which others name it

/** Reads what was saved last time; anything damaged or missing falls back to a fresh start. */
export function readSaved(saved, now) {
  let data = {};
  try {
    data = (typeof saved === 'string' ? JSON.parse(saved) : saved) ?? {};
  } catch {
    data = {}; // a damaged save must never keep her from appearing
  }
  const hours = Number.isFinite(data.at) && Number.isFinite(now) ? clamp((now - data.at) / HOUR, 0, 48) : 0;
  const old = data.needs ?? {};
  return {
    needs: {
      food: Math.max(0.25, share(old.food, FRESH.food) - hours * 0.08),
      energy: Math.min(1, share(old.energy, FRESH.energy) + hours * 0.3),
      fun: Math.max(0.2, share(old.fun, FRESH.fun) - hours * 0.05),
      love: Math.max(0.3, share(old.love, FRESH.love) - hours * 0.02),
    },
    settings: {
      size: Object.hasOwn(SIZES, data.settings?.size) ? data.settings.size : 'medium',
      voice: Object.hasOwn(VOICES, data.settings?.voice) ? data.settings.voice : 'normal',
      lang: data.settings?.lang === 'sl' ? 'sl' : 'en',
      fx: Object.hasOwn(LOUDNESS, data.settings?.fx) ? data.settings.fx : { off: 'none', quiet: 'soft' }[data.settings?.voice] ?? 'full', // once there was one setting for everything
      mute: data.settings?.mute === true,
      grab: data.settings?.grab !== false,
      met: data.settings?.met === true, // somebody has read who she is
      drops: data.settings?.drops === true, // and knows how to put down what hangs on the cursor
    },
    things: readThings(data.things),
    notesRead: Number.isInteger(data.notesRead) && data.notesRead >= 0 ? data.notesRead : 0,
    hoursAway: hours,
  };
}

export function writeSaved(state, now) {
  const kept = state.props.filter(({ kind }) => lasts(kind)), ids = kept.map(({ id }) => id);
  const things = kept.map(({ kind, x, y, high, tie }) => ({ kind, x: Math.round(x), y: Math.round(y), ...(high ? { high } : {}), ...(tie ? { tie: packTie(tie, ids) } : {}) }));
  return JSON.stringify({ at: now, needs: state.needs, settings: state.settings, notesRead: state.notesRead, things });
}

export function createState({ seed = 1, saved, now, lang, world, notes = [] }) {
  const known = readSaved(saved, now);
  const settings = lang ? { ...known.settings, lang } : known.settings;
  const born = {
    seed, settings, needs: known.needs, notesRead: known.notesRead, notes,
    clock: 0, count: 0,
    cat: {
      x: world.w * 0.7, y: world.top - 40, vx: 0, vy: 0, speed: 0, facing: -1, on: null, aim: FLOOR, grab: null, wall: null, left: 0,
      motion: 'drop', motionT: 0, phase: 0, swing: 0, swinging: 0, reach: 0, nap: 0, carry: null, inside: null, low: false, clasp: null,
    },
    pose: STAND, flow: STILL, stir: 0, turn: -1, look: { x: 0, y: 0, near: 0 },
    plan: [], stepT: 0, memo: null, doing: 'arrive',
    props: [], bits: [], card: null, grip: null, sounds: [], bin: null,
    pressed: false, meals: [], stuffedUntil: 0, strokedFor: 0,
    stroke: 0, petUntil: 0, petted: 0, taps: [], stolen: null, tugged: 0, crazyUntil: 0, rode: -9,
    cursor: { x: world.cursor.x, y: world.cursor.y, vx: 0, vy: 0, still: 0 },
    wasAway: known.hoursAway * HOUR, nextMeow: 60, nextGift: 1500, recent: [],
  };
  return bringBack(born, known.things, world);
}

const LONG_KNOWN = 60; // seconds; after a restart nothing is new to her

/** Her things come back a hair above where they stood and settle on whatever is there now; pieces hang on what they hung on. */
function bringBack(state, things, world) {
  const back = things.reduce((next, { kind, x, y, high }) => addProp(next, kind, clamp(x, 0, world.w), isFixed(kind) ? y : clamp(y, world.top + 20, world.floor) - 2, isFixed(kind) ? { on: IN_AIR, high } : { t: LONG_KNOWN }), state);
  const ids = new Map(things.map(({ n }, at) => [n, back.props[at].id]));
  return things.reduce((next, { tie, tied }, at) => tieAgain(next, back.props[at].id, tie && !onWindow(tie) ? { ...tie, to: ids.get(tie.to) } : tie, tied, world), back);
}

/** A window is looked for from now on, see hangOn. Older saves only say that a piece hung on something. */
function tieAgain(state, id, tie, tied, world) {
  const prop = propOf(state, id), others = state.props.filter((other) => other !== prop);
  if (!tie) return tied && isFixed(prop.kind) ? setProp(state, id, jointFor(prop, prop, others, world, sizeOf(state), 3) ?? {}) : state;
  const other = propOf(state, tie.to);
  return onWindow(tie) || (other && other !== prop && canHang(prop.kind, tie.how, other.kind) && !leadsTo(other.tie, id, state.props)) ? setProp(state, id, { tie }) : state;
}

export const sizeOf = (state) => SIZES[state.settings.size];
export const withCat = (state, changes) => ({ ...state, cat: { ...state.cat, ...changes } });
/** Where there is little room above her she makes herself small: what she does instead of anything tall. */
const SMALL = {
  sit: 'perch', listen: 'perch', beg: 'perch', stareAway: 'perch', lookUp: 'perch', tailFlick: 'perch', front: 'loaf', tilt: 'loaf', stand: 'loaf', love: 'loaf', meow: 'loaf', greet: 'loaf',
  yawn: 'loaf', knead: 'loaf', shake: 'loaf', arch: 'loaf', lickLips: 'loaf', rub: 'flop', bow: 'sploot', stretch: 'sploot', groom: 'groomLeg', groomChest: 'groomLeg', groomSide: 'groomLeg', scratch: 'groomLeg',
  purrSit: 'purrLoaf', chatter: 'stalk', bat: 'swipe', walk: 'sneak', trot: 'sneak', run: 'sneak', skid: 'sneak',
};
export const setMotion = (state, wanted) => {
  const motion = state.cat.low ? SMALL[wanted] ?? wanted : wanted;
  return state.cat.motion === motion ? state : withCat(state, { motion, motionT: 0 });
};
const LEVELS = ['hipY', 'chestY', 'nfY', 'ffY', 'nhY', 'fhY', 'tailFloor'], WIDTHS = ['hipX', 'chestX', 'nfX', 'ffX', 'nhX', 'fhX'];
/** From now on she is counted from another point, but her body stays where it is; the springs pull it along. */
export function countedFrom(state, x, y) {
  const { cat, pose } = state, size = sizeOf(state), moved = { ...pose };
  const [dx, dy] = [((cat.x - x) / size) * cat.facing, (cat.y - y) / size];
  for (const key of LEVELS) moved[key] = pose[key] - dy;
  for (const key of WIDTHS) moved[key] = pose[key] + dx;
  return { ...withCat(state, { x, y }), pose: moved };
}
/** Hanging she is counted from her paws; when she lets go, from her feet again. */
export const letsGo = (state) => (state.cat.clasp ? withCat(countedFrom(state, state.cat.x, state.cat.y + HANG_DROP * sizeOf(state)), { clasp: null }) : state);
/** Starts a new plan. Whoever hangs on the side of a window or on a toy lets go of it, and whoever is inside something comes out. */
export const begin = (before, doing, plan) => {
  const state = letsGo(before), { cat } = state, hangs = cat.wall || cat.grab;
  return { ...state, doing, plan, stepT: 0, memo: null, cat: hangs || cat.inside ? { ...cat, inside: null, ...(hangs ? { wall: null, grab: null, aim: null } : {}) } : cat };
};
export const play = (state, name, volume = 1) => ({ ...state, sounds: [...state.sounds, { name, volume }] });
export const propOf = (state, id) => state.props.find((prop) => prop.id === id);
export const setProp = (state, id, changes) => ({ ...state, props: state.props.map((prop) => (prop.id === id ? { ...prop, ...changes } : prop)) });
export const dropProp = (state, id) => ({ ...state, props: state.props.filter((prop) => prop.id !== id) });

export function need(state, changes) {
  const needs = { ...state.needs };
  for (const [name, by] of Object.entries(changes)) needs[name] = clamp(needs[name] + by, 0, 1);
  return { ...state, needs };
}

export function addProp(state, kind, x, y, extra = {}) {
  const prop = { id: `${kind}-${state.count}`, kind, x, y, vx: 0, vy: 0, on: null, t: 0, angle: 0, left: 1, interest: 1, ...extra };
  return { ...state, count: state.count + 1, props: [...state.props, prop] };
}

/** Little things that float or fly for a moment: hearts, zeds, crumbs. */
export function addBit(state, kind, x, y, { vx = 0, vy = -22, pull = 0, life = 1.4 } = {}) {
  const bit = { id: `bit-${state.count}`, kind, x, y, vx, vy, pull, life, t: 0 };
  return { ...state, count: state.count + 1, bits: [...state.bits, bit].slice(-24) };
}

/** Point on her body in screen points; dx and dy in dots, dx towards where she faces, dy up. It turns around with her. */
export function bodyPoint(state, dx, dy) {
  const size = sizeOf(state);
  return { x: state.cat.x + Math.sin((state.turn * Math.PI) / 2) * dx * size, y: state.cat.y - dy * size };
}
