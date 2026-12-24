import { FLOOR, wallsOf } from './world.js';
import { bodyPoint, sizeOf } from './state.js';
import { COURSE } from './catalog.js';
import { DIGESTING, ENOUGH_MEALS, FULL, isDrowsy } from './needs.js';
import { standingOn } from './moves.js';
import { climbUpon, routeTo } from './route.js';
import { footOf } from './climbs.js';
import { surfaceBelow } from './things.js';
import { NAP_COUNT } from './motions.js';

export const stay = (motion, secs, more = {}) => ({ do: 'stay', motion, secs, ...more });
export const effect = (what, more = {}) => ({ do: 'effect', what, ...more });
const go = (x, pace = 'walk', more = {}) => ({ do: 'go', x, pace, ...more });
const chase = (id, gap, pace, more = {}) => ({ do: 'go', follow: id, gap, pace, ...more });

/** What each food gives her; bites is how long it lasts, joy how much she loves it, says what she says while she eats it. */
export const FOOD = Object.freeze({
  fish: { gain: 0.32, joy: 0.12, bites: 6, says: 'munch' },
  chicken: { gain: 0.34, joy: 0.1, bites: 6, says: 'munch' },
  shrimp: { gain: 0.16, joy: 0.14, bites: 4, says: 'munch' },
  kibble: { gain: 0.4, joy: 0.04, bites: 7, says: 'crunch', bowl: true },
  water: { gain: 0.02, joy: 0.03, bites: 9, says: 'slurp', bowl: true },
});
export const HELD = Object.freeze(['laser', 'feather', 'churu']); // follow the cursor
export const PREY = Object.freeze(['yarn', 'mouse', 'laser', 'feather', 'butterfly']);

/** Steps to the surface a thing stands on, near it. */
const reach = (state, tools, prop, pace) => routeTo(state, tools, prop.on ?? FLOOR, prop.x, pace);
export const walkTo = (state, tools, x, pace = 'walk', more = {}) => [...routeTo(state, tools, FLOOR, x), go(x, pace, more)];
const CIRCLE_ROUND = Object.freeze({ do: 'circle', secs: 1.86 });
/** Walks in a small circle, treads the place soft and sleeps in one of her ways. */
const settle = (state, { dice }, secs, wide) => [
  CIRCLE_ROUND, stay('knead', dice.between(2.5, 6)), stay('sleep', secs, { nap: wide ? Math.floor(dice.between(0, NAP_COUNT)) : dice.pick(CURLED) }),
];
const CURLED = [0, 2], LONG_BED = 60; // ways to sleep in which she is small, and dots a place is long on which she stretches out
const isLong = (s, size) => !s || s.x1 - s.x0 >= LONG_BED * size;
const wakeUp = (dice) => [stay('yawn', 2), stay('bow', 2.9), ...(dice.chance(0.6) ? [stay('stretch', 2.1)] : [])];
export const napPlan = (state, tools, secs) => [stay('yawn', 2), ...settle(state, tools, secs, isLong(standingOn(state, tools), sizeOf(state))), ...wakeUp(tools.dice)];

const WASHES = ['groom', 'groomChest', 'groomSide', 'groomLeg'];
export const washPlan = ({ dice }, times) => Array.from({ length: times }, () => stay(dice.pick(WASHES), dice.between(3.2, 5)));

export function eatPlan(state, food, tools) {
  const near = [...reach(state, tools, food, 'trot'), chase(food.id, FOOD[food.kind].bowl ? 24 : 27, state.needs.food < 0.5 ? 'run' : 'trot')];
  const lately = state.meals.filter((at) => state.clock - at < DIGESTING).length;
  if (state.needs.food >= FULL && lately >= ENOUGH_MEALS && food.kind !== 'water') {
    return [...near, stay('sniff', 1.1, { face: food.id }), effect('say', { topic: 'refuse' }), stay('swipe', 1.6, { face: food.id }),
      effect('refuse', { id: food.id }), go(state.cat.x)];
  }
  return [...near, stay('sniff', 0.5, { face: food.id }), { do: 'eat', id: food.id }, effect('fed', { kind: food.kind }), stay('lickLips', 1.8), ...washPlan(tools, 1)];
}

