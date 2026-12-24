import { COURSE, isFixed, TOPS } from './catalog.js';
import { FLOOR, surfaceUnder, wallsOf } from './world.js';
import { sizeOf, VOICES, withCat } from './state.js';
import { DROWSY, HUNGRY, isNight, NOBODY } from './needs.js';
import {
  bedPlan, boxPlan, catnipPlan, cosyPlan, coursePlan, cupPlan, eatPlan, effect, enjoyPlan, FOOD, giftPlan, huntPlan, lickPlan, napPlan, PREY, scalePlan, stay, walkTo, washPlan, zoomies,
} from './plans.js';
import { routeTo, toFloor } from './route.js';
import { footOf } from './climbs.js';

const BUTTONS = 130;             // points at the left end of a title bar
const DOZE = 60, REST = 1800;    // seconds: the shortest nap, and how much longer it gets when she is worn out
const TOWEL_FIRST = 0.3, TOWEL_FIRST_AGAIN = 0.05; // how often she thinks of her towel first
const WAVED = 3;                 // seconds after which a toy in the hand is no longer moved about
const NEW_BOX = 30;              // seconds in which she cannot resist a box
const mayMeow = (state, { world }) => state.clock > state.nextMeow && VOICES[state.settings.voice] && world.away < NOBODY;
const onFloor = (state) => state.cat.on === FLOOR;
const hereOf = (state, tools) => surfaceUnder(tools.surfaces, state.cat.on, state.cat.x);
const hasRoom = (state, tools, dots) => {
  const here = hereOf(state, tools);
  return here ? here.x1 - here.x0 > dots * sizeOf(state) : false;
};
const cursorOrNot = (dice) => ({ face: dice.chance(0.5) ? 'cursor' : undefined });

