import { step } from '../src/game.js';
import { readWorld } from '../src/world.js';
import { begin, createState, withCat } from '../src/state.js';

export const DT = 1 / 30, FLOOR_Y = 830;
export const desk = (changes = {}) => readWorld({ w: 1440, h: 900, floor: FLOOR_Y, top: 25, cursor: { x: 700, y: 300 }, away: 10, hour: 14, ...changes });
export const box = (changes = {}) => ({ id: 'w', x: 300, y: 500, w: 700, h: 300, ...changes });
export const choose = (id) => [{ type: 'choose', id }];

/** On the floor, or wherever changes say, with nothing planned. */
export const placed = (changes = {}, seed = 3) => begin(withCat({ ...createState({ seed, world: desk(), notes: ['one'] }), nextGift: 1e9, nextMeow: 1e9, turn: -1 },
  { x: 700, y: FLOOR_Y, vy: 0, on: 'floor', aim: null, motion: 'sit', motionT: 1, ...changes }), 'watch', []);
export const doing = (state, ...plan) => begin(state, 'watch', plan);

/** Lives for some seconds; world may be a function (state, n) and until ends it early. */
export function live(state, seconds, { world = desk(), events = [], each, until } = {}) {
  let now = state;
  for (let n = 0; n < seconds / DT; n++) {
    now = step(now, typeof world === 'function' ? world(now, n) : world, n === 0 ? events : [], DT);
    each?.(now, n);
    if (until?.(now)) return now;
  }
  if (until) throw new Error(`never happened in ${seconds} s; she was doing ${now.doing} (${now.cat.motion}) on ${now.cat.on}`);
  return now;
}