/** Being hand fed from a tube of churu that hangs on the cursor, or licking one that lies somewhere. */
export function lickPlan(state, treat, tools) {
  if (!treat.held) return [...reach(state, tools, treat, 'run'), chase(treat.id, 27, 'run', { secs: 4 }), { do: 'lick', id: treat.id }];
  const below = surfaceBelow(tools.surfaces, treat.x, treat.y, 64 * sizeOf(state));
  return [...routeTo(state, tools, below.id, treat.x), chase(treat.id, 19, 'run', { secs: 3 }), { do: 'lick', id: treat.id }];
}

export const SNATCH = Object.freeze({ lowest: 62, highest: 190 }); // dots above her feet at which she jumps up and hangs from a toy

export function huntPlan(state, prey, tools) {
  const { dice, surfaces } = tools, size = sizeOf(state);
  const below = prey.on ? { id: prey.on } : surfaceBelow(surfaces, prey.x, prey.y, 110 * size);
  const way = routeTo(state, tools, below.id, prey.x, 'run'), ground = surfaces.find((s) => s.id === below.id)?.y ?? state.cat.y;
  const high = (ground - prey.y) / size, far = way.length ? 99 : Math.abs(prey.x - state.cat.x) / size;
  const run = far > 58 ? [chase(prey.id, 62, 'run', { secs: 3 }), ...(dice.chance(0.5) ? [chase(prey.id, 48, 'sneak', { secs: 1.5 })] : [])] : [];
  if (prey.kind === 'feather' && prey.held && high >= SNATCH.lowest && high <= SNATCH.highest) {
    return [...way, chase(prey.id, 26, far > 58 ? 'run' : 'trot', { secs: 3 }), stay('stalk', dice.between(0.4, 1.1), { face: prey.id }), { do: 'snatch', id: prey.id }, { do: 'air' }, stay('land', 0.36), stay('sit', dice.between(0.5, 1.8), { face: prey.id })];
  }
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

/** Onto the middle of her towel or cushion: { way, top }, or null when there is nothing to get onto. */
function ontoBed(state, bed, tools) {
  const top = bed.kind === 'towel' ? null : tools.surfaces.filter((s) => s.thing === bed.id).at(-1), on = top ? top.id : bed.on;
  if (!on || top === undefined) return null;
  return { top, way: [...routeTo(state, tools, on, bed.x), bed.kind === 'towel' ? { do: 'go', follow: bed.id, pace: 'walk' } : go(bed.x)] };
}

/** Treads her towel or cushion until it is just right, then curls up in the middle. */
export function bedPlan(state, bed, tools, secs) {
  const onto = ontoBed(state, bed, tools);
  return onto ? [...onto.way, ...settle(state, tools, secs, isLong(onto.top, sizeOf(state))), ...wakeUp(tools.dice)] : [stay('sit', 1)];
}

/** What she does on a soft place while she is awake; the last ones need a long one. */
const AT_EASE = [
  (dice) => [stay('knead', dice.between(3, 7)), stay('loaf', dice.between(10, 30))],
  (dice) => [stay('loaf', dice.between(8, 22)), ...washPlan({ dice }, 1), stay('loaf', dice.between(4, 12))],
  (dice) => [stay('knead', dice.between(4, 8)), stay('love', 2.6, { face: 'cursor' }), stay('front', dice.between(4, 10))],
  (dice) => [stay('flop', dice.between(4, 9)), stay('roll', 2.5), stay('belly', dice.between(4, 9)), stay('flop', 4)],
  (dice) => [stay('stretch', 2.1), stay('sploot', dice.between(8, 24))],
];
const COMPACT = 3;

/** On her towel or cushion: she sleeps when she is tired, and else she makes herself comfortable for a while. */
export function cosyPlan(state, bed, tools, secs) {
  const { dice } = tools, onto = ontoBed(state, bed, tools);
  if (!onto || isDrowsy(state, tools)) return bedPlan(state, bed, tools, secs);
  const rest = dice.pick(isLong(onto.top, sizeOf(state)) ? AT_EASE : AT_EASE.slice(0, COMPACT));
  return [...onto.way, CIRCLE_ROUND, ...rest(dice), ...(dice.chance(0.4) ? [stay('bow', 2.9)] : [])];
}

const nextTo = (state, x, on) => ({ ...state, cat: { ...state.cat, x, on } });
const sideFrom = (state, thing) => (state.cat.x < thing.x ? -1 : 1);

/** Through a tunnel or a hoop, or over to the other side of anything with a front. */
function through(state, thing, tools, pace) {
  const size = sizeOf(state), side = sideFrom(state, thing), far = (thing.kind === 'tunnel' ? 78 : 50) * size;
  const [entry, exit] = [thing.x + side * far, thing.x - side * far], on = thing.on ?? FLOOR;
  const middle = thing.kind === 'hoop' ? [{ do: 'leap', x: exit, to: on, rise: 26 }, stay('land', 0.2)]
    : pace === 'run' ? [go(exit, 'run')] : [go(thing.x + side * HEAD * size, pace), { do: 'den', id: thing.id, secs: tools.dice.between(3, 9) }, go(exit, 'run')];
  return [...routeTo(state, tools, on, entry, pace), go(entry, pace), { do: 'face', x: thing.x }, ...(thing.kind === 'hoop' && pace !== 'run' ? [stay('stalk', 0.8)] : []),
    { do: 'enter', id: thing.id }, ...middle, { do: 'leave' }];
}

/** After she was petted in there: a little longer inside, then out. */
export function stayIn(state, thing) {
  const size = sizeOf(state), { cat } = state, x = thing.x + cat.facing * (thing.kind === 'tunnel' ? 78 : 62) * size;
  return [{ do: 'den', id: thing.id, secs: 8 }, ...(thing.kind === 'tunnel' ? [go(x, 'trot'), { do: 'leave' }] : [{ do: 'leave' }, { do: 'leap', x, to: cat.on, rise: 8 }]), stay('bow', 2.9)];
}

const HEAD = 4; // dots from her middle to her face when she makes herself small in there
/** Hops into her house and looks out of its round door. */
function housePlan(state, house, tools) {
  const size = sizeOf(state), side = sideFrom(state, house), on = house.on ?? FLOOR, start = house.x + side * 60 * size;
  return [...routeTo(state, tools, on, start), go(start, 'trot'), { do: 'face', x: house.x }, stay('stalk', 0.8),
    { do: 'leap', x: house.x + side * HEAD * size, to: on, rise: 8 }, { do: 'enter', id: house.id }, { do: 'den', id: house.id, secs: tools.dice.between(14, 45) },
    { do: 'leave' }, { do: 'leap', x: house.x + side * 62 * size, to: on, rise: 8 }, stay('bow', 2.9)];
}

/** Over every level of a thing, from the lowest to the highest; along the whole length of a long one. */
function upAndOver(state, thing, tools, pace) {
  const tops = tools.surfaces.filter((s) => s.thing === thing.id).sort((a, b) => b.y - a.y), size = sizeOf(state);
  return tops.reduce(({ now, steps }, top) => {
    const middle = (top.x0 + top.x1) / 2, long = top.x1 - top.x0 > 50 * size, ahead = Math.sign(middle - now.cat.x) || 1;
    const x = long ? middle + ahead * ((top.x1 - top.x0) / 2 - 18 * size) : middle;
    return { now: nextTo(now, x, top.id), steps: [...steps, ...routeTo(now, tools, top.id, long ? top.x0 + top.x1 - x : x, pace), go(x, pace)] };
  }, { now: state, steps: [] }).steps;
}

const clawAt = (state, thing, tools, pace, secs) => [...reach(state, tools, thing, pace), chase(thing.id, 19, pace), stay('claw', secs, { face: thing.id })];

/** Sharpens her claws on a scratcher, standing before it or hanging on it, and climbs up when something is above it. */
function scratcherPlan(state, mat, tools, pace, secs) {
  const climb = tools.climbs.find(({ id }) => id === mat.id), size = sizeOf(state), foot = climb && footOf(climb, tools.surfaces, size);
  if (!foot) return [stay('sit', 1)];
  const stands = foot.y - mat.y < 34 * size, up = climb.to !== null;
  return [...routeTo(state, tools, foot.id, climb.at, pace), ...(stands ? [go(climb.edge + climb.side * 14 * size, pace), { do: 'face', x: climb.edge }, stay('claw', secs)] : []),
    ...(up || !stands ? climbUpon(climb, pace, { claw: stands ? 0 : secs }) : []), ...(up || stands ? [] : [stay('land', 0.36)]), ...(pace === 'run' ? [] : up ? [stay('front', 4), stay('sit', tools.dice.between(4, 12))] : [stay('shake', 0.9)])];
}

/** How she takes one piece of a course, quickly. */
export function piecePlan(state, piece, tools) {
  if (piece.kind === 'scratcher') return scratcherPlan(state, piece, tools, 'run', 0.6);
  if (piece.kind === 'tunnel' || piece.kind === 'hoop') return through(state, piece, tools, 'run');
  return piece.kind === 'post' ? clawAt(state, piece, tools, 'run', 0.9) : upAndOver(state, piece, tools, 'run');
}

/** The first course, when nobody has built one: kind, place across the screen, dots above the floor. */
export const FIRST_COURSE = Object.freeze([['tunnel', 0.12, 2], ['steps', 0.27, 2], ['shelf', 0.375, 78], ['bridge', 0.5, 108], ['tower', 0.66, 2], ['hoop', 0.82, 2]]);

/** From one end of the course to the other, starting at the nearer one. */
export function coursePlan(state) {
  const pieces = state.props.filter((prop) => COURSE.includes(prop.kind)).sort((a, b) => a.x - b.x);
  const back = pieces.length > 1 && Math.abs(pieces.at(-1).x - state.cat.x) < Math.abs(pieces[0].x - state.cat.x);
  const ids = (back ? pieces.toReversed() : pieces).map(({ id }) => id);
  return [...(ids.length ? [{ do: 'course', ids }] : []), effect('hearts', { count: 4 }), effect('say', { topic: 'proud' }), stay('front', 5)];
}

/** What she does with the things that stand around. */
const ENJOY = {
  post: (state, thing, tools) => [...clawAt(state, thing, tools, 'trot', tools.dice.between(2.5, 4.5)), stay('shake', 0.9)],
  tower: (state, thing, tools) => [...upAndOver(state, thing, tools, 'trot'), stay('front', 4), stay('loaf', tools.dice.between(15, 60))],
  house: (state, thing, tools) => (tools.dice.chance(0.75) ? housePlan(state, thing, tools) : cosyPlan(state, thing, tools, tools.dice.between(40, 160))),
  steps: (state, thing, tools) => [...upAndOver(state, thing, tools, 'trot'), stay('front', tools.dice.between(4, 10))],
  scratcher: (state, thing, tools) => scratcherPlan(state, thing, tools, 'trot', tools.dice.between(2.5, 4.5)),
  hammock: (state, thing, tools) => cosyPlan(state, thing, tools, tools.dice.between(60, 240)),
  shelf: (state, thing, tools) => [...routeTo(state, tools, thing.id, thing.x), stay('sit', 2), stay('perch', tools.dice.between(10, 35))],
  bridge: (state, thing, tools) => [...upAndOver(state, thing, tools, 'walk'), stay('lookDown', 1.6), go(thing.x), stay('sit', tools.dice.between(3, 9))],
  tunnel: (state, thing, tools) => through(state, thing, tools, 'trot'),
  hoop: (state, thing, tools) => through(state, thing, tools, 'trot'),
  cushion: (state, thing, tools) => cosyPlan(state, thing, tools, tools.dice.between(60, 240)),
  tree(state, thing, tools) {
    if (tools.dice.chance(0.55)) return [...reach(state, tools, thing, 'trot'), chase(thing.id, 19, 'trot'), stay('claw', tools.dice.between(2.5, 4.5), { face: thing.id }), stay('shake', 0.9)];
    return cosyPlan(state, thing, tools, tools.dice.between(40, 200));
  },
  plant: (state, thing, tools) => [...reach(state, tools, thing, 'walk'), chase(thing.id, 25, 'walk'), stay('sniff', 2.6, { face: thing.id }),
    ...(tools.dice.chance(0.4) ? [stay('sneeze', 0.72), effect('say', { topic: 'sneeze' }), stay('sneeze', 0.5), stay('shake', 0.9)] : [effect('hearts', { count: 1 }), stay('love', 2.4)])],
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
  return [effect('say', { topic: 'zoom' }), stay('arch', 0.5), ...(wide ? [] : routeTo(state, tools, FLOOR, x)), ...runs, stay('sploot', 5)];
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
    effect('crazy'), effect('say', { topic: 'wild' }), stay('arch', 0.6), ...over(state, first), effect('sparks'),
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
    effect('say', { topic: 'leaving' }), ...walkTo(state, tools, left ? -200 * size : world.w + 200 * size, 'trot', { off: true }), stay('stand', dice.between(2, 4)),
    effect('pickUp', { kind }), go(goal, 'trot', { off: true }), stay('stand', 0.3),
    effect('putDown'), effect('say', { topic: 'gift' }), stay('beg', 3, { face: 'cursor' }), stay('tilt', 4),
  ];
}

