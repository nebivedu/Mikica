import { step } from '../src/game.js';
import { readWorld } from '../src/world.js';
import { begin, createState, propOf, withCat } from '../src/state.js';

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

export const handAt = (x, y, windows = [], more = {}) => desk({ cursor: { x, y }, away: 0, windows, ...more });
/** Dragged out of the panel, held for a moment and let go; x and y are where the hand is, in the middle of the piece. */
export const put = (state, kind, x, y, windows = []) => live(live(state, 0.2, { world: handAt(x, y, windows, { pressed: true }), events: [{ type: 'take', id: `climb.${kind}`, x, y }] }), 0.3, { world: handAt(x, y, windows), events: [{ type: 'up' }] });
export const drag = (state, id, x, y, windows = []) => {
  const { x: px, y: py } = propOf(state, id), down = live(state, 0.05, { world: handAt(px, py - 4, windows, { pressed: true }), events: [{ type: 'down', x: px, y: py - 4, target: id }] });
  return live(live(down, 0.2, { world: handAt(x, y - 4, windows, { pressed: true }) }), 0.1, { world: handAt(x, y - 4, windows), events: [{ type: 'up' }] });
};
