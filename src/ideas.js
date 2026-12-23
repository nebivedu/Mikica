import { FLOOR } from './world.js';
import { sizeOf, VOICES } from './state.js';
import { HUNGRY, isNight, TIRED } from './needs.js';
import {
  boxPlan, catnipPlan, cupPlan, down, eatPlan, effect, FOOD, giftPlan, huntPlan, lickPlan, PREY, stay, towelPlan, walkTo, zoomies,
} from './plans.js';

const NOBODY = 240; // seconds without the user after which she keeps quiet and rather sleeps
const asleep = (secs) => [stay('sleep', secs)];
const mayMeow = (state, { world }) => state.clock > state.nextMeow && VOICES[state.settings.voice] && world.away < NOBODY;

/** Things she thinks of by herself. weight says how much she feels like it right now. */
const IDEAS = [
  { name: 'watch', weight: () => 3, plan: (s, t) => [stay('sit', t.dice.between(4, 12), { face: t.dice.chance(0.5) ? 'cursor' : undefined })] },
  { name: 'loaf', weight: (s, t) => (t.calm ? 5 : 2), plan: (s, t) => [stay(s.cat.on === FLOOR ? 'loaf' : 'perch', t.dice.between(12, 40))] },
  { name: 'groom', weight: () => 1.5, plan: (s, t) => [stay('groom', 4.4 * Math.ceil(t.dice.between(1, 3)))] },
  { name: 'scratch', weight: () => 0.5, plan: () => [stay('scratch', 2.2), stay('sit', 1.5)] },
  { name: 'yawn', weight: (s) => 0.5 + 1.5 * (1 - s.needs.energy), plan: (s, t) => [stay('yawn', 2), stay('sit', t.dice.between(1, 4))] },
  { name: 'stretch', weight: () => 0.8, plan: (s, t) => [stay('bow', 2.9), stay('stand', t.dice.between(0.5, 2))] },
  { name: 'wander', weight: (s, t) => (t.calm ? 1 : 3), plan: (s, t) => [...walkTo(s, t.dice.between(0.06, 0.94) * t.world.w), stay('sit', t.dice.between(2, 6))] },
  { name: 'pace', weight: (s) => (s.cat.on === FLOOR ? 0 : 1), plan: (s, t) => [{ do: 'go', x: s.cat.x + t.dice.between(-160, 160) * sizeOf(s) }, stay('sit', 3)] },
  { name: 'climb', weight: (s, t) => (t.surfaces.length > 1 ? 2 : 0), plan: climb },
  { name: 'comeDown', weight: (s) => (s.cat.on === FLOOR ? 0 : 0.7), plan: (s, t) => [...down(s, t.dice.between(0.1, 0.9) * t.world.w), stay('stand', 1)] },
  { name: 'sleep', weight: sleepiness, plan: (s, t) => [stay('yawn', 2), stay('knead', t.dice.between(2, 6)), ...asleep(t.dice.between(180, 600)), stay('yawn', 2), stay('bow', 2.9)] },
  { name: 'knead', weight: (s) => 0.4 + 0.6 * s.needs.love, plan: (s, t) => [stay('knead', t.dice.between(5, 11)), stay('loaf', t.dice.between(8, 20))] },
  { name: 'belly', weight: (s, t) => (s.cat.on === FLOOR ? 0.5 + (t.calm ? 0 : 0.4) : 0), plan: (s, t) => [stay('flop', 3), stay('belly', t.dice.between(5, 10)), stay('flop', 4)] },
  { name: 'zoomies', loud: true, weight: (s) => (s.needs.energy > 0.45 ? 0.35 : 0), plan: (s, t) => zoomies(s, 3 + Math.floor(t.dice.between(0, 3))) },
  { name: 'tail', loud: true, weight: (s) => (s.cat.on === FLOOR ? 0.3 : 0), plan: () => [{ do: 'spin', secs: 2.6 }, effect('bit', { kind: 'puzzled' }), stay('sit', 3)] },
  { name: 'sneeze', weight: () => 0.2, plan: () => [stay('sneeze', 0.72), effect('say', { sound: 'sneeze' }), stay('sneeze', 0.5), stay('sit', 2)] },
  { name: 'ghost', weight: () => 0.35, plan: () => [effect('bit', { kind: 'alert' }), stay('stareAway', 5)] },
  { name: 'cup', loud: true, weight: (s) => (s.cat.on === FLOOR || s.props.some((p) => p.kind === 'cup') ? 0 : 1.2), plan: cupPlan },
  { name: 'loveYou', weight: (s) => 0.8 * s.needs.love, plan: () => [stay('love', 2.6, { face: 'cursor' }), effect('hearts', { count: 1 }), stay('sit', 2)] },
  { name: 'visitor', loud: true, weight: (s, t) => (isNight(t.world.hour) || s.props.some((p) => p.kind === 'butterfly') ? 0 : 0.25), plan: () => [effect('visitor'), stay('sit', 2)] },
  { name: 'askFood', loud: true, weight: (s) => (s.needs.food < HUNGRY ? 3 : 0), plan: (s, t) => [...down(s, s.cursor.x), { do: 'go', follow: 'cursor', gap: 30, pace: 'trot', secs: 6 },
    ...(mayMeow(s, t) ? [effect('meow'), stay('meow', 0.9, { face: 'cursor' })] : []), stay('beg', 6, { face: 'cursor' })] },
  { name: 'askPlay', loud: true, weight: (s) => (s.needs.fun < 0.3 && !s.props.some((p) => PREY.includes(p.kind)) ? 1.5 : 0), plan: (s, t) => giftPlan(s, 'mouse', t) },
];

