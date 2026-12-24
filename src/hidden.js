import { clothEnd, HAMMOCK_W, HOLE, HOLE_X, HOLE_Y, HOUSE_H, HOUSE_W, TUNNEL_H, TUNNEL_W } from './course.js';
import { ownerOf } from './things.js';
import { propOf, sizeOf } from './state.js';

/** What of her cannot be seen while she is in something, so that no ear, paw or whisker comes through a wall. */
const DOOR_OPENS = 52; // dots the round door seems wider while she slips through it
const SLIP_TIME = 0.24;
const BOXED = new Set(['box', 'purrBox', 'duck']), HOPPING = new Set(['gather', 'leap', 'land']);
const OVER_BOX = 12; // dots from its middle within which she jumps in or out of it
const GETTING_IN = new Set(['hang', 'pullUp', 'overTop', 'climb', 'leap', 'drop']);

/** The box she sits in, or jumps into or out of. */
export function boxAround(state) {
  const { cat, props } = state, sits = BOXED.has(cat.motion), size = sizeOf(state);
  if (!sits && !HOPPING.has(cat.motion)) return undefined;
  return props.find((prop) => prop.kind === 'box' && Math.abs(prop.x - cat.x) < (sits ? 27 : OVER_BOX) * size && (cat.on === null ? cat.y <= prop.y + 1 : prop.on === cat.on));
}

/** Each says for a dot at u, v of the picture of the thing, or beside it, whether it hides her there. */
const HIDES = {
  house: ({ shut }) => { const door = HOLE + (1 - shut) * DOOR_OPENS; return (u, v) => Math.hypot(u - HOLE_X, (v - HOLE_Y) * 1.02) >= door; },
  tunnel: () => (u, v) => u > 8 && u < TUNNEL_W - 9 && (v < 1 || v > TUNNEL_H - 2),
  box: () => (u, v) => v > 20 || (v > 9 && (u < 5 || u > 40)),
  hammock: () => (u, v) => v > clothEnd(u),
};
const SIZE_OF = { house: [HOUSE_W, HOUSE_H - 2], tunnel: [TUNNEL_W, TUNNEL_H - 2], box: [46, 21], hammock: [HAMMOCK_W, clothEnd.high] }; // how wide it is, and how far its top is above where it stands

/** The thing she is in right now. */
function around(state) {
  const { cat, props } = state;
  if (cat.slip) return propOf(state, cat.slip.id);
  if (cat.inside) return propOf(state, cat.inside);
  const box = boxAround(state);
  if (box) return box;
  return cat.on && !GETTING_IN.has(cat.motion) ? props.find((prop) => prop.kind === 'hammock' && ownerOf(cat.on) === prop.id) : undefined;
}

/** {key, hides(column, row)} for the dots of her picture whose top left corner is at x, y; null when all of her can be seen. */
export function hiddenPart(state, { x, y }, size) {
  const thing = around(state);
  if (!thing || !HIDES[thing.kind]) return null;
  const [w, up] = SIZE_OF[thing.kind], shut = state.cat.slip?.shut ?? 1;
  const [ox, oy] = [Math.round((x - thing.x) / size + w / 2), Math.round((y - thing.y) / size + up)], hides = HIDES[thing.kind]({ shut });
  return { key: `${thing.kind}${ox},${oy},${shut.toFixed(2)}`, hides: (column, row) => hides(column + ox, row + oy) };
}

/** The round door of her house closes around her when she goes in, and opens again when she comes out. */
export function slipThrough(state, { dt }) {
  const { inside, slip } = state.cat, house = propOf(state, inside)?.kind === 'house' ? inside : null;
  if (!house && !slip) return state;
  if (state.cat.motion === 'dangle') return { ...state, cat: { ...state.cat, slip: null } }; // picked up, she is out at once
  const shut = Math.min(1, Math.max(0, (slip?.shut ?? 0) + (house ? dt : -dt) / SLIP_TIME));
  return { ...state, cat: { ...state.cat, slip: house || shut > 0 ? { id: house ?? slip.id, shut } : null } };
}
export const isSlipping = ({ cat }) => Boolean(cat.slip) && cat.slip.shut < 1;
