import { EDGE, pad, painted, plank, rope, shade } from './decor.js';
import { pack } from './raster.js';

/** Pictures of what a course for her is built from. Things she goes into have a back, and a front that is drawn over her. */
const WOOD = [214, 168, 112], CREAM = [236, 220, 196], PINK = [226, 150, 180], DARK = pack(62, 44, 60), DARKER = pack(44, 30, 44);
const wood = (u, v) => shade(WOOD, v === 0 ? 1.14 : (u * 5 + v * 7) % 19 === 0 ? 0.88 : 1 - v * 0.004);
const ballAt = (x, y, cx, cy, string) => {
  const far = Math.hypot(x - cx, y - cy);
  return far < 3.4 ? (far > 2.4 ? EDGE : pack(236, 112, 140)) : x === cx && y >= string && y < cy - 2 ? pack(150, 130, 140) : 0;
};
const merged = (back, front) => ({ ...back, dots: back.dots.map((dot, at) => front.dots[at] || dot) });

const post = painted(28, 46, (x, y) => plank(x, y, [2, 0, 24, 6], pad) || plank(x, y, [1, 41, 26, 5], pad) || plank(x, y, [9, 5, 10, 37], rope));

const tower = painted(72, 116, (x, y) => plank(x, y, [23, 2, 38, 6], pad) || plank(x, y, [8, 30, 30, 6], pad) || plank(x, y, [36, 58, 30, 6], pad)
  || plank(x, y, [5, 86, 30, 6], pad) || plank(x, y, [4, 111, 64, 5], pad) || plank(x, y, [16, 35, 8, 77], rope) || plank(x, y, [48, 7, 8, 105], rope)
  || ballAt(x, y, 34, 50, 36) || ballAt(x, y, 62, 78, 64));

export const HOUSE_W = 62, HOUSE_H = 84, HOLE_X = 30.5, HOLE_Y = 61, HOLE = 19; // its door is big enough for her ears
const holeAt = (x, y) => Math.hypot(x - HOLE_X, (y - HOLE_Y) * 1.02);
const houseBack = painted(HOUSE_W, HOUSE_H, (x, y) => plank(x, y, [28, 2, 32, 6], pad) || plank(x, y, [42, 7, 8, 28], rope)
  || (holeAt(x, y) < HOLE + 1 ? (y > HOLE_Y + 13 ? pack(196, 122, 150) : y < HOLE_Y - 10 ? DARKER : DARK) : 0) || ballAt(x, y, 32, 20, 8));
const HEART = ['.x.x.', 'xxxxx', 'xxxxx', '.xxx.', '..x..'];
const houseFront = painted(HOUSE_W, HOUSE_H, (x, y) => {
  const far = holeAt(x, y);
  if (far < HOLE) return 0;
  if (far < HOLE + 1.1) return EDGE;
  if (far < HOLE + 3) return shade(PINK, y < HOLE_Y ? 1.08 : 0.9);
  return plank(x, y, [2, 34, 58, 50], (u, v) => (v < 4 ? pad(u, v) : v === 4 ? shade(CREAM, 0.7)
    : HEART[v - 6]?.[u - 3] === 'x' ? pack(214, 90, 122) : shade(CREAM, (u * 3 + v * 5) % 13 === 0 ? 0.94 : 1.02 - v * 0.004)));
});

const stair = (x, y, [x0, h]) => plank(x, y, [x0, 39 - h, 21, h], (u, v) => (v < 4 ? pad(u, v) : v === 4 ? shade(WOOD, 0.72) : wood(u, v)));
const steps = painted(64, 39, (x, y) => stair(x, y, [43, 39]) || stair(x, y, [22, 26]) || stair(x, y, [1, 13]));

const shelf = painted(56, 12, (x, y) => plank(x, y, [0, 0, 56, 6], (u, v) => (v === 1 ? shade([176, 140, 160], 1.2) : v < 3 ? shade([176, 140, 160], 0.98) : wood(u, v)))
  || ([10, 45].some((at) => x >= at - 1 && x <= at + 1 && y > 5) ? EDGE : 0));

/** A long mat of rope that hooks onto the side of a window, seen from the side she climbs. */
const scratcher = painted(12, 84, (x, y) => plank(x, y, [0, 0, 12, 7], (u, v) => (v < 2 ? pad(u, v) : wood(u, v))) || plank(x, y, [2, 6, 8, 73], rope)
  || plank(x, y, [0, 78, 12, 6], wood));

/** The same mat in parts, for a side of any height: its top, pieces of rope, and its lower end. */
const strip = (h) => painted(12, h, (x, y) => (x === 2 || x === 9 ? EDGE : x > 2 && x < 9 ? rope(x - 2, y) : 0));
const matTop = painted(12, 7, (x, y) => plank(x, y, [0, 0, 12, 7], (u, v) => (v < 2 ? pad(u, v) : wood(u, v)))), matEnd = painted(12, 6, (x, y) => plank(x, y, [0, 0, 12, 6], wood));
const [LONG_ROPE, SHORT_ROPE] = [96, 24]; // its pattern repeats every three dots
/** Which parts a mat of this height is made of: [picture, dots from its top]. */
export function matParts(high) {
  const [from, to] = [7, high - 6], many = Math.max(0, Math.floor((to - from) / LONG_ROPE)), rest = from + many * LONG_ROPE;
  return [...Array.from({ length: many }, (_, n) => ['matLong', from + n * LONG_ROPE]), ...Array.from({ length: Math.ceil(Math.max(0, to - rest) / SHORT_ROPE) }, (_, n) => ['matShort', Math.min(rest + n * SHORT_ROPE, Math.max(from, rest + Math.ceil((to - rest - SHORT_ROPE) / 3) * 3))]), ['matTop', 0], ['matEnd', to]];
}