/** Things she thinks of by herself. weight says how much she feels like it right now. */
const IDEAS = [
  { name: 'watch', weight: () => 2.5, plan: (s, t) => [stay('sit', t.dice.between(4, 12), cursorOrNot(t.dice))] },
  { name: 'front', weight: (s, t) => (t.calm ? 1 : 1.8), plan: (s, t) => [stay('front', t.dice.between(4, 11)), ...(t.dice.chance(0.4) ? [stay('tilt', t.dice.between(2, 5))] : [])] },
  { name: 'listen', weight: () => 0.9, plan: (s, t) => [stay('listen', t.dice.between(3, 6)), stay('sit', t.dice.between(1, 4))] },
  { name: 'tailFlick', weight: () => 0.7, plan: (s, t) => [stay('tailFlick', t.dice.between(3, 7))] },
  { name: 'sniff', weight: (s, t) => (hasRoom(s, t, 120) ? 1 : 0.2), plan: (s, t) => [{ do: 'go', x: besideButtons(hereOf(s, t), s.cat.x + s.cat.facing * t.dice.between(20, 70) * sizeOf(s)) }, stay('sniff', t.dice.between(1.5, 3)), stay('sit', 2)] },
  { name: 'loaf', weight: (s, t) => (t.calm ? 5 : 2), plan: (s, t) => [stay(onFloor(s) || !hasRoom(s, t, 60) ? 'loaf' : 'perch', t.dice.between(12, 40))] },
  { name: 'sploot', weight: (s, t) => (hasRoom(s, t, 80) ? 0.8 : 0), plan: (s, t) => [stay('stretch', 2.1), stay('sploot', t.dice.between(8, 22))] },
  { name: 'groom', weight: () => 1.8, plan: (s, t) => washPlan(t, Math.ceil(t.dice.between(0, 3))) },
  { name: 'scratch', weight: () => 0.5, plan: (s, t) => [stay('scratch', 2.2), ...(t.dice.chance(0.5) ? [stay('shake', 0.9)] : []), stay('sit', 1.5)] },
  { name: 'yawn', weight: (s) => 0.5 + 1.5 * (1 - s.needs.energy), plan: (s, t) => [stay('yawn', 2), stay('sit', t.dice.between(1, 4))] },
  { name: 'stretch', weight: () => 0.9, plan: (s, t) => [stay('bow', 2.9), ...(t.dice.chance(0.6) ? [stay('stretch', 2.1)] : []), stay('stand', t.dice.between(0.5, 2))] },
  { name: 'wander', weight: (s, t) => (t.calm ? 1 : 3), plan: (s, t) => [...walkTo(s, t, t.dice.between(0.06, 0.94) * t.world.w, t.dice.chance(0.25) ? 'trot' : 'walk'), stay('sit', t.dice.between(2, 6))] },
  { name: 'pace', weight: (s, t) => (onFloor(s) || !hasRoom(s, t, 80) ? 0 : 1), plan: (s, t) => [{ do: 'go', x: besideButtons(hereOf(s, t), s.cat.x + t.dice.between(-160, 160) * sizeOf(s)) }, stay('sit', 3)] },
  { name: 'climb', weight: (s, t) => (t.surfaces.some((one) => one.id !== FLOOR && !one.sunk) ? 2.4 : t.surfaces.length > 1 ? 1.4 : 0), plan: climbUp },
  { name: 'comeDown', weight: (s, t) => (onFloor(s) ? 0 : hereOf(s, t)?.sunk ? 4 : 0.7), plan: (s, t) => [...toFloor(s, t, t.dice.between(0.1, 0.9) * t.world.w), stay('stand', 1)] },
  { name: 'sleep', weight: sleepiness, plan: sleepPlan },
  { name: 'knead', weight: (s) => 0.4 + 0.6 * s.needs.love, plan: (s, t) => [stay('knead', t.dice.between(5, 11)), stay('loaf', t.dice.between(8, 20))] },
  { name: 'belly', weight: (s, t) => (onFloor(s) ? 0.6 + (t.calm ? 0 : 0.5) : 0), plan: (s, t) => [stay('flop', 2.5), stay('roll', 2.5), stay('belly', t.dice.between(4, 9)), stay('flop', 4)] },
  { name: 'enjoy', weight: (s) => (s.props.some((p) => Object.hasOwn(TOPS, p.kind)) ? 3 : 0), plan: (s, t) => { const things = s.props.filter((p) => Object.hasOwn(TOPS, p.kind) && canReach(s, p, t)); return things.length ? enjoyPlan(s, t.dice.pick(things), t) : [stay('sit', 2)]; } },
  { name: 'course', loud: true, weight: (s) => (s.needs.energy > 0.4 && s.props.filter((p) => COURSE.includes(p.kind)).length >= 4 ? 1.2 : 0), plan: (s) => coursePlan(s) },
  { name: 'zoomies', loud: true, weight: (s) => (s.needs.energy > 0.45 ? 0.35 : 0), plan: (s, t) => zoomies(s, t, 3 + Math.floor(t.dice.between(0, 3))) },
  { name: 'tail', loud: true, weight: (s) => (onFloor(s) ? 0.3 : 0), plan: () => [{ do: 'spin', secs: 2.6 }, effect('bit', { kind: 'puzzled' }), stay('sit', 3)] },
  { name: 'sneeze', weight: () => 0.2, plan: () => [stay('sneeze', 0.72), effect('say', { sound: 'sneeze' }), stay('sneeze', 0.5), stay('shake', 0.9), stay('sit', 2)] },
  { name: 'ghost', weight: () => 0.35, plan: () => [effect('bit', { kind: 'alert' }), stay('stareAway', 5)] },
  { name: 'cup', loud: true, weight: (s, t) => (onFloor(s) || s.cat.low || !hasRoom(s, t, 90) || s.props.some((p) => p.kind === 'cup') ? 0 : 1), plan: cupPlan },
  { name: 'loveYou', weight: (s) => 0.8 * s.needs.love, plan: () => [stay('love', 2.6, { face: 'cursor' }), effect('hearts', { count: 1 }), stay('sit', 2)] },
  { name: 'visitor', loud: true, weight: (s, t) => (isNight(t.world.hour) || s.props.some((p) => p.kind === 'butterfly') ? 0 : 0.25), plan: () => [effect('visitor'), stay('sit', 2)] },
  { name: 'askFood', loud: true, weight: (s) => (s.needs.food < HUNGRY ? 3 : 0), plan: (s, t) => [...toFloor(s, t, s.cursor.x), { do: 'go', follow: 'cursor', gap: 30, pace: 'trot', secs: 6 },
    ...(mayMeow(s, t) ? [effect('meow'), stay('meow', 0.9, { face: 'cursor' })] : []), stay('beg', 6, { face: 'cursor' })] },
  { name: 'askPlay', loud: true, weight: (s) => (s.needs.fun < 0.3 && !s.props.some((p) => PREY.includes(p.kind)) ? 1.5 : 0), plan: (s, t) => giftPlan(s, 'mouse', t) },
];

