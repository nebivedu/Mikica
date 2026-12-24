import { clamp } from './raster.js';
import { CYCLES } from './gaits.js';
import { pushed } from './motions.js';
import { faceTo, GRAVITY, launch, MARGIN, PAW } from './moves.js';
import {
  addBit, addProp, begin, bodyPoint, countedFrom, dropProp, letsGo, need, propOf, say, setMotion, setProp, sizeOf, VOICES, withCat,
} from './state.js';
import { crazyPlan, followPlan, FOOD, mouthAt, piecePlan, SNATCH, stay } from './plans.js';
import { ENOUGH_MEALS, HUNGRY } from './needs.js';

const BORED = 0.3, LOVED = 0.8; // shares below and above which she says so
const effectOf = (what, more) => ({ do: 'effect', what, ...more });
/** Adds steps right after the current one. */
const then = (state, ...steps) => ({ ...state, plan: [state.plan[0], ...steps, ...state.plan.slice(1)] });

/** Starts something else at once. What she carries falls out of her mouth. */
export function interrupt(state, doing, plan) {
  const free = state.cat.carry ? putDown(state) : state;
  return begin(free, doing, plan);
}

function putDown(state) {
  const { carry } = state.cat;
  if (!carry) return state;
  const mouth = mouthAt(state);
  return addProp(withCat(state, { carry: null }), carry, mouth.x, mouth.y, carry === 'mouse' ? { fuel: 0, interest: 0.1 } : {});
}

export function hearts(state, dice, count = 3) {
  const size = sizeOf(state);
  return Array.from({ length: count }).reduce((next) => {
    const at = bodyPoint(next, dice.between(-6, 24), dice.between(38, 48));
    return addBit(next, 'heart', at.x, at.y, { vx: dice.between(-9, 9) * size, vy: -dice.between(12, 22) * size, life: dice.between(1, 1.7) });
  }, state);
}

const CATCH = {
  yarn: (state, prey, { dice }) => then(say(setProp(state, prey.id, {
    vx: state.cat.facing * dice.between(90, 210) * sizeOf(state), vy: -dice.between(60, 170) * sizeOf(state), on: null, interest: prey.interest * 0.86,
  }), 'caught'), stay('swipe', 0.5)),
  mouse: (state, prey, { dice }) => then(say(setProp(state, prey.id, {
    heading: state.cat.facing * (dice.chance(0.6) ? 1 : -1), fuel: 14, interest: prey.interest * 0.85,
  }), 'caught'), stay('swipe', 0.6)),
  laser: (state, prey) => then(setProp(state, prey.id, { interest: prey.interest * 0.93 }), stay('swipe', 0.8), effectOf('say', { topic: 'puzzled' })),
  feather: (state, prey, { dice }) => then(setProp(state, prey.id, prey.held ? { interest: prey.interest * 0.92, vy: prey.vy + 200 }
    : { interest: prey.interest * 0.8, on: null, vx: state.cat.facing * dice.between(20, 70) * sizeOf(state), vy: -dice.between(90, 170) * sizeOf(state) }), stay('bat', 1.5)),
  butterfly: (state, prey, { dice }) => {
    const calmer = setProp(state, prey.id, { interest: prey.interest * 0.85, wx: prey.x, wy: prey.y - 90 * sizeOf(state) });
    if (!dice.chance(0.4)) return then(calmer, stay('sit', 1.2));
    return then(setProp(calmer, prey.id, { nose: state.clock + 4.2 }), stay('nose', 3.6), stay('sneeze', 0.72),
      effectOf('say', { topic: 'sneeze' }), stay('sneeze', 0.5));
  },
};

