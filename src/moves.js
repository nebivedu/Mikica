import { clamp } from './raster.js';
import { CYCLES } from './gaits.js';
import { LYING } from './motions.js';
import { HANG_DROP } from './poses.js';
import { spring } from './springs.js';
import { alongWith, FLOOR, surfaceUnder, wallBox } from './world.js';
import { adjoins } from './things.js';
import { addBit, begin, countedFrom, letsGo, play, propOf, setMotion, sizeOf, withCat } from './state.js';

/** All lengths and speeds here are in dots, so she moves the same at every size. */
export const GRAVITY = 950;
const PACE = { sneak: 15, creep: 34, walk: 32, trot: 72, run: 150, crazy: 230 };
const PUSH = { sneak: 60, creep: 90, walk: 90, trot: 220, run: 460, crazy: 950 }; // how quickly she gets faster and slower
export const MARGIN = 16; // dots she keeps from the sides of the screen
const GATHER_TIME = 0.15; // bends her knees before every jump
const PULL_TIME = 0.8, OVER_TIME = 0.7;
const RISE_TIME = 0.42;  // to get up from lying before she walks
const SKID_FROM = 22;    // dots before the goal at which she stops running and slides
const CIRCLING = 5;      // dots to each side when she treads her circle before lying down, if there is room
const BESIDE = 7;        // dots from the side of a window to the middle of a climbing cat

const FAR = 100;         // dots from which she still jumps at the side of something
const FARTHEST = 420;    // dots of her longest leap, when she is quite mad

const FALLING = [{ do: 'air' }, { do: 'stay', motion: 'land', secs: 0.36 }];

/** The surface under her; the floor goes on past the sides of the screen, where she fetches her gifts. */
export const standingOn = ({ cat }, { surfaces }) => surfaceUnder(surfaces, cat.on, cat.x) ?? (cat.on === FLOOR ? surfaces[0] : undefined);
const isHeld = (state) => state.grip?.what === 'cat' && state.grip.moved;
const loseHold = (state) => begin(setMotion(withCat(state, { on: null, aim: null, wall: null, grab: null, low: false, vx: 0, vy: 0, speed: 0 }), 'drop'), 'fall', FALLING);

/** When a window goes past the side of the screen she stays on the part that can be seen. */
function onScreen(x, { thing, left, right }, { w }, margin) {
  const [low, high] = [Math.max(margin, left + 1), Math.min(w - margin, right - 1)];
  return thing || low > high ? x : clamp(x, low, high);
}

/** Gravity, landing, and riding on windows that move. */
export function moveCat(state, tools) {
  if (isHeld(state)) return holdCat(state, tools);
  const { cat } = state;
  if (cat.clasp) return dangleFrom(state, tools);
  if (cat.wall) return cling(state, tools);
  if (cat.on === null) return fly(state, tools);
  const same = tools.surfaces.find((s) => s.id === cat.on);
  const x = same && cat.on !== FLOOR ? onScreen(alongWith(cat.x, cat, same, MARGIN * sizeOf(state)), same, tools.world, MARGIN * sizeOf(state)) : cat.x;
  const surface = surfaceUnder(tools.surfaces, cat.on, x) ?? (cat.on === FLOOR ? tools.surfaces[0] : undefined);
  if (!surface) return loseHold(state); // the window is gone
  const rode = Math.abs(surface.y - cat.y) + Math.abs(x - cat.x) > 0.1;
  return withCat(rode ? { ...state, rode: state.clock } : state, { x, y: surface.y, left: surface.left, right: surface.right, low: surface.low === true });
}

export const PAW = 15; // dots from her middle to her paws when she hangs
const TORN = 700;      // dots per second at which a toy is torn out of her paws
/** Hangs from the toy in somebody's hand, wherever it goes, until it is pulled away or her feet are on the floor. */
function dangleFrom(state, { world }) {
  const { cat } = state, size = sizeOf(state), toy = propOf(state, cat.clasp);
  const [vx, vy] = [clamp((toy?.vx ?? 0) * 0.3, -160 * size, 160 * size), 0];
  const stands = toy && toy.y + HANG_DROP * size >= world.floor;
  const outside = toy && (toy.x < 0 || toy.x > world.w); // carried on to another screen
  if (!toy?.held || stands || outside || Math.hypot(toy.vx, toy.vy) > TORN * size) return setMotion(withCat(letsGo(state), { vx, vy }), 'drop');
  return withCat(state, { x: toy.x - cat.facing * PAW * size, y: toy.y });
}