export const HAMMOCK_W = 96;
const FELT = [134, 158, 196], HAMMOCK_H = 30, sag = (x, deep, round = 2) => deep * (1 - Math.abs((x - 47.5) / 44) ** round);
const clothLow = (x) => 8 + sag(x, 20, 3.4);
/** The last row in which something in the hammock can be seen: above its cloth, and beside it above its hooks. */
export const clothEnd = Object.assign((x) => (x < 4 || x > HAMMOCK_W - 5 ? 3 : Math.floor(clothLow(x)) - 1), { high: HAMMOCK_H });
/** A cloth between two hooks, long enough for all of her. Its front is drawn over her, so that she lies in it. */
const cloth = (front) => painted(HAMMOCK_W, HAMMOCK_H, (x, y) => {
  if (x < 4 || x > HAMMOCK_W - 5) return plank(x, y, [x < 4 ? 0 : HAMMOCK_W - 4, 0, 4, 14], wood);
  const top = front ? 4 + sag(x, 12) : 4 + sag(x, 4), low = clothLow(x);
  if (y < top || y > low) return 0;
  if (y < top + 1 || y > low - 1) return EDGE;
  return shade(front ? FELT : [96, 116, 150], (front ? 1.16 : 1) - (y - top) * 0.02 + ((x + y) % 9 === 0 ? 0.07 : 0));
});
const [hammockBack, hammockFront] = [cloth(false), cloth(true)];

/** Boards on ropes between two posts. */
const bridge = painted(126, 32, (x, y) => {
  const middle = (x - 62.5) / 60, rail = Math.round(4 + 11 * (1 - middle * middle));
  if (x < 5 || x > 120) return plank(x, y, [x < 5 ? 0 : 121, 0, 5, 32], (u, v) => wood(u, v % 9));
  if (y >= 24 && y <= 29) { const u = (x - 5) % 8; return u === 7 ? (y === 26 ? shade([150, 120, 84], 0.9) : 0) : y === 24 || y === 29 || u === 0 || u === 6 ? EDGE : wood(x, y - 25); }
  if (y === rail || y === rail + 1) return shade([214, 184, 132], (x + y) % 3 === 0 ? 0.7 : 1);
  return (x - 5) % 16 === 3 && y > rail && y < 24 ? shade([214, 184, 132], y % 3 === 0 ? 0.66 : 0.9) : 0;
});

export const TUNNEL_W = 108, TUNNEL_H = 56;
const TUBE = (TUNNEL_H - 1) / 2, bulge = (y) => Math.sqrt(Math.max(0, 1 - ((y - TUBE) / TUBE) ** 2)); // how round the ends are at this height
const porthole = (x, y) => Math.hypot(x - 53.5, y - TUNNEL_H + 20);
const tunnelBack = painted(TUNNEL_W, TUNNEL_H, (x, y) => {
  const at = Math.min(Math.abs(x - 9), Math.abs(x - (TUNNEL_W - 10))), reach = 8 * bulge(y);
  if (porthole(x, y) < 13) return DARK;
  if (at > reach) return 0;
  return at > reach - 1.3 ? EDGE : y > TUNNEL_H - 7 ? pack(120, 84, 110) : y < 9 ? DARKER : DARK;
});
const tunnelFront = painted(TUNNEL_W, TUNNEL_H, (x, y) => {
  const inside = 9 + 8 * bulge(y), left = x - inside, right = TUNNEL_W - 1 - inside - x, hole = porthole(x, y);
  if (left < 0 || right < 0 || hole < 12) return 0;
  if (left < 1.2 || right < 1.2 || y === 0 || y === TUNNEL_H - 1 || hole < 13.1) return EDGE;
  const light = 1.16 - Math.abs(y - 11) * 0.013, u = Math.round(left + 0.4);
  if (left < 3.4 || right < 3.4 || hole < 15) return shade(CREAM, light);
  return shade(Math.floor((x - 9) / 11) % 2 ? PINK : CREAM, (x - 9) % 11 === 0 ? light * 0.8 : light + (u % 2 ? 0 : 0.01));
});

const hoop = (front) => painted(36, 66, (x, y) => {
  const [u, v] = [(x - 17.5) / 10, (y - 25.5) / 25], far = Math.hypot(u, v), angle = Math.atan2(v, u);
  const ring = far <= 1 && Math.hypot((x - 17.5) / 6.4, (y - 25.5) / 21.4) >= 1;
  if (ring && front === x < 18) return far > 0.95 ? EDGE : shade(Math.floor(((angle + Math.PI) * 14) / Math.PI) % 2 ? PINK : CREAM, front ? 1.06 : 0.86);
  if (front) return 0;
  return plank(x, y, [7, 61, 22, 5], pad) || plank(x, y, [16, 50, 4, 12], wood);
});

export const COURSE_ART = Object.freeze({
  post, tower, steps, shelf, bridge, scratcher, matTop, matEnd, matLong: strip(LONG_ROPE), matShort: strip(SHORT_ROPE), hammockBack, hammockFront, hammock: merged(hammockBack, hammockFront), houseBack, houseFront, house: merged(houseBack, houseFront),
  tunnelBack, tunnelFront, tunnel: merged(tunnelBack, tunnelFront), hoopBack: hoop(false), hoopFront: hoop(true), hoop: merged(hoop(false), hoop(true)),
});
