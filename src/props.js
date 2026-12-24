import { clamp } from './raster.js';
import { isFixed, lasts, PIECES } from './catalog.js';
import { hangOn, jointFor } from './joints.js';
import { GRAVITY } from './moves.js';
import { alongWith, FLOOR } from './world.js';
import { addBit, dropProp, play, setProp, sizeOf } from './state.js';
import { FOOD } from './plans.js';
import { byDepth, ownerOf, topsOf } from './things.js';

const KEEP = 12; // dots from the end of a window that things on it keep when it gets smaller
const IN_HAND = 240;
const LIFE = { butterfly: 80, shards: 6, note: 1800, rose: 1800, leaf: 900, cup: 60 };
const DEFAULT_LIFE = 1200;
const RADIUS = { yarn: 8 };
export const MOUSE_FUEL = 22; // seconds a wound-up toy mouse runs
export const isEmptyBowl = (prop) => FOOD[prop.kind]?.bowl && prop.left <= 0;

const lifeOf = (prop) => (lasts(prop.kind) ? Infinity : prop.held ? IN_HAND : prop.left <= 0 && FOOD[prop.kind] ? prop.emptied + 5 : LIFE[prop.kind] ?? DEFAULT_LIFE);

/** Where a piece in the hand would hang if it was let go now: at a joint, or just there. */
function hangingAt(state, prop, grip, others, world) {
  const size = sizeOf(state), at = { x: state.cursor.x + (grip.dx ?? 0), y: state.cursor.y + Math.min(grip.dy ?? 0, (PIECES[prop.kind].h - 6) * size) }; // a long scratcher gets short in the hand
  return jointFor({ ...prop, high: undefined }, at, others, world, size) ?? { ...at, tie: null };
}

/** Where a piece hangs that is let go: just where it was shown. */
export const letGoAt = (state, prop, grip, others, world) => (prop.shown ? { x: prop.x, y: prop.y, high: prop.high, tie: prop.shown.tie } : hangingAt(state, prop, grip, others, world));

/** Moves one prop; returns only what changed. others are all the other props, those below it already moved. */
function movedProp(state, prop, others, tools) {
  if (prop.held) return followCursor(state, prop, tools);
  const { grip } = state;
  if (grip?.what === prop.id && grip.moved) {
    const at = isFixed(prop.kind) ? hangingAt(state, prop, grip, others, tools.world) : { x: state.cursor.x + (grip.dx ?? 0), y: state.cursor.y + (grip.dy ?? 0) };
    return { x: at.x, y: at.y, high: at.high, shown: { tie: at.tie ?? null }, on: null, tie: null, vx: 0, vy: 0, hidden: false }; // a piece shows already where it would click in
  }
  if (isFixed(prop.kind)) return hangOn(prop, others, tools.world, sizeOf(state));
  if (prop.kind === 'butterfly') return flutter(state, prop, tools);
  if (prop.on === null) return fall(state, prop, others, tools);
  const base = supportOf(state, prop, others, tools), was = { left: prop.ledgeLeft, right: prop.ledgeRight };
  const x = base && prop.on !== FLOOR && was.left !== undefined ? alongWith(prop.x, was, base, KEEP * sizeOf(state)) : prop.x;
  if (!base || (prop.on !== FLOOR && (x < base.x0 || x > base.x1))) return { on: null, vx: 0, vy: 0, hidden: false }; // nothing is under it any more
  const rides = { x, y: base.y, ledgeLeft: base.left, ledgeRight: base.right, hidden: base.isHidden(x) };
  if (prop.kind === 'yarn' && prop.vx) return { ...rides, ...rollOn(state, { ...prop, x }, base, tools) };
  if (prop.kind === 'mouse' && prop.fuel > 0) return { ...rides, ...scurry(state, { ...prop, x }, base, tools) };
  return prop.on === FLOOR ? { ...rides, x: clamp(x, 8 * sizeOf(state), tools.world.w - 8 * sizeOf(state)) } : rides;
}

