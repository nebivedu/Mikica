import { clamp } from './raster.js';
import { RUN_CYCLE, WALK_CYCLE } from './motions.js';
import { FLOOR, surfaceUnder } from './world.js';
import { addBit, begin, play, propOf, setMotion, sizeOf, withCat } from './state.js';

/** All lengths and speeds here are in dots, so she moves the same at every size. */
export const GRAVITY = 950;
const PACE = { sneak: 13, walk: 30, trot: 58, run: 120 };
export const MARGIN = 16; // dots she keeps from the sides of the screen

const FALLING = [{ do: 'air' }, { do: 'stay', motion: 'land', secs: 0.32 }];

/** The surface under her; the floor goes on past the sides of the screen, where she fetches her gifts. */
export const standingOn = ({ cat }, { surfaces }) => surfaceUnder(surfaces, cat.on, cat.x) ?? (cat.on === FLOOR ? surfaces[0] : undefined);
const isHeld = (state) => state.grip?.what === 'cat' && state.grip.moved;

/** Gravity, landing, and riding on windows that move. */
export function moveCat(state, tools) {
  if (isHeld(state)) return holdCat(state, tools);
  const { cat } = state;
  if (cat.on === null) return fly(state, tools);
  const sameWindow = tools.surfaces.find((s) => s.id === cat.on);
  const x = cat.x + (sameWindow ? sameWindow.left - cat.left : 0);
  const surface = surfaceUnder(tools.surfaces, cat.on, x) ?? (cat.on === FLOOR ? tools.surfaces[0] : undefined);
  if (surface) return withCat(state, { x, y: surface.y, left: surface.left });
  return begin(setMotion(withCat(state, { on: null, aim: null, vx: 0, vy: 0 }), 'drop'), 'fall', FALLING); // the window is gone
}

/** She hangs from the cursor by the scruff and swings a little. */
function holdCat(state, { dt }) {
  const { cursor, cat } = state;
  const size = sizeOf(state);
  const swing = cat.swing + (clamp(-cursor.vx * 0.0009 * cat.facing, -0.6, 0.6) - cat.swing) * Math.min(1, dt * 7);
  return setMotion(withCat(state, { x: cursor.x - cat.facing * 3 * size, y: cursor.y + 34 * size, on: null, aim: null, vx: 0, vy: 0, swing }), 'dangle');
}

function fly(state, tools) {
  const { cat } = state;
  const size = sizeOf(state), dt = Math.min(tools.dt, 0.05);
  const vy = Math.min(cat.vy + GRAVITY * size * dt, 1400 * size);
  const y = cat.y + ((cat.vy + vy) / 2) * dt;
  const edge = MARGIN * size;
  const raw = cat.x + cat.vx * dt;
  const x = clamp(raw, edge, tools.world.w - edge);
  const reachable = tools.surfaces.filter((s) => vy > 0 && (cat.y <= s.y + 1 || s.id === FLOOR) && y >= s.y && x >= s.x0 && x <= s.x1
    && (cat.aim === null || cat.aim === s.id || s.id === FLOOR));
  const under = reachable.reduce((best, s) => (!best || s.y < best.y ? s : best), undefined);
  if (!under) {
    if (y > tools.world.h + 200 * size) return touchDown(state, tools.surfaces[0], x, vy, tools);
    const motion = vy < 60 * size && cat.motion !== 'drop' ? 'leap' : 'drop';
    return setMotion(withCat(state, { x, y, vy, vx: raw === x ? cat.vx : -cat.vx * 0.3, swing: 0 }), motion);
  }
  return touchDown(state, under, x, vy, tools);
}

function touchDown(state, surface, x, speed, { dice }) {
  const size = sizeOf(state);
  const hard = clamp(speed / size / 700, 0, 1);
  const landed = withCat(state, { x, y: surface.y, vx: 0, vy: 0, on: surface.id, left: surface.left, swing: 0, aim: null });
  const heard = hard > 0.25 ? play(landed, 'thud', 0.25 + 0.5 * hard) : landed;
  if (hard < 0.35) return heard;
  return [-1, 1].reduce((next, side) => addBit(next, 'dust', x + side * 10 * size, surface.y - 2 * size,
    { vx: side * dice.between(14, 26), vy: -8, life: 0.5 }), heard);
}