/** Things that happen in an instant inside a plan. */
export const EFFECTS = {
  bit: (state, { kind }) => {
    const at = bodyPoint(state, 14, 50);
    return addBit(state, kind, at.x, at.y, { vy: -7, life: 1.5 });
  },
  known: (state) => ({ ...state, props: state.props.map((prop) => (prop.fresh ? { ...prop, fresh: false } : prop)) }), // nothing is new any more
  say: (state, { topic }) => say(state, topic),
  /** What she needs most, or just a meow. */
  meow: (state, { asked = false }, { dice }) => {
    const wait = VOICES[state.settings.voice] ?? [600, 900], { food, fun, love } = state.needs;
    const topic = food < HUNGRY ? 'hungry' : asked ? 'meow' : fun < BORED ? 'bored' : love > LOVED && dice.chance(0.25) ? 'love' : 'meow';
    return { ...say(state, topic, asked), nextMeow: state.clock + dice.between(...wait) };
  },
  hearts: (state, { count = 3 }, { dice }) => hearts(state, dice, count),
  sparks: (state, _, { dice }) => [0, 1, 2, 3, 4].reduce((next) => {
    const at = bodyPoint(next, dice.between(-24, 24), dice.between(14, 40));
    return addBit(next, 'spark', at.x, at.y, { vy: -14, life: dice.between(0.6, 1.3) });
  }, state),
  fed: (state, { kind }, { dice }) => {
    const { joy } = FOOD[kind], meals = [...state.meals, state.clock].slice(-ENOUGH_MEALS);
    return hearts(need({ ...state, meals }, { love: joy * 0.4, fun: joy }), dice, joy > 0.09 ? 4 : 1);
  },
  refuse: (state, { id }) => ({ ...setProp(state, id, { refused: state.clock + 180 }), stuffedUntil: state.clock + 60 }),
  useUp: (state, { id }) => dropProp(need(state, { fun: 0.4 }), id),
  pickUp: (state, { kind }, { dice }) => ({ ...withCat(state, { carry: kind }), nextGift: state.clock + dice.between(2700, 6000) }),
  putDown,
  crazy: (state) => need({ ...state, doing: 'crazy', crazyUntil: state.clock + 30 }, { fun: 0.3 }),
  visitor: (state, _, { world, dice }) => addProp(state, 'butterfly', dice.chance(0.5) ? 10 : world.w - 10, world.floor - 150 * sizeOf(state)),
  cup: (state, { x, on }) => addProp(state, 'cup', x, state.cat.y, { on, ledgeLeft: state.cat.left, ledgeRight: state.cat.right }),
  catch: (state, { id }, tools) => {
    const prey = propOf(state, id);
    if (!prey) return state;
    const size = sizeOf(state);
    const missed = Math.hypot(prey.x - state.cat.x, prey.y - (state.cat.y - 14 * size)) > 42 * size;
    const played = need(state, { fun: missed ? 0.02 : 0.07, energy: -0.012 });
    return missed ? then(played, stay('land', 0.3), stay('sit', tools.dice.between(0.4, 1.5), { face: id })) : CATCH[prey.kind](played, prey, tools);
  },
};

/** Ends the current step and forgets the rest of the plan. */
const giveUp = (state) => [{ ...state, plan: state.plan.slice(0, 1) }, true];

/** Steps back from something that is right above her, as far as the screen goes. */
function backOff(state, { world, dt }) {
  const size = sizeOf(state), { cat } = state, move = 30 * size * Math.min(dt, 0.1);
  const x = clamp(cat.x - cat.facing * move, MARGIN * size, world.w - MARGIN * size);
  return x === cat.x ? null : setMotion(withCat(state, { x, phase: cat.phase - move / size / CYCLES.walk }), 'walk');
}

/** She may only take the cursor when that is allowed, nobody holds a button down and it is on her screen. */
const mayGrab = ({ settings, cursor, grip }, { world }) => settings.grab && !grip && !world.pressed
  && cursor.x > 0 && cursor.y > world.top && cursor.x < world.w && cursor.y < world.h;
const HARD_TUG = 900; // points of pulling after which she lets go

/** Where the cursor is while she plays with it, in dots from her: hugged, batted from paw to paw, pushed away. */
function toyPlace(state, t) {
  if (state.cat.on === null) return ['', 17, 26];
  if (t < 2.5) return ['kick', 11 + 2 * Math.sin(t * 31), 19 + 2 * Math.cos(t * 23)];
  if (t < 3.9) return ['bat', 20 + 7 * Math.sin(t * 13), 26 + 5 * Math.abs(Math.cos(t * 13))];
  return ['swipe', 24 + 26 * (t - 3.9), 5];
}

const GRASP = 15, REACH_UP = 46; // dots around her paws in which she gets hold of a toy, and how high they are above her feet
/** Off the floor so that her paws are at the toy when she is as high as she gets. */
function jumpAt(state, toy, { world, dice }) {
  const { cat } = state, size = sizeOf(state), rise = clamp((cat.y - toy.y) / size - REACH_UP + 6, 10, SNATCH.highest - REACH_UP + 6);
  const secs = Math.sqrt((2 * rise) / GRAVITY), facing = toy.x > cat.x ? 1 : -1;
  const x = clamp(toy.x + toy.vx * secs * 0.5, MARGIN * size, world.w - MARGIN * size) - facing * PAW * size;
  const up = withCat(state, { facing, vx: clamp((x - cat.x) / secs, -260 * size, 260 * size), vy: -Math.sqrt(2 * GRAVITY * rise) * size, on: null, low: false, aim: null, grab: null, speed: 0, motion: 'snatch', motionT: 0 });
  return { ...up, memo: { until: dice.between(0.9, 1.7) } };
}