/** What it stands on: the floor, a window (hidden where another window covers it) or a thing. */
function supportOf(state, prop, others, { base, ledges }) {
  if (prop.on === FLOOR) return { ...base[0], isHidden: () => false };
  const window = ledges.find((s) => s.id === prop.on);
  if (window) return { ...window, isHidden: (x) => !base.some((s) => s.id === prop.on && x >= s.x0 - 1 && x <= s.x1 + 1) };
  const owner = others.find(({ id }) => id === ownerOf(prop.on)), top = owner && topsOf(owner, sizeOf(state)).find((s) => s.id === prop.on);
  return top && { ...top, isHidden: () => owner.hidden === true };
}

function followCursor(state, prop, { dt }) {
  if (prop.kind !== 'feather') return { x: state.cursor.x, y: state.cursor.y };
  const size = sizeOf(state), step = Math.min(dt, 0.05);
  const [tx, ty] = [state.cursor.x, state.cursor.y + (state.cat.clasp === prop.id ? 42 : 30) * size]; // she pulls it down a little
  const [vx, vy] = [prop.vx * (1 - 3.2 * step) + (tx - prop.x) * 38 * step, prop.vy * (1 - 3.2 * step) + (ty - prop.y) * 60 * step];
  return { vx, vy, x: prop.x + vx * step, y: prop.y + vy * step };
}

/** Falls until something is under it: a window, another thing, or the floor. */
function fall(state, prop, others, { dt, base, world }) {
  const size = sizeOf(state), step = Math.min(dt, 0.05);
  const vy = prop.vy + GRAVITY * size * step, wanted = prop.x + prop.vx * step;
  const x = clamp(wanted, 8 * size, world.w - 8 * size), y = prop.y + vy * step;
  const vx = x === wanted ? prop.vx : -prop.vx * 0.6;
  const surfaces = [...base.filter((s) => !s.sunk), ...others.filter((other) => !other.hidden).flatMap((other) => topsOf(other, size))];
  const under = vy > 0 ? surfaces.filter((s) => (prop.y <= s.y + 1 || s.id === FLOOR) && y >= s.y && (s.id === FLOOR || (x >= s.x0 && x <= s.x1)))
    .reduce((best, s) => (!best || s.y < best.y ? s : best), undefined) : undefined;
  if (!under) return { x, y, vy, vx, angle: prop.angle + (vx * step) / (8 * size) };
  const bounce = prop.kind === 'yarn' ? 0.55 : prop.kind === 'mouse' || prop.kind === 'shrimp' ? 0.3 : 0.12;
  if (vy * bounce > 60 * size && prop.kind !== 'cup') return { x, y: under.y, vy: -vy * bounce, vx: vx * 0.8 };
  return { x, y: under.y, vy: 0, vx: prop.kind === 'yarn' ? vx : 0, on: under.id, ledgeLeft: under.left, ledgeRight: under.right, landed: true };
}

/** A ball rolls until it stops, bounces off the sides of the screen and drops off the end of a window. */
function rollOn(state, prop, base, { dt, world }) {
  const radius = RADIUS.yarn * sizeOf(state);
  const vx = Math.abs(prop.vx) < 6 ? 0 : prop.vx * Math.exp(-0.9 * dt), next = prop.x + vx * dt;
  if (prop.on !== FLOOR && (next < base.x0 || next > base.x1)) return { x: next, vx, vy: 0, on: null };
  const x = clamp(next, radius, world.w - radius);
  return { x, vx: x === next ? vx : -vx * 0.7, angle: prop.angle + (x - prop.x) / radius };
}

/** The toy mouse runs in short dashes and turns at the walls and edges. */
function scurry(state, prop, base, { dt, world, dice }) {
  const size = sizeOf(state), edge = 14 * size, [low, high] = [Math.max(0, base.x0) + edge, Math.min(world.w, base.x1) - edge];
  const heading = prop.heading ?? 1, speed = prop.t % 1.7 < 1.1 ? 74 * size : 0;
  const x = low < high ? clamp(prop.x + heading * speed * Math.min(dt, 0.1), low, high) : prop.x;
  const turn = x <= low ? 1 : x >= high ? -1 : dice.chance(dt * 0.25) ? -heading : heading;
  return { x, heading: turn, fuel: prop.fuel - dt };
}

