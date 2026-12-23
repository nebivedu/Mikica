import { FLOOR } from './world.js';
import { bodyPoint, sizeOf, withCat } from './state.js';
import { FULL } from './needs.js';
import { standingOn } from './moves.js';

export const stay = (motion, secs, more = {}) => ({ do: 'stay', motion, secs, ...more });
export const effect = (what, more = {}) => ({ do: 'effect', what, ...more });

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

/** Steps that bring her down to the floor, if she is somewhere higher. */
export function down(state, x) {
  if (state.cat.on === FLOOR) return [];
  const size = sizeOf(state);
  const side = Math.sign(x - state.cat.x) || 1;
  return [{ do: 'leap', x: state.cat.x + side * Math.min(Math.abs(x - state.cat.x), 90 * size), to: FLOOR, rise: 8 }, stay('land', 0.3)];
}

export const walkTo = (state, x, pace = 'walk', more = {}) => [...down(state, x), { do: 'go', x, pace, ...more }];

export function eatPlan(state, food) {
  const reach = FOOD[food.kind].bowl ? 24 : 27;
  const near = [...down(state, food.x), { do: 'go', follow: food.id, gap: reach, pace: state.needs.food < 0.5 ? 'run' : 'trot' }];
  if (state.needs.food >= FULL && food.kind !== 'water') {
    return [...near, stay('stand', 0.8, { face: food.id }), effect('bit', { kind: 'puzzled' }), stay('swipe', 1.6, { face: food.id }),
      effect('refuse', { id: food.id }), { do: 'go', x: state.cat.x, pace: 'walk' }];
  }
  return [...near, stay('stand', 0.35, { face: food.id }), { do: 'eat', id: food.id }, effect('fed', { kind: food.kind }), stay('groom', 4.4)];
}

/** Being hand fed from a tube of churu that hangs on the cursor. */
export function lickPlan(state, treat) {
  return [...down(state, treat.x), { do: 'go', follow: treat.id, gap: 19, pace: 'run', secs: 3 }, { do: 'lick', id: treat.id }];
}

export function huntPlan(state, prey, { dice }) {
  const size = sizeOf(state);
  const far = Math.abs(prey.x - state.cat.x) / size;
  const high = (state.cat.y - prey.y) / size;
  const chase = far > 58 ? [{ do: 'go', follow: prey.id, gap: 48, pace: 'run', secs: 3 }] : [];
  if (high > 150) return [...down(state, prey.x), ...chase, stay('beg', dice.between(1, 2.2), { face: prey.id })];
  return [
    ...down(state, prey.x), ...chase,
    stay('stalk', dice.between(0.5, 1.3), { face: prey.id }),
    { do: 'leap', follow: prey.id, to: FLOOR, rise: Math.max(9, Math.min(120, high - 14)) },
    effect('catch', { id: prey.id }),
  ];
}

export function boxPlan(state, box, { dice }) {
  const side = state.cat.x < box.x ? -1 : 1;
  const size = sizeOf(state);
  return [
    ...walkTo(state, box.x + side * 52 * size, 'trot'), stay('stand', 0.8, { face: box.id }),
    { do: 'leap', follow: box.id, to: FLOOR, rise: 30 }, { do: 'inBox', id: box.id, secs: dice.between(14, 40) },
    { do: 'leap', x: box.x - side * 55 * size, to: FLOOR, rise: 30 }, stay('land', 0.3),
  ];
}

/** Kneads the towel until it is just right, then curls up in the middle. */
export const towelPlan = (state, towel, secs) => [
  ...down(state, towel.x), { do: 'go', follow: towel.id, pace: 'walk' }, stay('knead', 5), stay('sleep', secs), stay('yawn', 2), stay('bow', 2.9),
];

export const catnipPlan = (state, catnip) => [
  ...down(state, catnip.x), { do: 'go', follow: catnip.id, gap: 20, pace: 'trot' }, stay('stand', 0.8, { face: catnip.id }), effect('bit', { kind: 'spark' }),
  stay('rub', 2.4), effect('sparks'), stay('belly', 4), effect('sparks'), stay('kick', 1.5), effect('useUp', { id: catnip.id }),
  ...zoomies(withCat(state, { x: catnip.x, on: FLOOR }), 4), // by then she is down here
];

export function zoomies(state, laps) {
  const size = sizeOf(state);
  const swing = 210 * size;
  const runs = Array.from({ length: laps }, (_, n) => ({ do: 'go', x: state.cat.x + (n % 2 ? -1 : 1) * state.cat.facing * swing, pace: 'run', secs: 4 }));
  return [effect('say', { sound: 'chirp' }), ...down(state, state.cat.x), ...runs, stay('land', 0.3), stay('flop', 5)];
}

/** Leaves the screen and comes back with something in her mouth. */
export function giftPlan(state, kind, { world, dice }) {
  const size = sizeOf(state);
  const left = state.cat.x < world.w / 2;
  const goal = Math.max(90 * size, Math.min(world.w - 90 * size, world.cursor.x > 0 ? world.cursor.x : world.w / 2));
  return [
    ...walkTo(state, left ? -200 * size : world.w + 200 * size, 'trot', { off: true }), stay('stand', dice.between(2, 4)),
    effect('pickUp', { kind }), { do: 'go', x: goal, pace: 'trot', off: true }, stay('stand', 0.3),
    effect('putDown'), effect('say', { sound: 'mrrp' }), stay('beg', 6, { face: 'cursor' }),
  ];
}

export function cupPlan(state, tools) {
  const ledge = standingOn(state, tools);
  const size = sizeOf(state);
  const right = tools.world.w - ledge.x1 > 30 * size;
  const edge = right ? ledge.x1 : ledge.x0;
  const side = right ? 1 : -1;
  return [
    effect('cup', { x: edge - side * 7 * size, on: ledge.id }), { do: 'go', x: edge - side * 30 * size, pace: 'walk' }, { do: 'face', x: edge },
    { do: 'push', side }, stay('sit', 1), stay('stareAway', 2.6), effect('bit', { kind: 'music' }), stay('groom', 4),
  ];
}

export const greetPlan = (state, x) => [
  ...down(state, x), { do: 'go', x, gap: 30, pace: 'run' }, stay('greet', 0.6, { face: 'cursor' }), effect('meow'), stay('greet', 1),
  effect('hearts'), stay('rub', 3), stay('love', 2.6, { face: 'cursor' }),
];

/** Just below her mouth, wherever her head is in the current pose. */
export const mouthAt = (state) => bodyPoint(state, state.pose.chestX + state.pose.headX + 10, state.pose.chestY + state.pose.headY - 12);