function sleepiness(state, { world, calm }) {
  const tired = state.needs.energy < DROWSY ? 6 : 0.8 * (1 - state.needs.energy);
  return tired + (isNight(world.hour) ? 3 : 0) + (world.away > NOBODY ? 25 : 0) + (calm ? 0.2 : 0);
}

/** As long as she is tired; at night or when nobody is there as long as she likes. */
function sleepPlan(state, tools) {
  const { dice, world } = tools, long = dice.between(180, 600), free = isNight(world.hour) || world.away > NOBODY;
  return restPlan(state, tools, free ? long : Math.min(long, DOZE + (1 - state.needs.energy) * REST));
}

/** Goes to sleep in her bed, else where she is, but never on the title bar of a window, where she would be in the way. */
export function restPlan(state, tools, secs) {
  const bed = bedOf(state, tools);
  if (bed) return bedPlan(state, bed, tools, secs);
  return hereOf(state, tools)?.sunk ? [...toFloor(state, tools, state.cat.x), ...napPlan(withCat(state, { on: FLOOR }), tools, secs)] : napPlan(state, tools, secs);
}

/** When a window grows up to the menu bar under her while she sleeps, she goes on sleeping somewhere else. */
export function makeWay(state, tools) {
  if (state.cat.motion !== 'sleep' || !hereOf(state, tools)?.sunk || bedOf(state, tools)?.on === state.cat.on) return state;
  const secs = Math.max(DOZE, (state.plan[0]?.secs ?? 0) - state.stepT);
  return { ...state, plan: restPlan(state, tools, secs), stepT: 0, memo: null };
}

/** On a title bar she keeps away from the buttons of the window. */
const besideButtons = (ledge, x) => (ledge?.sunk ? Math.max(x, Math.min(ledge.left + BUTTONS, ledge.x1)) : x);

/** Up onto a window or a thing: a jump, from one thing to the next, or up the side of a window. */
function climbUp(state, tools) {
  const { dice, surfaces, world } = tools, size = sizeOf(state);
  const walls = onFloor(state) ? wallsOf(world, surfaces, size).filter(({ id }) => world.windows.some((box) => box.id === id)) : [];
  const up = [stay('sit', dice.between(2, 5)), ...(dice.chance(0.4) ? [stay('front', 4)] : [])];
  if (walls.length && dice.chance(0.3)) {
    const wall = dice.pick(walls), title = surfaces.find((s) => s.id === wall.id && s.sunk);
    return [...scalePlan(state, tools, wall), ...(title && wall.side < 0 ? [{ do: 'go', x: besideButtons(title, 0) }] : []), ...up];
  }
  const ledges = surfaces.filter((s) => s.id !== FLOOR && s.id !== state.cat.on);
  if (!ledges.length) return [stay('sit', 2)];
  const ledge = dice.pick(ledges);
  return [...routeTo(state, tools, ledge.id, besideButtons(ledge, dice.between(ledge.x0 + 24 * size, ledge.x1 - 24 * size))), ...up];
}