/** Horizontal goal of a step: a place, the cursor or a prop. */
function goalOf(state, step) {
  if (step.follow === 'cursor') return state.cursor.x;
  return step.follow ? propOf(state, step.follow)?.x : step.x;
}

export const faceTo = (state, x) => (Math.abs(x - state.cat.x) < 2 ? state : withCat(state, { facing: x > state.cat.x ? 1 : -1 }));

/** Speed that carries her from where she is to (x, y), rising the given number of dots above the higher end. */
export function launch(cat, x, y, rise, size) {
  const g = GRAVITY * size;
  const apex = Math.min(cat.y, y) - rise * size;
  const vy = -Math.sqrt(2 * g * (cat.y - apex));
  return { vx: (x - cat.x) / (-vy / g + Math.sqrt((2 * (y - apex)) / g)), vy };
}

/** Kinds of steps a plan is made of. Each returns [state, done]. */
export const MOVES = {
  stay(state, step) {
    const aimed = step.face ? faceTo(state, goalOf(state, { follow: step.face }) ?? state.cat.x) : state;
    return [setMotion(aimed, step.motion), state.stepT >= step.secs];
  },

  air: (state) => [state, state.cat.on !== null],

  face: (state, step) => [faceTo(state, goalOf(state, step) ?? state.cat.x), true],

  go(state, step, tools) {
    const goal = goalOf(state, step), surface = standingOn(state, tools);
    if (goal === undefined || !surface || state.stepT > (step.secs ?? 30)) return [state, true];
    const size = sizeOf(state), { cat } = state;
    const edge = step.off ? -70 * size : Math.min(MARGIN * size, (surface.x1 - surface.x0) / 2);
    const x = clamp(goal, surface.x0 + edge, surface.x1 - edge);
    const left = Math.abs(x - cat.x) - (step.gap ?? 0) * size;
    if (left <= 1) return [step.gap ? faceTo(state, goal) : state, true];
    const pace = step.pace ?? 'walk';
    const move = Math.min(PACE[pace] * size * Math.min(tools.dt, 0.1), left);
    const running = pace === 'run' || pace === 'trot';
    const facing = x > cat.x ? 1 : -1;
    const moved = withCat(state, { x: cat.x + facing * move, facing, phase: cat.phase + move / size / (running ? RUN_CYCLE : WALK_CYCLE) });
    return [setMotion(moved, running ? 'run' : 'walk'), false];
  },

  leap(state, step, tools) {
    if (state.memo) return [state, state.cat.on !== null];
    const goal = goalOf(state, step), to = step.to ?? FLOOR;
    const target = surfaceUnder(tools.surfaces, to, goal) ?? tools.surfaces.find((s) => s.id === to);
    if (!target || goal === undefined) return [state, true];
    const size = sizeOf(state), edge = Math.min(MARGIN * size, (target.x1 - target.x0) / 2);
    const x = clamp(goal, target.x0 + edge, target.x1 - edge);
    const speed = launch(state.cat, x, target.y, step.rise ?? 16, size);
    const facing = Math.abs(speed.vx) < 5 ? state.cat.facing : Math.sign(speed.vx);
    const up = withCat(state, { ...speed, facing, on: null, aim: target.id, motion: 'leap', motionT: 0 });
    return [{ ...play(up, 'hop', 0.3), memo: { leapt: true } }, false];
  },

  purr: (state, step) => [setMotion(state, step.motion), state.clock > state.petUntil],

  /** Chasing her own tail. */
  spin(state, step, tools) {
    const facing = Math.floor(state.stepT / 0.24) % 2 ? 1 : -1;
    return [setMotion(withCat(state, { facing, phase: state.cat.phase + tools.dt * 1.7 }), 'run'), state.stepT >= step.secs];
  },
};