/** She has it: from now on she hangs from it. Close to the floor she only bats it. */
function grasp(state, toy, { world }) {
  const size = sizeOf(state), low = toy.y + (SNATCH.lowest - 8) * size > world.floor;
  const had = say(need(setProp(state, toy.id, { interest: toy.interest * 0.85 }), { fun: 0.08, energy: -0.012 }), 'caught');
  if (low) return had;
  const hung = withCat(countedFrom(had, toy.x - state.cat.facing * PAW * size, toy.y), { clasp: toy.id, vx: 0, vy: 0, motion: 'hang', motionT: 0 });
  return { ...hung, memo: { until: state.memo.until, since: state.clock } };
}

const COME = { times: 4, points: 40, rests: 0.35, patience: 2.5 }; // how often she follows, dots and seconds that show where, seconds she waits for that

export const ACTS = {
  /** Called: looks up until the hand has moved away from the button, which was at from, and rests where it wants her. Then she goes there. */
  come(state, { times = COME.times, from }, tools) {
    if (state.cat.on === null) return [state, false];
    const { cursor, stepT } = state, pointed = !from || Math.hypot(cursor.x - from.x, cursor.y - from.y) > COME.points * sizeOf(state);
    if (!(pointed && cursor.still > COME.rests) && stepT < COME.patience) return [setMotion(faceTo(state, cursor.x), 'greet'), false];
    return [{ ...state, plan: [state.plan[0], ...followPlan(state, tools, times)] }, true];
  },

  /** Jumps up at a toy that somebody holds above her, and hangs from it for a moment. */
  snatch(state, step, tools) {
    const { cat, memo } = state, size = sizeOf(state), toy = propOf(state, step.id);
    if (memo?.since !== undefined) {
      if (cat.clasp && state.clock - memo.since < memo.until) return [state, false];
      return [cat.clasp ? setMotion(withCat(letsGo(state), { vx: 0, vy: 0 }), 'drop') : state, true];
    }
    if (!toy?.held) return [state, true];
    if (!memo) {
      if (cat.on === null || (cat.y - toy.y) / size > SNATCH.highest + 20) return [state, true];
      if (state.stepT < 0.15) return [setMotion(faceTo(state, toy.x), 'gather'), false];
      return [jumpAt(state, toy, tools), false];
    }
    const paws = { x: cat.x + cat.facing * PAW * size, y: cat.y - REACH_UP * size };
    if (Math.hypot(toy.x - paws.x, toy.y - paws.y) < GRASP * size) { const got = grasp(state, toy, tools); return [got, !got.cat.clasp]; }
    return [cat.motion === 'snatch' && cat.vy > 40 * size ? setMotion(state, 'leap') : state, cat.on !== null];
  },

  /** The rest of the plan is made only now, for how things are now. */
  plan: (state, _, tools) => [{ ...state, plan: [state.plan[0], ...crazyPlan(state, tools)] }, true],

  /** Jumps right at the cursor, however high it is. */
  pounce(state, _, tools) {
    const size = sizeOf(state), { cat, cursor } = state;
    if (!state.memo) {
      if (!mayGrab(state, tools) || cat.on === null) return [state, true];
      if (state.stepT < 0.15) return [setMotion(faceTo(state, cursor.x), 'gather'), false];
      const x = clamp(cursor.x, MARGIN * size, tools.world.w - MARGIN * size), rise = clamp((cat.y - cursor.y) / size - 22, 12, 420);
      const up = withCat(state, { ...launch(cat, x, cat.y, rise, size), on: null, aim: null, speed: 0, motion: 'leap', motionT: 0 });
      return [{ ...up, memo: { leapt: true } }, false];
    }
    const near = Math.hypot(cursor.x - cat.x, cursor.y - (cat.y - 24 * size)) < 34 * size;
    return [state, near || cat.on !== null];
  },

  steal(state, step, tools) {
    const size = sizeOf(state), { world, dt } = tools, t = state.stepT;
    const near = Math.hypot(state.cursor.x - state.cat.x, state.cursor.y - state.cat.y + 20 * size) < 80 * size;
    if (state.stolen ? world.pressed || state.tugged > HARD_TUG || t > step.secs : !near || !mayGrab(state, tools)) return [{ ...state, stolen: null }, true];
    const [motion, dx, dy] = toyPlace(state, t), goal = bodyPoint(state, dx, dy), from = state.stolen ?? state.cursor, f = 1 - Math.exp(-dt * 20);
    const stolen = { x: clamp(from.x + (goal.x - from.x) * f, 2, world.w - 2), y: clamp(from.y + (goal.y - from.y) * f, world.top + 2, world.h - 2) };
    const held = { ...(motion ? setMotion(state, motion) : state), stolen };
    return [state.stolen ? held : say(held, 'steal'), false];
  },

  effect: (state, step, tools) => [EFFECTS[step.what](state, step, tools), true],

  eat(state, step, tools) {
    const food = propOf(state, step.id);
    if (food?.left <= 0) return [state, true];
    if (!food || Math.abs(food.x - state.cat.x) > 40 * sizeOf(state) || food.on !== state.cat.on) return giveUp(state); // somebody took it
    const { gain, bites } = FOOD[food.kind];
    const moving = setMotion(state, food.kind === 'water' ? 'drink' : 'eat');
    if (state.clock < (state.memo?.next ?? 0)) return [moving, false];
    const left = food.left - 1 / bites < 0.01 ? 0 : food.left - 1 / bites;
    const mouth = bodyPoint(state, 23, 6);
    const fed = need(setProp(moving, food.id, { left, emptied: food.t }), { food: gain / bites });
    const messy = [0, 1].reduce((next) => addBit(next, food.kind === 'water' ? 'drop' : 'crumb', mouth.x, mouth.y,
      { vx: tools.dice.between(-40, 40), vy: -tools.dice.between(40, 90), pull: 320, life: 0.45 }), fed);
    return [{ ...messy, memo: { next: state.clock + 0.68 } }, false];
  },

  lick(state, step, tools) {
    const treat = propOf(state, step.id);
    if (!treat) return [state, true];
    const size = sizeOf(state);
    const [dx, dy] = [Math.abs(treat.x - state.cat.x) / size, (state.cat.y - treat.y) / size];
    if (dx > 36) return [state, true];
    const facing = faceTo(state, treat.x), lies = !treat.held;
    if (lies && treat.on !== state.cat.on) return [state, true];
    const back = dx < 8 ? backOff(facing, tools) : null;
    if (back) return [back, state.stepT > 3];
    if (dy > 64 || dy < -8) return [setMotion(facing, 'beg'), state.stepT > 3];
    const left = treat.left - tools.dt / 9;
    const licking = need(setProp(lies ? setMotion(facing, 'eat') : setMotion(withCat(facing, { reach: dy > 34 ? 1 : 0 }), 'lick'), treat.id, { left }), { food: tools.dt / 80, love: tools.dt / 120 });
    const happy = tools.dice.chance(tools.dt * 0.9) ? hearts(licking, tools.dice, 1) : licking;
    if (left > 0) return [happy, false];
    return [then(dropProp(happy, treat.id), stay('love', 2.4, { face: 'cursor' }), stay('groom', 4.4)), true];
  },

  inBox(state, step) {
    const box = propOf(state, step.id);
    const gone = !box || box.on !== state.cat.on || Math.abs(box.x - state.cat.x) > 20 * sizeOf(state);
    return [setMotion(state, state.stepT % 11 > 7.5 ? 'duck' : 'box'), gone || state.stepT > step.secs];
  },

  /** Curled up in her house or in a tunnel, as long as it is there. */
  den(state, step) {
    const thing = propOf(state, step.id), gone = !thing || thing.on !== state.cat.on || Math.abs(thing.x - state.cat.x) > 20 * sizeOf(state);
    if (gone) return [{ ...withCat(state, { inside: null }), plan: [state.plan[0], { do: 'stay', motion: 'shake', secs: 0.9 }, { do: 'stay', motion: 'sit', secs: 2 }] }, true];
    return [setMotion(state, 'den'), state.stepT > step.secs];
  },

  /** Goes in: from now on the front of the thing is drawn over her. */
  enter: (state, { id }) => [propOf(state, id) ? withCat(state, { inside: id }) : state, true],
  leave: (state) => [withCat(state, { inside: null }), true],

  /** The next piece of the course is planned only now, from where she really is. */
  course: (state, { ids }, tools) => {
    if (state.cat.on === null) return [state, false]; // first she lands
    const [id, ...rest] = ids, piece = propOf(state, id);
    const more = piece && !piece.hidden && piece.on !== null ? [...piecePlan(state, piece, tools), effectOf('bit', { kind: 'spark' })] : [];
    return [{ ...need(state, { fun: 0.04 }), plan: [state.plan[0], ...more, ...(rest.length ? [{ do: 'course', ids: rest }] : []), ...state.plan.slice(1)] }, true];
  },

  push(state, step) {
    const cup = state.props.find((prop) => prop.kind === 'cup');
    const size = sizeOf(state), share = pushed(state.stepT);
    if (!cup || Math.abs(cup.x - state.cat.x) > 45 * size) return giveUp(state);
    if (cup.on === null) return state.memo ? [state, true] : giveUp(state); // over it went, now she looks innocent
    const from = state.memo?.from ?? cup.x - cup.ledgeLeft; // measured from the window, which may move
    const moving = { ...setProp(setMotion(state, 'push'), cup.id, { x: cup.ledgeLeft + from + step.side * 11 * share * size }), memo: { from } };
    if (share < 0.999) return [moving, false];
    return [setProp(moving, cup.id, { on: null, vx: step.side * 26 * size, vy: 0 }), true];
  },
};
