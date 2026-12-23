import { FLOOR, wallsOf } from './world.js';
import { bodyPoint, sizeOf } from './state.js';
import { FULL } from './needs.js';
import { standingOn } from './moves.js';
import { routeTo } from './route.js';
import { surfaceBelow } from './things.js';
import { NAP_COUNT } from './motions.js';

export const stay = (motion, secs, more = {}) => ({ do: 'stay', motion, secs, ...more });
export const effect = (what, more = {}) => ({ do: 'effect', what, ...more });
const go = (x, pace = 'walk', more = {}) => ({ do: 'go', x, pace, ...more });
const chase = (id, gap, pace, more = {}) => ({ do: 'go', follow: id, gap, pace, ...more });

/** What each food gives her; bites is how long it lasts, joy how much she loves it. */
export const FOOD = Object.freeze({
  fish: { gain: 0.32, joy: 0.12, bites: 6, sound: 'munch' },
  chicken: { gain: 0.34, joy: 0.1, bites: 6, sound: 'munch' },
  shrimp: { gain: 0.16, joy: 0.14, bites: 4, sound: 'munch' },
  kibble: { gain: 0.4, joy: 0.04, bites: 7, sound: 'crunch', bowl: true },
  water: { gain: 0.02, joy: 0.03, bites: 9, sound: 'lap', bowl: true },
});
export const HELD = Object.freeze(['laser', 'feather', 'churu']); // follow the cursor
export const PREY = Object.freeze(['yarn', 'mouse', 'laser', 'feather', 'butterfly']);

/** Steps to the surface a thing stands on, near it. */
const reach = (state, tools, prop, pace) => routeTo(state, tools, prop.on ?? FLOOR, prop.x, pace);
export const walkTo = (state, tools, x, pace = 'walk', more = {}) => [...routeTo(state, tools, FLOOR, x), go(x, pace, more)];
/** Walks in a small circle, treads the place soft and sleeps in one of her ways. */
const settle = (state, { dice }, secs) => [
  { do: 'spin', slow: true, secs: 1.86, from: state.cat.facing }, stay('knead', dice.between(2.5, 6)), stay('sleep', secs, { nap: Math.floor(dice.between(0, NAP_COUNT)) }),
];
const wakeUp = (dice) => [stay('yawn', 2), stay('bow', 2.9), ...(dice.chance(0.6) ? [stay('stretch', 2.1)] : [])];
export const napPlan = (state, tools, secs) => [stay('yawn', 2), ...settle(state, tools, secs), ...wakeUp(tools.dice)];

const WASHES = ['groom', 'groomChest', 'groomSide', 'groomLeg'];
export const washPlan = ({ dice }, times) => Array.from({ length: times }, () => stay(dice.pick(WASHES), dice.between(3.2, 5)));

export function eatPlan(state, food, tools) {
  const near = [...reach(state, tools, food, 'trot'), chase(food.id, FOOD[food.kind].bowl ? 24 : 27, state.needs.food < 0.5 ? 'run' : 'trot')];
  if (state.needs.food >= FULL && food.kind !== 'water') {
    return [...near, stay('sniff', 1.1, { face: food.id }), effect('bit', { kind: 'puzzled' }), stay('swipe', 1.6, { face: food.id }),
      effect('refuse', { id: food.id }), go(state.cat.x)];
  }
  return [...near, stay('sniff', 0.5, { face: food.id }), { do: 'eat', id: food.id }, effect('fed', { kind: food.kind }), stay('lickLips', 1.8), ...washPlan(tools, 1)];
}

/** Being hand fed from a tube of churu that hangs on the cursor. */
export function lickPlan(state, treat, tools) {
  const below = surfaceBelow(tools.surfaces, treat.x, treat.y, 64 * sizeOf(state));
  return [...routeTo(state, tools, below.id, treat.x), chase(treat.id, 19, 'run', { secs: 3 }), { do: 'lick', id: treat.id }];
}

export function huntPlan(state, prey, tools) {
  const { dice, surfaces } = tools, size = sizeOf(state);
  const below = prey.on ? { id: prey.on } : surfaceBelow(surfaces, prey.x, prey.y, 110 * size);
  const way = routeTo(state, tools, below.id, prey.x, 'run'), ground = surfaces.find((s) => s.id === below.id)?.y ?? state.cat.y;
  const high = (ground - prey.y) / size, far = way.length ? 99 : Math.abs(prey.x - state.cat.x) / size;
  const run = far > 58 ? [chase(prey.id, 62, 'run', { secs: 3 }), ...(dice.chance(0.5) ? [chase(prey.id, 48, 'sneak', { secs: 1.5 })] : [])] : [];
  if (high > 150) return [...way, ...run, ...(prey.kind === 'butterfly' ? [stay('chatter', 2.4, { face: prey.id })] : []), stay('beg', dice.between(1, 2.2), { face: prey.id })];
  return [
    ...way, ...run, stay('stalk', dice.between(0.5, 1.3), { face: prey.id }),
    { do: 'leap', follow: prey.id, to: below.id, rise: Math.max(9, Math.min(120, high - 14)) }, effect('catch', { id: prey.id }),
  ];
}

