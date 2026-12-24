import { clamp, lerp } from './raster.js';
import { follow } from './springs.js';
import { poseOf } from './motions.js';
import { createDice, scatter } from './rng.js';
import { FLOOR, ledgesOf, surfacesOf } from './world.js';
import { withoutAside } from './aside.js';
import { surfacesWith } from './things.js';
import { climbsOf } from './climbs.js';
import { isSlipping, slipThrough } from './hidden.js';
import { begin, sizeOf, withCat } from './state.js';
import { passTime } from './needs.js';
import { MARGIN, MOVES, moveCat } from './moves.js';
import { ACTS, interrupt } from './acts.js';
import { moveBits, moveProps } from './props.js';
import { feelStrokes, handle, headAtPoint, trackCursor } from './touch.js';
import { makeWay, nextIdea } from './ideas.js';
import { greetPlan, stay } from './plans.js';
import { bubbleRests, talk } from './talk.js';

const STEPS = { ...MOVES, ...ACTS };
const TOO_LONG = 90; // seconds after which any step except resting is given up
const LONG_AWAY = 600; // seconds without the user after which she is happy to see them

/** The first picture of anything new comes right after its beginning, however long the pause before it was. */
const fromStart = (dt) => Math.min(dt, FAST);

/** She only leaves the screen to fetch something. Called away from that, or when a screen was unplugged, she runs back in first. */
function comeIn(state, { world }) {
  const { cat, plan } = state, edge = MARGIN * sizeOf(state), x = clamp(cat.x, edge, world.w - edge);
  if (cat.on !== FLOOR || Math.abs(x - cat.x) < 3 || plan.some((item) => item.off)) return state;
  return { ...state, plan: [{ do: 'go', x, pace: 'run', off: true }, ...plan], stepT: 0, memo: null };
}

/** Runs the current step of her plan; short ones may finish several in one go. */
function act(state, tools) {
  let now = makeWay(comeIn(state, tools), tools);
  for (let n = 0; n < 8; n++) {
    if (!now.plan.length) {
      if (now.grip?.what === 'cat' && now.grip.moved) return now;
      if (now.cat.on === null) return begin(now, 'fall', [{ do: 'air' }, stay('land', 0.36)]);
      const { name, plan } = nextIdea(now, tools);
      now = { ...begin(now, name, plan), recent: [name, ...now.recent].slice(0, 3) };
    }
    const [after, done] = STEPS[now.plan[0].do](now, now.plan[0], tools);
    const stuck = after.stepT > TOO_LONG && now.plan[0].do !== 'stay';
    if (!done && !stuck) return { ...after, stepT: after.stepT + (after.stepT ? tools.dt : fromStart(tools.dt)) };
    now = { ...after, plan: after.plan.slice(1), stepT: 0, memo: null };
  }
  return now;
}

/** Notices when somebody comes back after a long time. */
function welcome(state, tools) {
  const { world } = tools;
  const back = world.away < 3 && state.wasAway > LONG_AWAY;
  const seen = { ...state, wasAway: world.away < 3 && state.cat.on !== null ? 0 : Math.max(state.wasAway, world.away) };
  return back && state.cat.on !== null && !state.grip ? interrupt(seen, 'greet', greetPlan(seen, tools, 'back')) : seen;
}

/** Looks somewhere for a while, then quickly somewhere else, as cats do. */
function glance(clock) {
  const n = Math.floor(clock / 2.3);
  return { x: 1.5 * scatter(n) - 0.75, y: 0.9 * scatter(n + 0.37) - 0.4, near: 0 };
}

/** What her eyes follow: toys and food first, then a cursor that is near or moving. */
function lookAt(state, { dt }) {
  const size = sizeOf(state), head = headAtPoint(state), { cat, cursor, clock } = state;
  const lure = state.stolen ?? state.props.find((prop) => ['butterfly', 'laser', 'feather', 'churu', 'mouse', 'yarn'].includes(prop.kind) && (prop.kind !== 'yarn' || Math.abs(prop.vx) > 8) && (!['feather', 'churu'].includes(prop.kind) || prop.held || prop.on === null));
  const near = Math.hypot(cursor.x - head.x, cursor.y - head.y) / size;
  const target = lure ?? (near < 210 || (cursor.still < 1.5 && near < 420) ? cursor : null);
  const aim = target ? {
    x: Math.tanh(((target.x - head.x) * cat.facing) / (70 * size)), y: Math.tanh((head.y - target.y) / (80 * size)),
    near: lure ? 0.95 : clamp(1.15 - near / 110, 0, 0.9),
  } : glance(clock);
  const f = 1 - Math.exp(-dt * 9), wild = clock < state.crazyUntil && state.doing === 'crazy';
  return { ...state, look: { x: lerp(state.look.x, aim.x, f), y: lerp(state.look.y, aim.y, f), near: lerp(state.look.near, wild ? 1 : aim.near, f) } };
}