const canClimb = (prop, { surfaces, climbs }, size) => climbs.some((climb) => climb.id === prop.id && footOf(climb, surfaces, size) !== undefined);
const canReach = (state, prop, tools, { surfaces } = tools) => (prop.kind === 'scratcher' ? canClimb(prop, tools, sizeOf(state)) : isFixed(prop.kind) ? surfaces.some((s) => s.thing === prop.id) : prop.on !== null && !prop.hidden && surfaceUnder(surfaces, prop.on, prop.x) !== undefined);
const wants = (state, prop, tools) => canReach(state, prop, tools) && state.clock > (prop.refused ?? 0);
/** Her towel, else her cushion or tree, when she can get there. */
export const bedOf = (state, tools) => ['towel', 'hammock', 'cushion', 'tree'].map((kind) => state.props.find((p) => p.kind === kind && canReach(state, p, tools))).find(Boolean);

/** The next thing she does: {name, plan}. Food and toys first, then her own ideas. */
export function nextIdea(state, tools) {
  const { dice, world } = tools;
  const calm = world.away < 4 && state.cursor.still > 6; // somebody is typing, so do not distract
  const seen = { ...tools, calm };
  const treat = state.props.find((p) => p.kind === 'churu');
  if (treat && (treat.held || canReach(state, treat, tools))) return { name: 'treat', plan: lickPlan(state, treat, tools) };
  const arriving = state.props.find((p) => p.on === null && (FOOD[p.kind] || (p.kind === 'churu' && !p.held) || p.fresh || ['box', 'catnip'].includes(p.kind)));
  if (arriving) return { name: 'wait', plan: [stay('beg', 0.3, { face: arriving.id })] };
  const food = state.props.find((p) => FOOD[p.kind] && p.left > 0 && wants(state, p, tools));
  if (food) return { name: 'eat', plan: eatPlan(state, food, tools) };
  const catnip = state.props.find((p) => p.kind === 'catnip' && wants(state, p, tools));
  if (catnip) return { name: 'catnip', plan: catnipPlan(state, catnip, tools) };
  const news = state.props.findLast((p) => p.fresh && canReach(state, p, tools));
  if (news) return { name: news.kind === 'towel' ? 'towel' : 'new', plan: [effect('known'), ...(news.kind === 'towel' ? cosyPlan(state, news, tools, dice.between(90, 300)) : enjoyPlan(state, news, tools))] };
  if (mayMeow(state, tools) && !calm) return { name: 'meow', plan: [effect('meow'), stay('meow', 0.9), stay('sit', 2)] };
  if (state.clock > state.nextGift && world.away < 60) return { name: 'gift', plan: giftPlan(state, dice.pick(['note', 'note', 'rose', 'leaf']), tools) };
  const prey = state.props.find((p) => PREY.includes(p.kind) && !p.hidden && dice.chance(state.needs.energy <= 0.15 ? 0.2 * p.interest : p.held && state.cursor.still < WAVED ? 0.98 : 0.95 * p.interest));
  if (prey) return { name: 'hunt', plan: huntPlan(state, prey, tools) };
  const box = state.props.find((p) => p.kind === 'box' && canReach(state, p, tools));
  if (box && ((box.t < NEW_BOX && !state.recent.includes('box')) || dice.chance(state.recent.includes('box') ? 0.08 : 0.6))) return { name: 'box', plan: boxPlan(state, box, tools) };
  const towel = state.props.find((p) => p.kind === 'towel' && canReach(state, p, tools));
  if (towel && dice.chance(state.recent.includes('towel') ? TOWEL_FIRST_AGAIN : TOWEL_FIRST)) return { name: 'towel', plan: cosyPlan(state, towel, tools, dice.between(90, 300)) };
  const idea = dice.weighted(IDEAS.map((item) => ({
    ...item, weight: item.weight(state, seen) * (item.loud && calm ? 0.1 : 1) * (state.recent.includes(item.name) ? 0.25 : 1),
  })));
  return { name: idea.name, plan: idea.plan(state, seen) };
}