/** She hangs from the cursor by the scruff and swings like a pendulum. */
function holdCat(state, { dt }) {
  const { cursor, cat } = state, size = sizeOf(state);
  const goal = clamp(-cursor.vx * 0.0009 * cat.facing, -0.6, 0.6), [a, b, c, d] = spring(8, 0.25, dt);
  const [off, speed] = [cat.swing - goal, cat.swinging ?? 0];
  const f = 1 - Math.exp(-dt * 28); // her body follows the hand with a little delay
  const [x, y] = [cursor.x - cat.facing * 3 * size, cursor.y + 34 * size];
  return setMotion(withCat(state, {
    x: cat.x + (x - cat.x) * f, y: cat.y + (y - cat.y) * f, on: null, low: false, aim: null, vx: 0, vy: 0, speed: 0,
    swing: goal + a * off + b * speed, swinging: c * off + d * speed,
  }), 'dangle');
}

/** What she can hold on to: a scratcher, a window, or the side of the screen. */
const wallFor = ({ climbs = [], world }, id, size) => {
  const mat = climbs.find((climb) => climb.id === id);
  return mat ? { id, x: mat.x, y: mat.top, w: mat.w, h: mat.foot - mat.top, goal: mat.y, to: mat.to, over: mat.over } : wallBox(world, id, size); // what is above it may come and go, so she counts from the scratcher itself
};

/** Holds on to the side of a window, also when it moves. */
function cling(state, tools) {
  const { cat } = state, { world } = tools, size = sizeOf(state), box = wallFor(tools, cat.wall.id, size);
  if (!box) return loseHold(state);
  const edge = cat.wall.side < 0 ? box.x : box.x + box.w;
  const down = Math.min(cat.wall.down, box.h); // it may have got shorter
  const [x, y] = [edge + cat.wall.side * BESIDE * size, box.y + down];
  if (x < 0 || x > world.w || y > world.floor) return loseHold(state);
  return withCat(state, { x, y, wall: { ...cat.wall, down } });
}

function fly(state, tools) {
  const { cat } = state, size = sizeOf(state), dt = Math.min(tools.dt, 0.05);
  const vy = Math.min(cat.vy + GRAVITY * size * dt, 1400 * size);
  const y = cat.y + ((cat.vy + vy) / 2) * dt;
  const edge = MARGIN * size, raw = cat.x + cat.vx * dt;
  const x = clamp(raw, cat.grab?.wall ? 0 : edge, tools.world.w - (cat.grab?.wall ? 0 : edge));
  if (cat.grab && vy >= 0) return catchIt(withCat(state, { x, y, vy, grab: null }), cat.grab, tools);
  const reachable = tools.surfaces.filter((s) => vy > 0 && (cat.y <= s.y + 1 || s.id === FLOOR) && y >= s.y && x >= s.x0 && x <= s.x1
    && (cat.aim === null || cat.aim === s.id || s.id === FLOOR));
  const under = reachable.reduce((best, s) => (!best || s.y < best.y ? s : best), undefined);
  if (under) return touchDown(state, under, x, vy, tools);
  if (y > tools.world.h + 200 * size) return touchDown(state, tools.surfaces[0], x, vy, tools);
  const motion = cat.motion === 'drop' || cat.motion === 'snatch' ? cat.motion : 'leap';
  return setMotion(withCat(state, { x, y, vy, vx: raw === x ? cat.vx : -cat.vx * 0.3, swing: 0 }), motion);
}

/** At the top of a jump: is the edge or the side of the window she wanted still there? */
function catchIt(state, grab, tools) {
  const { cat } = state, { surfaces } = tools, size = sizeOf(state);
  if (grab.wall) {
    const box = wallFor(tools, grab.wall, size);
    const edge = box && (grab.side < 0 ? box.x : box.x + box.w) + grab.side * BESIDE * size;
    if (!box || Math.abs(edge - cat.x) > 26 * size || cat.y < (box.goal ?? box.y)) return withCat(state, { aim: null });
    return setMotion(withCat(state, { wall: { id: grab.wall, side: grab.side, down: cat.y - box.y }, vx: 0, vy: 0, facing: -grab.side }), 'climb');
  }
  const ledge = surfaceUnder(surfaces, cat.aim, cat.x);
  if (!ledge || Math.abs(cat.y - ledge.y - HANG_DROP * size) > 14 * size) return withCat(state, { aim: null });
  return holdEdge(state, ledge, cat.x, 'hang');
}