const TURN_TIME = { run: 0.15, trot: 0.2, leap: 0.14 };

/** Turns her around when she wants to face the other way, and lets the springs carry her into the pose of the moment. */
function animate(state, { dt }) {
  const { cat } = state, passed = cat.motionT ? dt : fromStart(dt), motionT = cat.motionT + passed;
  const step = (2 * Math.min(dt, LIVELY)) / (state.doing === 'crazy' ? 0.13 : TURN_TIME[cat.motion] ?? 0.28);
  const turn = cat.on === null && cat.motion === 'dangle' ? cat.facing : clamp(state.turn + cat.facing * step, -1, 1);
  const goal = poseOf(cat.motion, motionT, state.clock, { ...cat, size: sizeOf(state) }, state.look);
  return { ...withCat(state, { motionT }), turn, ...follow(state.pose, state.flow, goal, cat.motion, motionT, passed) };
}

export const FAST = 1 / 60, LIVELY = 1 / 30, CALM_PACE = 1 / 8, DOZING = 1 / 10, SLOW = 1 / 4;
const FLUTTER = 1 / 20; // often enough for a butterfly while she sleeps
const BEGINNING = 0.25; // seconds in which a new movement is followed closely, however gently it begins
const BARELY = 0.4; // dots anything may move between two pictures

/** Whether a thing moves quickly. What hangs from a hand that rests does not. */
const isQuick = ({ cursor }) => ({ kind, held, on, vx, vy, fuel }) => (held ? cursor.still < 0.3 || Math.abs(vx) + Math.abs(vy) > 4 : kind !== 'butterfly' && (on === null || Math.abs(vx) > 1 || fuel > 0));

/** Seconds until the next picture is worth drawing: often while she moves, rarely while she hardly does. */
export function nextDelay(state) {
  const { cat, cursor, pose } = state;
  const things = state.props.some(isQuick(state)), butterfly = state.props.some(({ kind }) => kind === 'butterfly'), asleep = cat.motion === 'sleep';
  if (cat.on === null || isSlipping(state) || state.grip || state.stolen || things || Math.abs(state.turn) < 1 || state.clock - state.rode < 0.4) return FAST;
  const near = Math.hypot(cursor.x - cat.x, cursor.y - cat.y + 40) < 130 * sizeOf(state) && cursor.still < 0.6;
  const lively = near || cat.motionT < BEGINNING || (!asleep && (butterfly || state.bits.length));
  const longest = lively ? LIVELY : butterfly ? FLUTTER : asleep && pose.lid > 0.98 ? (state.bits.length ? DOZING : SLOW) : CALM_PACE;
  const words = bubbleRests(state); // while her bubble comes or goes it fades smoothly
  return clamp(Math.min(BARELY / Math.max(state.stir, 0.01), words || LIVELY), FAST, Math.min(longest, Math.max(words, LIVELY)));
}

const passTimeFor = (state, { dt }) => passTime(state, dt);
/** She only holds the cursor while she is playing with it. */
const giveBack = (state) => (state.stolen && state.plan[0]?.do !== 'steal' ? { ...state, stolen: null } : state);
const living = [moveCat, welcome, feelStrokes, act, giveBack, slipThrough, moveBits, lookAt, animate, talk];

/** One moment of Mikica's life: a new state from the old one. The old one is never changed. */
export function step(before, desktop, events, dt) {
  const [state, world] = withoutAside(before, desktop), dice = createDice(state.seed), size = sizeOf(state);
  const base = surfacesOf(world, size), ledges = ledgesOf(world, size);
  const toolsFor = ({ props }) => {
    const surfaces = surfacesWith(base, props, world, size);
    return { world, dice, dt, base, ledges, surfaces, climbs: climbsOf(props, surfaces, world, size) };
  };
  const first = toolsFor(state);
  const start = { ...state, clock: state.clock + dt, card: state.card && state.clock < state.card.until ? state.card : null };
  const waiting = state.asked && state.cat.on !== null && !state.grip ? [{ type: 'choose', id: state.asked.id }] : [];
  const touched = [...waiting, ...events].reduce((now, event) => handle(now, event, first), trackCursor(start, first));
  const moved = moveProps(passTimeFor(touched, first), first), tools = toolsFor(moved);
  return { ...living.reduce((now, part) => part(now, tools), moved), seed: dice.seed() };
}
