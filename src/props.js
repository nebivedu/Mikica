import { clamp } from './raster.js';
import { GRAVITY } from './moves.js';
import { FLOOR } from './world.js';
import { addBit, dropProp, play, setProp, sizeOf } from './state.js';
import { FOOD, HELD } from './plans.js';

const LIFE = { laser: 60, feather: 60, churu: 60, butterfly: 80, shards: 6, note: 1800, rose: 1800, leaf: 900, cup: 60, towel: 14400 };
const DEFAULT_LIFE = 1200;
const RADIUS = { yarn: 8 };
export const MOUSE_FUEL = 22; // seconds a wound-up toy mouse runs
export const isEmptyBowl = (prop) => FOOD[prop.kind]?.bowl && prop.left <= 0;

const lifeOf = (prop) => (prop.left <= 0 && FOOD[prop.kind] ? prop.emptied + 5 : LIFE[prop.kind] ?? DEFAULT_LIFE);

/** Moves one prop; returns only what changed. */
function movedProp(state, prop, tools) {
  if (HELD.includes(prop.kind)) return followCursor(state, prop, tools);
  if (state.grip?.what === prop.id && state.grip.moved) return { x: state.cursor.x, y: state.cursor.y + 5 * sizeOf(state), on: null, vx: 0, vy: 0 };
  if (prop.kind === 'butterfly') return flutter(state, prop, tools);
  if (prop.on === null) return fall(state, prop, tools);
  if (prop.on !== FLOOR) return ride(prop, tools);
  if (prop.kind === 'yarn') return roll(state, prop, tools);
  if (prop.kind === 'mouse' && prop.fuel > 0) return scurry(state, prop, tools);
  const edge = 8 * sizeOf(state);
  return { x: clamp(prop.x, edge, tools.world.w - edge), y: tools.surfaces[0].y };
}

/** A cup goes along with its window and falls when the window is gone. */
function ride(prop, { surfaces }) {
  const ledge = surfaces.find((s) => s.id === prop.on);
  if (!ledge) return { on: null, vx: 0, vy: 0 };
  return { x: prop.x + ledge.left - prop.ledgeLeft, y: ledge.y, ledgeLeft: ledge.left };
}

function followCursor(state, prop, { dt }) {
  if (prop.kind !== 'feather') return { x: state.cursor.x, y: state.cursor.y };
  const size = sizeOf(state), step = Math.min(dt, 0.05);
  const [tx, ty] = [state.cursor.x, state.cursor.y + 30 * size];
  const [vx, vy] = [prop.vx * (1 - 3.2 * step) + (tx - prop.x) * 38 * step, prop.vy * (1 - 3.2 * step) + (ty - prop.y) * 60 * step];
  return { vx, vy, x: prop.x + vx * step, y: prop.y + vy * step };
}

function fall(state, prop, { dt, surfaces, world }) {
  const size = sizeOf(state), step = Math.min(dt, 0.05);
  const vy = prop.vy + GRAVITY * size * step;
  const x = clamp(prop.x + prop.vx * step, 8 * size, world.w - 8 * size);
  const y = prop.y + vy * step, floor = surfaces[0].y;
  const vx = x === prop.x + prop.vx * step ? prop.vx : -prop.vx * 0.6;
  if (y < floor) return { x, y, vy, vx, angle: prop.angle + (vx * step) / (8 * size) };
  const bounce = prop.kind === 'yarn' ? 0.55 : prop.kind === 'mouse' || prop.kind === 'shrimp' ? 0.3 : 0.12;
  if (vy * bounce > 60 * size && prop.kind !== 'cup') return { x, y: floor, vy: -vy * bounce, vx: vx * 0.8 };
  return { x, y: floor, vy: 0, vx: prop.kind === 'yarn' ? vx : 0, on: FLOOR, landed: true };
}

function roll(state, prop, { dt, surfaces, world }) {
  const radius = RADIUS.yarn * sizeOf(state);
  const vx = Math.abs(prop.vx) < 6 ? 0 : prop.vx * Math.exp(-0.9 * dt);
  const next = prop.x + vx * dt, x = clamp(next, radius, world.w - radius);
  return { x, y: surfaces[0].y, vx: x === next ? vx : -vx * 0.7, angle: prop.angle + (x - prop.x) / radius };
}

/** The toy mouse runs in short dashes and turns at the walls. */
function scurry(state, prop, { dt, surfaces, world, dice }) {
  const size = sizeOf(state), edge = 14 * size;
  const heading = prop.heading ?? 1;
  const speed = prop.t % 1.7 < 1.1 ? 74 * size : 0;
  const x = clamp(prop.x + heading * speed * Math.min(dt, 0.1), edge, world.w - edge);
  const turn = x <= edge ? 1 : x >= world.w - edge ? -1 : dice.chance(dt * 0.25) ? -heading : heading;
  return { x, y: surfaces[0].y, heading: turn, fuel: prop.fuel - dt };
}

function flutter(state, prop, { dt, surfaces, world, dice }) {
  const size = sizeOf(state);
  if (state.clock < (prop.nose ?? 0)) {
    return { x: state.cat.x + state.cat.facing * 9 * size, y: state.cat.y - 29 * size, vx: 0, vy: 0 };
  }
  const leaving = prop.t > LIFE.butterfly - 8;
  const arrived = Math.hypot(prop.x - (prop.wx ?? prop.x), prop.y - (prop.wy ?? prop.y)) < 12 * size;
  const next = leaving ? { wx: prop.x + 40 * size, wy: -100 } : arrived ? {
    wx: clamp(state.cat.x + dice.between(-150, 150) * size, 30 * size, world.w - 30 * size), wy: surfaces[0].y - dice.between(22, 95) * size,
  } : { wx: prop.wx, wy: prop.wy };
  const [dx, dy] = [next.wx - prop.x, next.wy - prop.y], far = Math.hypot(dx, dy) || 1;
  const step = Math.min(dt, 0.1), pull = 90 * size;
  const vx = prop.vx * (1 - 1.6 * step) + (dx / far) * pull * step;
  const vy = prop.vy * (1 - 1.6 * step) + (dy / far) * pull * step;
  return { ...next, vx, vy, x: prop.x + vx * step, y: prop.y + (vy + 26 * size * Math.sin(prop.t * 5)) * step };
}

function afterLanding(state, prop) {
  if (prop.kind === 'cup') return play(setProp(state, prop.id, { kind: 'shards', t: 0, landed: false }), 'crash', 0.6);
  const loud = { box: 0.5, yarn: 0.15, towel: 0.1 }[prop.kind] ?? 0.25;
  return play(setProp(state, prop.id, { landed: false }), 'plop', loud);
}

export function moveProps(state, tools) {
  const props = state.props.map((prop) => ({
    ...prop, ...movedProp(state, prop, tools), t: prop.t + tools.dt, interest: Math.min(1, prop.interest + tools.dt / 400),
  }));
  return props.reduce((next, prop) => {
    if (prop.t > lifeOf(prop)) return dropProp(next, prop.id);
    return prop.landed ? afterLanding(next, prop) : next;
  }, { ...state, props });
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
