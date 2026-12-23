import { clamp } from './raster.js';
import { pushed, WALK_CYCLE } from './motions.js';
import { faceTo, MARGIN } from './moves.js';
import { FLOOR } from './world.js';
import {
  addBit, addProp, begin, bodyPoint, dropProp, need, play, propOf, setMotion, setProp, sizeOf, VOICES, withCat,
} from './state.js';
import { FOOD, mouthAt, stay } from './plans.js';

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
  yarn: (state, prey, { dice }) => then(play(setProp(state, prey.id, {
    vx: state.cat.facing * dice.between(90, 210) * sizeOf(state), vy: -dice.between(60, 170) * sizeOf(state), on: null, interest: prey.interest * 0.86,
  }), 'plop', 0.2), stay('swipe', 0.5)),
  mouse: (state, prey, { dice }) => then(play(setProp(state, prey.id, {
    heading: state.cat.facing * (dice.chance(0.6) ? 1 : -1), fuel: 14, interest: prey.interest * 0.85,
  }), 'squeak', 0.5), stay('swipe', 0.6)),
  laser: (state, prey) => then(setProp(state, prey.id, { interest: prey.interest * 0.93 }), stay('swipe', 0.8), { do: 'effect', what: 'bit', kind: 'puzzled' }),
  feather: (state, prey) => then(setProp(state, prey.id, { interest: prey.interest * 0.92, vy: prey.vy + 200 }), stay('bat', 1.5)),
  butterfly: (state, prey, { dice }) => {
    const calmer = setProp(state, prey.id, { interest: prey.interest * 0.85, wx: prey.x, wy: prey.y - 90 * sizeOf(state) });
    if (!dice.chance(0.4)) return then(calmer, stay('sit', 1.2));
    return then(setProp(calmer, prey.id, { nose: state.clock + 4.2 }), stay('nose', 3.6), stay('sneeze', 0.72),
      { do: 'effect', what: 'say', sound: 'sneeze' }, stay('sneeze', 0.5));
  },
};

/** Things that happen in an instant inside a plan. */
export const EFFECTS = {
  bit: (state, { kind }) => {
    const at = bodyPoint(state, 14, 50);
    return addBit(state, kind, at.x, at.y, { vy: -7, life: 1.5 });
  },
  say: (state, { sound }) => play(state, sound, 0.7),
  meow: (state, _, { dice }) => {
    const wait = VOICES[state.settings.voice] ?? [600, 900];
    return { ...play(state, dice.pick(['meow1', 'meow2', 'meow3'])), nextMeow: state.clock + dice.between(...wait) };
  },
  hearts: (state, { count = 3 }, { dice }) => hearts(state, dice, count),
  sparks: (state, _, { dice }) => [0, 1, 2, 3, 4].reduce((next) => {
    const at = bodyPoint(next, dice.between(-24, 24), dice.between(14, 40));
    return addBit(next, 'spark', at.x, at.y, { vy: -14, life: dice.between(0.6, 1.3) });
  }, state),
  fed: (state, { kind }, { dice }) => {
    const { joy } = FOOD[kind];
    return hearts(need(state, { love: joy * 0.4, fun: joy }), dice, joy > 0.09 ? 4 : 1);
  },
  refuse: (state, { id }) => setProp(state, id, { refused: state.clock + 400 }),
  useUp: (state, { id }) => dropProp(need(state, { fun: 0.4 }), id),
  pickUp: (state, { kind }, { dice }) => ({ ...withCat(state, { carry: kind }), nextGift: state.clock + dice.between(2700, 6000) }),
  putDown,
  visitor: (state, _, { world, dice }) => addProp(state, 'butterfly', dice.chance(0.5) ? 10 : world.w - 10, world.floor - 150 * sizeOf(state)),
  cup: (state, { x, on }) => addProp(state, 'cup', x, state.cat.y, { on, ledgeLeft: state.cat.left }),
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
  return x === cat.x ? null : setMotion(withCat(state, { x, phase: cat.phase - move / size / WALK_CYCLE }), 'walk');
}

export const ACTS = {
  effect: (state, step, tools) => [EFFECTS[step.what](state, step, tools), true],

  eat(state, step, tools) {
    const food = propOf(state, step.id);
    if (food?.left <= 0) return [state, true];
    if (!food || Math.abs(food.x - state.cat.x) > 40 * sizeOf(state) || food.on !== FLOOR) return giveUp(state); // somebody took it
    const { gain, bites, sound } = FOOD[food.kind];
    const moving = setMotion(state, food.kind === 'water' ? 'drink' : 'eat');
    if (state.clock < (state.memo?.next ?? 0)) return [moving, false];
    const left = food.left - 1 / bites < 0.01 ? 0 : food.left - 1 / bites;
    const mouth = bodyPoint(state, 23, 6);
    const fed = need(setProp(moving, food.id, { left, emptied: food.t }), { food: gain / bites });
    const messy = [0, 1].reduce((next) => addBit(next, food.kind === 'water' ? 'drop' : 'crumb', mouth.x, mouth.y,
      { vx: tools.dice.between(-40, 40), vy: -tools.dice.between(40, 90), pull: 320, life: 0.45 }), fed);
    return [{ ...play(messy, sound, 0.4), memo: { next: state.clock + 0.68 } }, false];
  },

  lick(state, step, tools) {
    const treat = propOf(state, step.id);
    if (!treat) return [state, true];
    const size = sizeOf(state);
    const [dx, dy] = [Math.abs(treat.x - state.cat.x) / size, (state.cat.y - treat.y) / size];
    if (dx > 36) return [state, true];
    const facing = faceTo(state, treat.x);
    const back = dx < 8 ? backOff(facing, tools) : null;
    if (back) return [back, state.stepT > 3];
    if (dy > 64 || dy < -8) return [setMotion(facing, 'beg'), state.stepT > 3];
    const left = treat.left - tools.dt / 9;
    const licking = need(setProp(setMotion(withCat(facing, { reach: dy > 34 ? 1 : 0 }), 'lick'), treat.id, { left }), { food: tools.dt / 80, love: tools.dt / 120 });
    const happy = tools.dice.chance(tools.dt * 0.9) ? hearts(licking, tools.dice, 1) : licking;
    const heard = tools.dice.chance(tools.dt * 1.6) ? play(happy, 'lap', 0.35) : happy;
    if (left > 0) return [heard, false];
    return [then(dropProp(heard, treat.id), stay('love', 2.4, { face: 'cursor' }), stay('groom', 4.4)), true];
  },

  inBox(state, step) {
    const box = propOf(state, step.id);
    const gone = !box || box.on !== FLOOR || Math.abs(box.x - state.cat.x) > 20 * sizeOf(state);
    return [setMotion(state, 'box'), gone || state.stepT > step.secs];
  },

  push(state, step) {
    const cup = state.props.find((prop) => prop.kind === 'cup' && prop.on !== null);
    const size = sizeOf(state), share = pushed(state.stepT);
    if (!cup || Math.abs(cup.x - state.cat.x) > 45 * size) return giveUp(state);
    const from = state.memo?.from ?? cup.x - cup.ledgeLeft; // measured from the window, which may move
    const moving = { ...setProp(setMotion(state, 'push'), cup.id, { x: cup.ledgeLeft + from + step.side * 11 * share * size }), memo: { from } };
    if (share < 0.999) return [moving, false];
    return [setProp(moving, cup.id, { on: null, vx: step.side * 26 * size, vy: 0 }), true];
  },
};