/** From now on she belongs to the edge, but her body stays where it was and is pulled up by the springs. */
function holdEdge(state, ledge, x, motion) {
  const held = withCat(countedFrom(state, x, ledge.y), { on: ledge.id, left: ledge.left, right: ledge.right, low: ledge.low === true, vx: 0, vy: 0, aim: null, wall: null, grab: null });
  return play(setMotion(held, motion), 'claw', 0.3);
}

function touchDown(state, surface, x, speed, { dice }) {
  const size = sizeOf(state), hard = clamp(speed / size / 700, 0, 1);
  const landed = withCat(state, { x, y: surface.y, vx: 0, vy: 0, on: surface.id, left: surface.left, right: surface.right, low: surface.low === true, swing: 0, swinging: 0, aim: null, grab: null, speed: 0 });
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
const halt = (state) => withCat(state, { speed: 0 });

/** Speed that carries her from where she is to (x, y), rising the given number of dots above the higher end. */
export function launch(cat, x, y, rise, size) {
  const g = GRAVITY * size;
  const apex = Math.min(cat.y, y) - rise * size;
  const vy = -Math.sqrt(2 * g * (cat.y - apex));
  return { vx: (x - cat.x) / (-vy / g + Math.sqrt((2 * (y - apex)) / g)), vy };
}

/** Where to stop: at the goal, or a gap away from it on the nearer side that has room. */
function stopAt(step, goal, cat, low, high, size) {
  if (!step.gap) return clamp(goal, low, high);
  const gap = step.gap * size, off = Math.abs(goal - cat.x);
  if (off <= gap + 1 && off >= gap * 0.7) return cat.x;
  const nearer = (a, b) => Math.abs(a - cat.x) - Math.abs(b - cat.x);
  const [best] = [goal - gap, goal + gap].filter((x) => x >= low && x <= high).sort(nearer);
  return best ?? clamp(goal + (cat.x < goal ? -gap : gap), low, high);
}

const UNHURRIED = new Set(['walk', 'trot']), DOWN = new Set([...LYING, 'groomLeg']);
function gaitOf(speed, pace, left, motion) {
  if (pace === 'sneak' || pace === 'creep') return 'sneak';
  const fast = pace === 'run' || pace === 'crazy';
  if (fast && left < SKID_FROM && (speed > 40 || motion === 'skid')) return 'skid';
  return fast && speed > 88 ? 'run' : speed > 44 ? 'trot' : 'walk';
}

/** Whether what she runs to moves on: behind that she never slides. */
function movesOn(state, { follow }) {
  if (!follow) return false;
  const prop = propOf(state, follow);
  if (follow === 'cursor' || prop?.held) return state.cursor.still < 0.3;
  return prop?.on === null || Math.abs(prop?.vx ?? 0) > 1 || prop?.fuel > 0;
}

const STROKE_TIME = 0.55; // seconds from one pull of her claws to the next
const beats = (t, dt) => Math.floor((t + dt) / STROKE_TIME) > Math.floor(t / STROKE_TIME);

/** Kinds of steps a plan is made of. Each returns [state, done]. */
export const MOVES = {
  stay(state, step, tools) {
    const aimed = step.face ? faceTo(state, goalOf(state, { follow: step.face }) ?? state.cat.x) : state;
    const how = step.nap === undefined || state.cat.nap === step.nap ? aimed : withCat(aimed, { nap: step.nap });
    const heard = step.sound && beats(state.stepT, tools.dt) ? play(how, step.sound, 0.4) : how;
    return [setMotion(heard, step.motion), state.stepT >= step.secs];
  },

  air: (state) => [state, state.cat.on !== null],

  face: (state, step) => [faceTo(state, goalOf(state, step) ?? state.cat.x), true],

  go(state, step, tools) {
    const goal = goalOf(state, step), surface = standingOn(state, tools);
    if (goal === undefined || !surface || state.stepT > (step.secs ?? 30)) return [halt(state), true];
    const size = sizeOf(state), { cat } = state, pace = cat.low ? 'creep' : step.pace ?? 'walk', dt = Math.min(tools.dt, 0.1);
    const edge = step.off ? -70 * size : Math.min(MARGIN * size, (surface.x1 - surface.x0) / 2);
    const x = stopAt(step, goal, cat, surface.x0 + edge, surface.x1 - edge, size), left = Math.abs(x - cat.x);
    if (left <= 1) return [step.gap ? faceTo(halt(state), goal) : halt(state), true];
    const facing = x > cat.x ? 1 : -1;
    if ((DOWN.has(cat.motion) && UNHURRIED.has(pace)) || (cat.motion === 'rise' && cat.motionT < RISE_TIME)) return [setMotion(halt(state), 'rise'), false];
    const ahead = 0.15 + 0.85 * clamp(state.turn * facing, 0, 1); // first she turns around, then she goes
    const speed = Math.min((cat.facing === facing ? cat.speed : 0) + PUSH[pace] * dt, PACE[pace] * ahead, Math.sqrt(2.6 * PUSH[pace] * (left / size)) + 4);
    const move = Math.min(speed * size * dt, left), gait = gaitOf(speed, pace, movesOn(state, step) ? Infinity : left / size, cat.motion);
    const moved = withCat(state, { x: cat.x + facing * move, facing, speed, phase: cat.phase + move / size / (CYCLES[gait] ?? CYCLES.run) });
    return [setMotion(moved, gait), false];
  },

  leap(state, step, tools) {
    if (state.memo) return [state, state.cat.on !== null];
    const goal = goalOf(state, step), to = step.to ?? FLOOR;
    const target = surfaceUnder(tools.surfaces, to, goal) ?? tools.surfaces.find((s) => s.id === to);
    if (!target || goal === undefined) return [state, true];
    const size = sizeOf(state), edge = Math.min(MARGIN * size, (target.x1 - target.x0) / 2);
    const x = clamp(clamp(goal, target.x0 + edge, target.x1 - edge), MARGIN * size, tools.world.w - MARGIN * size); // in the air she cannot get closer to the side of the screen
    if (Math.abs(x - state.cat.x) > FARTHEST * size) return [state, true];
    if (state.cat.on !== null && state.stepT < GATHER_TIME) return [setMotion(Math.abs(x - state.cat.x) > 6 * size ? faceTo(state, x) : state, 'gather'), false];
    const grab = step.grab && state.cat.y - target.y > (HANG_DROP + 6) * size;
    const speed = grab ? launch(state.cat, x, target.y + HANG_DROP * size, 1, size) : launch(state.cat, x, target.y, step.rise ?? 16, size);
    const facing = Math.abs(speed.vx) < 20 * size ? state.cat.facing : Math.sign(speed.vx);
    const up = withCat(state, { ...speed, facing, on: null, speed: 0, aim: target.id, grab: grab ? { edge: true } : null, motion: 'leap', motionT: 0 });
    return [{ ...play(up, 'hop', 0.3), memo: { leapt: true } }, false];
  },

  /** Hangs from the edge she has caught, then pulls herself over it. */
  pullUp(state, step) {
    if (state.cat.motion === 'overTop') return [state, state.stepT >= OVER_TIME];
    if (!['hang', 'pullUp'].includes(state.cat.motion)) return [state, true]; // she missed it
    return [setMotion(state, state.stepT < step.hang ? 'hang' : 'pullUp'), state.stepT >= step.hang + PULL_TIME];
  },

  /** Walks on from one surface to the next one that joins it, as if they were one. */
  cross(state, step, tools) {
    const here = standingOn(state, tools), next = tools.surfaces.filter((s) => s.id === step.to).find((s) => here && (s === here || adjoins(here, s, sizeOf(state))));
    if (!next) return [halt(state), true];
    const whole = { ...here, x0: Math.min(here.x0, next.x0), x1: Math.max(here.x1, next.x1) };
    const [walked, done] = MOVES.go(state, step, { ...tools, surfaces: [whole] }), { x } = walked.cat;
    const there = x >= next.x0 && x <= next.x1 && (x < here.x0 || x > here.x1 || done);
    const now = there ? withCat(walked, { on: next.id, y: next.y, left: next.left, right: next.right, low: next.low === true }) : walked;
    return [now, done || (step.pass === true && now.cat.on === next.id)];
  },

  /** Jumps onto the side of a window or a scratcher and climbs it to the top; with claw she sharpens her claws there first. */
  scale(state, step, tools) {
    const { cat } = state, size = sizeOf(state), box = wallFor(tools, step.id, size);
    if (!box) return [state, true];
    const edge = step.side < 0 ? box.x : box.x + box.w, goal = box.goal ?? box.y;
    if (!state.memo) {
      if (Math.abs(edge - cat.x) > FAR * size) return [state, true]; // it is somewhere else by now
      if (cat.on !== null && state.stepT < GATHER_TIME) return [setMotion(faceTo(state, edge), 'gather'), false];
      const y = Math.max(goal + 30 * size, Math.min(box.y + box.h - 6 * size, cat.y - 34 * size));
      const up = withCat(state, { ...launch(cat, edge + step.side * BESIDE * size, y, 1, size), on: null, speed: 0, aim: null, grab: { wall: step.id, side: step.side }, facing: -step.side, motion: 'leap', motionT: 0 });
      return [{ ...play(up, 'hop', 0.3), memo: { leapt: true } }, false];
    }
    if (!cat.wall) return [state, cat.on !== null || state.stepT > 4];
    if ((state.memo.clawed ?? 0) < (step.claw ?? 0)) {
      const clawed = state.memo.clawed ?? 0, heard = beats(clawed, tools.dt) ? play(state, 'claw', 0.4) : state;
      return [setMotion(withCat({ ...heard, memo: { ...state.memo, clawed: clawed + tools.dt } }, { phase: cat.phase + tools.dt * 1.8 }), 'climb'), false];
    }
    const speed = (step.fast ? 120 : 60) * (0.6 + 0.4 * Math.sin(state.stepT * 11)), move = speed * size * Math.min(tools.dt, 0.1);
    const down = cat.wall.down - move;
    if (box.y + down > goal + 22 * size) return [setMotion(withCat(state, { wall: { ...cat.wall, down }, phase: cat.phase + move / size / CYCLES.walk }), 'climb'), false];
    const over = box.over ?? edge - step.side * MARGIN * size, ledge = surfaceUnder(tools.surfaces, box.to === undefined ? step.id : box.to, over);
    if (ledge && cat.y > ledge.y - 12 * size) return [holdEdge(state, ledge, over, 'overTop'), true];
    return [setMotion(withCat(state, { wall: null, aim: null, facing: step.side, vx: step.side * 110 * size, vy: -190 * size }), 'leap'), true]; // nothing to stand on up there, so she pushes herself off
  },

  purr: (state, step) => [setMotion(state, step.motion), state.clock > state.petUntil],

  /** Chasing her own tail. */
  spin(state, step, tools) {
    const facing = Math.floor(state.stepT / 0.26) % 2 ? 1 : -1;
    return [setMotion(withCat(state, { facing, phase: state.cat.phase + tools.dt * 1.7 }), 'trot'), state.stepT >= step.secs];
  },

  /** A small circle around the spot on which she wants to lie, seen from the side: a little on, back, and on again to the middle. */
  circle(state, step, tools) {
    const size = sizeOf(state), { x } = state.cat, here = standingOn(state, tools), side = MARGIN * size;
    const room = Math.min(x - Math.max(here?.x0 ?? 0, side), Math.min(here?.x1 ?? Infinity, tools.world.w - side) - x) / size;
    const wide = state.memo?.wide ?? clamp(room, 0, CIRCLING), from = state.memo?.from ?? state.cat.facing, done = Math.min(1, state.stepT / step.secs), out = Math.sin(done * Math.PI * 2);
    const move = (out - (state.memo?.out ?? 0)) * wide * from, facing = Math.cos(done * Math.PI * 2) < 0 ? -from : from;
    const walked = withCat(state, { facing, x: x + move * size, phase: state.cat.phase + Math.abs(move) / CYCLES.walk });
    return [setMotion({ ...walked, memo: { from, out, wide } }, 'walk'), state.stepT >= step.secs];
  },
};
