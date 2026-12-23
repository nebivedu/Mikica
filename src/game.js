import { clamp, lerp } from './raster.js';
import { blend } from './poses.js';
import { poseOf } from './motions.js';
import { createDice } from './rng.js';
import { FLOOR, surfacesOf } from './world.js';
import { begin, sizeOf, withCat } from './state.js';
import { passTime } from './needs.js';
import { MARGIN, MOVES, moveCat } from './moves.js';
import { ACTS, interrupt } from './acts.js';
import { moveBits, moveProps, snooze } from './props.js';
import { feelStrokes, handle, headAtPoint, trackCursor } from './touch.js';
import { nextIdea } from './ideas.js';
import { greetPlan, stay } from './plans.js';

const STEPS = { ...MOVES, ...ACTS };
const TOO_LONG = 90; // seconds after which any step except resting is given up
const LONG_AWAY = 600; // seconds without the user after which she is happy to see them

/** She only leaves the screen to fetch something. Called away from that, or when a screen was unplugged, she runs back in first. */
function comeIn(state, { world }) {
  const { cat, plan } = state, edge = MARGIN * sizeOf(state), x = clamp(cat.x, edge, world.w - edge);
  if (cat.on !== FLOOR || Math.abs(x - cat.x) < 3 || plan.some((item) => item.off)) return state;
  return { ...state, plan: [{ do: 'go', x, pace: 'run', off: true }, ...plan], stepT: 0, memo: null };
}

/** Runs the current step of her plan; short ones may finish several in one go. */
function act(state, tools) {
  let now = comeIn(state, tools);
  for (let n = 0; n < 8; n++) {
    if (!now.plan.length) {
      if (now.grip?.what === 'cat' && now.grip.moved) return now;
      if (now.cat.on === null) return begin(now, 'fall', [{ do: 'air' }, stay('land', 0.32)]);
      const { name, plan } = nextIdea(now, tools);
      now = { ...begin(now, name, plan), recent: [name, ...now.recent].slice(0, 3) };
    }
    const [after, done] = STEPS[now.plan[0].do](now, now.plan[0], tools);
    const stuck = after.stepT > TOO_LONG && now.plan[0].do !== 'stay';
    if (!done && !stuck) return { ...after, stepT: after.stepT + tools.dt };
    now = { ...after, plan: after.plan.slice(1), stepT: 0, memo: null };
  }
  return now;
}

/** Notices when somebody comes back after a long time. */
function welcome(state, { world }) {
  const back = world.away < 3 && state.wasAway > LONG_AWAY;
  const seen = { ...state, wasAway: world.away < 3 ? 0 : Math.max(state.wasAway, world.away) };
  return back && state.cat.on !== null && !state.grip ? interrupt(seen, 'greet', greetPlan(seen, state.cursor.x)) : seen;
}

/** What her eyes follow: toys and food first, then a cursor that is near or moving. */
function lookAt(state, { dt }) {
  const size = sizeOf(state), head = headAtPoint(state), { cat, cursor, clock } = state;
  const lure = state.props.find((prop) => ['butterfly', 'laser', 'feather', 'churu', 'mouse', 'yarn'].includes(prop.kind) && (prop.kind !== 'yarn' || Math.abs(prop.vx) > 8));
  const near = Math.hypot(cursor.x - head.x, cursor.y - head.y) / size;
  const target = lure ?? (near < 210 || (cursor.still < 1.5 && near < 420) ? cursor : null);
  const wander = { x: 0.7 * Math.tanh(2.2 * Math.sin(0.62 * clock)), y: 0.4 * Math.sin(0.37 * clock), near: 0 };
  const aim = target ? {
    x: Math.tanh(((target.x - head.x) * cat.facing) / (70 * size)), y: Math.tanh((head.y - target.y) / (80 * size)),
    near: lure ? 0.95 : clamp(1.15 - near / 110, 0, 0.9),
  } : wander;
  const f = 1 - Math.exp(-dt * 7);
  return { ...state, look: { x: lerp(state.look.x, aim.x, f), y: lerp(state.look.y, aim.y, f), near: lerp(state.look.near, aim.near, f) } };
}

const SNAPPY = new Set(['walk', 'run', 'leap', 'kick', 'swipe', 'bat', 'scratch']);

function animate(state, { dt }) {
  const { cat } = state;
  const motionT = cat.motionT + dt;
  const goal = poseOf(cat.motion, motionT, state.clock, cat, state.look);
  const pose = blend(state.pose, goal, 1 - Math.exp(-dt * (SNAPPY.has(cat.motion) ? 22 : 11)));
  return { ...withCat(state, { motionT }), pose };
}

const CALM = new Set(['sit', 'loaf', 'perch', 'flop', 'stand', 'box', 'love', 'stareAway', 'purrLoaf', 'purrSit', 'purrFlop', 'purrBox', 'beg']);
export const FAST = 1 / 30, CALM_PACE = 1 / 12, DOZING = 1 / 8, SLOW = 1 / 4;

/** Seconds until the next picture is worth drawing. */
export function nextDelay(state) {
  const { cat, cursor, pose } = state;
  const near = Math.hypot(cursor.x - cat.x, cursor.y - cat.y + 40) < 130 * sizeOf(state) && cursor.still < 0.6;
  const things = state.props.some((prop) => prop.on === null || Math.abs(prop.vx) > 1 || prop.fuel > 0);
  if (cat.on === null || state.grip || near || things || cat.motionT < 0.5) return FAST;
  if (cat.motion === 'sleep' && pose.lid > 0.98) return state.bits.length ? DOZING : SLOW;
  if (state.bits.length) return FAST;
  return CALM.has(cat.motion) ? CALM_PACE : FAST;
}

/** One moment of Mikica's life: a new state from the old one. The old one is never changed. */
export function step(state, world, events, dt) {
  const dice = createDice(state.seed);
  const tools = { world, dice, dt, surfaces: surfacesOf(world, sizeOf(state)) };
  const start = { ...state, clock: state.clock + dt, sounds: [], card: state.card && state.clock < state.card.until ? state.card : null };
  const touched = events.reduce((now, event) => handle(now, event, tools), trackCursor(start, tools));
  const lived = [passTimeFor, moveProps, moveCat, welcome, feelStrokes, act, moveBits, snooze, lookAt, animate].reduce((now, part) => part(now, tools), touched);
  return { ...lived, seed: dice.seed() };
}

const passTimeFor = (state, { dt }) => passTime(state, dt);