function sleepiness(state, { world, calm }) {
  const tired = state.needs.energy < TIRED ? 6 : 1.2 * (1 - state.needs.energy);
  return tired + (isNight(world.hour) ? 3 : 0) + (world.away > NOBODY ? 25 : 0) + (calm ? 0.6 : 0);
}

function climb(state, { dice, surfaces }) {
  const ledges = surfaces.filter((s) => s.id !== FLOOR && s.id !== state.cat.on);
  if (!ledges.length) return [stay('sit', 2)];
  const ledge = dice.pick(ledges);
  const size = sizeOf(state);
  const x = dice.between(ledge.x0 + 24 * size, ledge.x1 - 24 * size);
  const from = x + (x > state.cat.x ? -1 : 1) * 60 * size;
  return [...walkTo(state, from, 'trot'), { do: 'face', x }, stay('stalk', 0.8), { do: 'leap', x, to: ledge.id, rise: 14 }, stay('land', 0.3), stay('sit', 3)];
}

const reachable = (state, prop) => prop.on === FLOOR && state.clock > (prop.refused ?? 0);

/** The next thing she does: {name, plan}. Food and toys first, then her own ideas. */
export function nextIdea(state, tools) {
  const { dice, world } = tools;
  const calm = world.away < 4 && state.cursor.still > 6; // somebody is typing, so do not distract
  const seen = { ...tools, calm };
  const treat = state.props.find((p) => p.kind === 'churu');
  if (treat) return { name: 'treat', plan: lickPlan(state, treat) };
  const arriving = state.props.find((p) => p.on === null && (FOOD[p.kind] || ['box', 'towel', 'catnip'].includes(p.kind)));
  if (arriving) return { name: 'wait', plan: [stay('beg', 0.3, { face: arriving.id })] };
  const food = state.props.find((p) => FOOD[p.kind] && p.left > 0 && reachable(state, p));
  if (food) return { name: 'eat', plan: eatPlan(state, food) };
  const catnip = state.props.find((p) => p.kind === 'catnip' && reachable(state, p));
  if (catnip) return { name: 'catnip', plan: catnipPlan(state, catnip) };
  if (mayMeow(state, tools) && !calm) return { name: 'meow', plan: [effect('meow'), stay('meow', 0.9), stay('sit', 2)] };
  if (state.clock > state.nextGift && world.away < 60) return { name: 'gift', plan: giftPlan(state, dice.pick(['note', 'note', 'rose', 'leaf']), tools) };
  const prey = state.props.find((p) => PREY.includes(p.kind) && dice.chance(p.interest * (state.needs.energy > 0.15 ? 0.95 : 0.2)));
  if (prey) return { name: 'hunt', plan: huntPlan(state, prey, tools) };
  const box = state.props.find((p) => p.kind === 'box' && p.on === FLOOR);
  if (box && dice.chance(state.recent.includes('box') ? 0.08 : 0.6)) return { name: 'box', plan: boxPlan(state, box, tools) };
  const towel = state.props.find((p) => p.kind === 'towel' && p.on === FLOOR);
  if (towel && dice.chance(state.recent.includes('towel') ? 0.05 : 0.5)) return { name: 'towel', plan: towelPlan(state, towel, dice.between(90, 300)) };
  const idea = dice.weighted(IDEAS.map((item) => ({
    ...item, weight: item.weight(state, seen) * (item.loud && calm ? 0.1 : 1) * (state.recent.includes(item.name) ? 0.25 : 1),
  })));
  return { name: idea.name, plan: idea.plan(state, seen) };
}