export function boxPlan(state, box, tools) {
  const { dice } = tools, size = sizeOf(state), to = box.on;
  return [
    ...reach(state, tools, box, 'trot'), chase(box.id, 50, 'trot'), stay('sniff', 1.2, { face: box.id }), stay('stalk', 0.6, { face: box.id }),
    { do: 'leap', follow: box.id, to, rise: 30 }, { do: 'inBox', id: box.id, secs: dice.between(16, 42) },
    { do: 'leap', x: box.x + (dice.chance(0.5) ? 55 : -55) * size, to, rise: 30 }, stay('land', 0.36), ...(dice.chance(0.4) ? [stay('shake', 0.9)] : []),
  ];
}

/** Treads her towel or cushion until it is just right, then curls up in the middle. */
export function bedPlan(state, bed, tools, secs) {
  const on = bed.kind === 'towel' ? bed.on : tools.surfaces.filter((s) => s.thing === bed.id).at(-1)?.id;
  if (!on) return [stay('sit', 1)];
  return [...routeTo(state, tools, on, bed.x), bed.kind === 'towel' ? { do: 'go', follow: bed.id, pace: 'walk' } : go(bed.x), ...settle(state, tools, secs), ...wakeUp(tools.dice)];
}

/** What she does with the things that stand around. */
const ENJOY = {
  cushion: (state, thing, tools) => bedPlan(state, thing, tools, tools.dice.between(60, 240)),
  tree(state, thing, tools) {
    if (tools.dice.chance(0.55)) return [...reach(state, tools, thing, 'trot'), chase(thing.id, 19, 'trot'), stay('claw', tools.dice.between(2.5, 4.5), { face: thing.id, sound: 'claw' }), stay('shake', 0.9)];
    return [...bedPlan(state, thing, tools, tools.dice.between(40, 200))];
  },
  plant: (state, thing, tools) => [...reach(state, tools, thing, 'walk'), chase(thing.id, 25, 'walk'), stay('sniff', 2.6, { face: thing.id }),
    ...(tools.dice.chance(0.4) ? [stay('sneeze', 0.72), effect('say', { sound: 'sneeze' }), stay('sneeze', 0.5), stay('shake', 0.9)] : [effect('hearts', { count: 1 }), stay('love', 2.4)])],
  fishbowl: (state, thing, tools) => [...reach(state, tools, thing, 'trot'), chase(thing.id, 26, 'sneak'), stay('tailFlick', tools.dice.between(3, 7), { face: thing.id }),
    stay('chatter', 2.2, { face: thing.id }), stay('swipe', 1.5, { face: thing.id }), stay('sit', 3, { face: thing.id })],
  books: (state, thing, tools) => [...routeTo(state, tools, thing.id, thing.x), stay('sit', 1.5), stay('loaf', tools.dice.between(8, 25))],
  parcel: (state, thing, tools) => [...routeTo(state, tools, thing.id, thing.x), stay('sniff', 1), stay('front', tools.dice.between(6, 16))],
};
export const enjoyPlan = (state, thing, tools) => ENJOY[thing.kind](state, thing, tools);

/** Runs back and forth where she is, or on the floor when there is not enough room up there. */
export function zoomies(state, tools, laps, pace = 'run') {
  const size = sizeOf(state), swing = 210 * size, here = standingOn(state, tools);
  const wide = here && here.x1 - here.x0 > 260 * size, x = state.cat.x;
  const runs = Array.from({ length: laps }, (_, n) => go(x + (n % 2 ? -1 : 1) * state.cat.facing * swing, pace, { secs: 4 }));
  return [stay('arch', 0.5), effect('say', { sound: 'chirp' }), ...(wide ? [] : routeTo(state, tools, FLOOR, x)), ...runs, stay('sploot', 5)];
}

/** Up the side of a window and along its top, then off the other end. */
export function scalePlan(state, tools, wall, fast = false) {
  const size = sizeOf(state), box = tools.world.windows.find(({ id }) => id === wall.id);
  const edge = box ? (wall.side < 0 ? box.x : box.x + box.w) : tools.world.w;
  const pace = fast ? 'crazy' : 'trot';
  return [
    ...routeTo(state, tools, FLOOR, edge, pace), go(edge + wall.side * 30 * size, pace), { do: 'face', x: edge }, ...(fast ? [] : [stay('lookUp', 1)]),
    { do: 'scale', id: wall.id, side: wall.side, fast }, { do: 'pullUp', hang: fast ? 0.15 : 0.6 },
  ];
}