export function cupPlan(state, tools) {
  const ledge = standingOn(state, tools), size = sizeOf(state);
  const right = tools.world.w - ledge.x1 > 30 * size, edge = right ? ledge.x1 : ledge.x0, side = right ? 1 : -1;
  return [
    effect('cup', { x: edge - side * 7 * size, on: ledge.id }), go(edge - side * 30 * size), { do: 'face', x: edge },
    { do: 'push', side }, stay('lookDown', 1.2), effect('say', { topic: 'oops' }), stay('stareAway', 2.6), effect('bit', { kind: 'music' }), stay('groom', 4),
  ];
}

const FROM_HAND = 30, TITLE_BAR = 20; // dots from the cursor at which she stops, and below the top of a window where the hand still means the window
/** What is under the cursor for her to stand on: a window, however far below the hand it is, or the floor. */
const underHand = ({ cursor }, { surfaces }, size) => surfaceBelow(surfaces, cursor.x, cursor.y - TITLE_BAR * size, Infinity);
const wayToHand = (state, tools) => [...routeTo(state, tools, underHand(state, tools, sizeOf(state)).id, state.cursor.x, 'run'), go(state.cursor.x, 'run', { gap: FROM_HAND })];
const greeting = (hello) => [
  stay('greet', 0.6, { face: 'cursor' }), effect('say', { topic: hello }), stay('greet', 1), effect('hearts'), stay('rub', 3), stay('love', 2.6, { face: 'cursor' }),
];

/** Comes to the cursor and says hello. */
export const greetPlan = (state, tools, hello = 'greet') => [...wayToHand(state, tools), ...greeting(hello)];

/** Called: follows the hand to where it is now, but not for ever, and says hello when she is there. */
export function followPlan(state, tools, times) {
  const size = sizeOf(state), { cat, cursor } = state, far = Math.abs(cursor.x - cat.x) > 2.5 * FROM_HAND * size || underHand(state, tools, size).id !== cat.on;
  return far && times > 0 ? [...wayToHand(state, tools), { do: 'come', times: times - 1 }] : greeting('greet');
}

/** Just below her mouth, wherever her head is in the current pose. */
export const mouthAt = (state) => bodyPoint(state, state.pose.chestX + state.pose.headX + 10, state.pose.chestY + state.pose.headY - 12);