function flutter(state, prop, { dt, base, world, dice }) {
  const size = sizeOf(state);
  if (state.clock < (prop.nose ?? 0)) {
    return { x: state.cat.x + state.cat.facing * 9 * size, y: state.cat.y - 29 * size, vx: 0, vy: 0 };
  }
  const leaving = prop.t > LIFE.butterfly - 8;
  const arrived = Math.hypot(prop.x - (prop.wx ?? prop.x), prop.y - (prop.wy ?? prop.y)) < 12 * size;
  const flower = state.props.find((other) => other.kind === 'plant' && !other.hidden);
  const next = leaving ? { wx: prop.x + 40 * size, wy: -100 } : arrived && flower && dice.chance(0.5) ? { wx: flower.x, wy: flower.y - 30 * size } : arrived ? {
    wx: clamp(state.cat.x + dice.between(-150, 150) * size, 30 * size, world.w - 30 * size), wy: base[0].y - dice.between(22, 95) * size,
  } : { wx: prop.wx, wy: prop.wy };
  const [dx, dy] = [next.wx - prop.x, next.wy - prop.y], far = Math.hypot(dx, dy) || 1;
  const step = Math.min(dt, 0.1), pull = 90 * size;
  const vx = prop.vx * (1 - 1.6 * step) + (dx / far) * pull * step;
  const vy = prop.vy * (1 - 1.6 * step) + (dy / far) * pull * step;
  return { ...next, vx, vy, x: prop.x + vx * step, y: prop.y + (vy + 26 * size * Math.sin(prop.t * 5)) * step };
}

function afterLanding(state, prop) {
  if (prop.kind === 'cup') return play(setProp(state, prop.id, { kind: 'shards', t: 0, landed: false }), 'crash', 0.6);
  const loud = { box: 0.5, parcel: 0.5, books: 0.45, tree: 0.5, tower: 0.6, house: 0.5, steps: 0.5, yarn: 0.15, towel: 0.1, cushion: 0.12 }[prop.kind] ?? 0.25;
  return play(setProp(state, prop.id, { landed: false }), 'plop', loud);
}

/** Moves everything, from the bottom up, so that a stack stays a stack. */
export function moveProps(state, tools) {
  const moved = byDepth(state.props).reduce((all, prop) => {
    const others = all.filter(({ id }) => id !== prop.id);
    const next = { ...prop, ...movedProp(state, prop, others, tools), t: prop.t + tools.dt, interest: Math.min(1, prop.interest + tools.dt / 400) };
    return all.map((item) => (item.id === prop.id ? next : item));
  }, state.props);
  const rode = moved.some((prop, n) => prop.on && state.props[n].on === prop.on && Math.abs(prop.y - state.props[n].y) + Math.abs(prop.x - state.props[n].x) > 0.1);
  return moved.reduce((next, prop) => {
    if (prop.t > lifeOf(prop)) return dropProp(next, prop.id);
    return prop.landed ? afterLanding(next, prop) : next;
  }, { ...state, props: moved, rode: rode ? state.clock : state.rode });
}

export function moveBits(state, { dt }) {
  const bits = state.bits.map((bit) => ({
    ...bit, t: bit.t + dt, x: bit.x + bit.vx * dt, y: bit.y + bit.vy * dt, vy: bit.vy + bit.pull * dt,
  }));
  return { ...state, bits: bits.filter((bit) => bit.t < bit.life) };
}

/** Small z that rises from a sleeping cat. */
export function snooze(state, { dt, dice }) {
  if (state.cat.motion !== 'sleep' || !dice.chance(dt / 3.2)) return state;
  const size = sizeOf(state);
  return addBit(state, 'zed', state.cat.x + state.cat.facing * 22 * size, state.cat.y - 26 * size, { vx: state.cat.facing * 4, vy: -11, life: 2.6 });
}