const nextTo = (state, x, on) => ({ ...state, cat: { ...state.cat, x, on } });

/** Catnip: races about, up the sides of windows and off again, and in the end she steals the cursor. */
export function crazyPlan(state, tools) {
  const { dice, world, surfaces } = tools, size = sizeOf(state), walls = wallsOf(world, surfaces, size);
  const first = dice.pick(walls), others = walls.filter((wall) => wall.id !== first.id), second = others.length ? dice.pick(others) : null;
  const over = (from, wall) => {
    const box = world.windows.find(({ id }) => id === wall.id), far = box ? (wall.side < 0 ? box.x + box.w : box.x) : world.w - 90 * size;
    const top = box ? [go(far + wall.side * 22 * size, 'crazy'), { do: 'leap', x: far - wall.side * 60 * size, to: FLOOR, rise: 26 }] : [{ do: 'air' }];
    return [...scalePlan(from, tools, wall, true), ...top, stay('land', 0.3)];
  };
  const x = Math.max(60 * size, Math.min(world.w - 60 * size, state.cat.x));
  return [
    effect('crazy'), stay('arch', 0.6), effect('say', { sound: 'chirp' }), ...over(state, first), effect('sparks'),
    ...(second ? over(nextTo(state, x, FLOOR), second) : [go(world.w * 0.2, 'crazy', { secs: 3 }), go(world.w * 0.75, 'crazy', { secs: 3 })]),
    { do: 'spin', secs: 1.6 }, effect('sparks'), ...stealPlan(),
    stay('roll', 2.5), stay('sploot', 6), ...washPlan(tools, 1),
  ];
}

/** Catches the cursor itself and plays with it for a few seconds. */
const stealPlan = () => [
  chase('cursor', 34, 'crazy', { secs: 3 }), stay('stalk', 0.7, { face: 'cursor' }), { do: 'pounce' }, { do: 'steal', secs: 4.6 },
];

export const catnipPlan = (state, catnip, tools) => [
  ...reach(state, tools, catnip, 'trot'), chase(catnip.id, 20, 'trot'), stay('sniff', 1.4, { face: catnip.id }), effect('bit', { kind: 'spark' }),
  stay('rub', 2.2), effect('sparks'), stay('roll', 2.5), stay('kick', 1.3), effect('useUp', { id: catnip.id }), { do: 'plan', what: 'crazy' },
];

/** Leaves the screen and comes back with something in her mouth. */
export function giftPlan(state, kind, tools) {
  const { world, dice } = tools, size = sizeOf(state), left = state.cat.x < world.w / 2;
  const goal = Math.max(90 * size, Math.min(world.w - 90 * size, world.cursor.x > 0 ? world.cursor.x : world.w / 2));
  return [
    ...walkTo(state, tools, left ? -200 * size : world.w + 200 * size, 'trot', { off: true }), stay('stand', dice.between(2, 4)),
    effect('pickUp', { kind }), go(goal, 'trot', { off: true }), stay('stand', 0.3),
    effect('putDown'), effect('say', { sound: 'mrrp' }), stay('beg', 3, { face: 'cursor' }), stay('tilt', 4),
  ];
}

export function cupPlan(state, tools) {
  const ledge = standingOn(state, tools), size = sizeOf(state);
  const right = tools.world.w - ledge.x1 > 30 * size, edge = right ? ledge.x1 : ledge.x0, side = right ? 1 : -1;
  return [
    effect('cup', { x: edge - side * 7 * size, on: ledge.id }), go(edge - side * 30 * size), { do: 'face', x: edge },
    { do: 'push', side }, stay('lookDown', 1.2), stay('stareAway', 2.6), effect('bit', { kind: 'music' }), stay('groom', 4),
  ];
}

/** Comes to the cursor, also when it is above a window. */
export function greetPlan(state, x, tools) {
  const below = surfaceBelow(tools.surfaces, x, state.cursor.y, 130 * sizeOf(state));
  return [
    ...routeTo(state, tools, below.id, x, 'run'), go(x, 'run', { gap: 30 }), stay('greet', 0.6, { face: 'cursor' }), effect('meow'), stay('greet', 1),
    effect('hearts'), stay('rub', 3), stay('love', 2.6, { face: 'cursor' }),
  ];
}

/** Just below her mouth, wherever her head is in the current pose. */
export const mouthAt = (state) => bodyPoint(state, state.pose.chestX + state.pose.headX + 10, state.pose.chestY + state.pose.headY - 12);
