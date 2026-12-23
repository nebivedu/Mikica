import { pack } from './raster.js';

export const EDGE = pack(52, 34, 40);
export const shade = ([r, g, b], by) => pack(...[r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v * by)))));

/** A picture painted dot by dot: paint(x, y) gives a color or 0. */
export function painted(w, h, paint) {
  const dots = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dots[y * w + x] = paint(x, y);
  return { w, h, dots };
}
/** A plank with a dark outline; inside gives its color. */
export const plank = (x, y, [x0, y0, w, h], inside) => {
  if (x < x0 || y < y0 || x >= x0 + w || y >= y0 + h) return 0;
  const border = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1;
  return border ? EDGE : inside(x - x0, y - y0);
};

const CARD = [214, 168, 112];
/** A closed parcel, good for building stairs. */
export const parcel = painted(38, 25, (x, y) => plank(x, y, [0, 0, 38, 25], (u, v) => {
  if (v <= 3) return u > 14 && u < 21 ? shade(CARD, 1.16) : shade(CARD, 1.08); // the lid, seen a little from above
  if (v === 4) return shade(CARD, 0.72);
  if (u > 14 && u < 21 && v < 12) return shade(CARD, 1.14);
  if (u > 24 && u < 33 && v > 13 && v < 20) return (v === 15 || v === 17) && u > 25 && u < 31 ? shade(CARD, 0.6) : pack(246, 240, 228);
  return shade(CARD, (u * 7 + v * 3) % 17 === 0 ? 0.9 : 1 - v * 0.006);
}));

const BOOKS = [[[1, 9, 35, 5], [74, 116, 158]], [[3, 5, 31, 5], [206, 92, 98]], [[0, 1, 34, 5], [106, 150, 104]]];
export const books = painted(37, 14, (x, y) => BOOKS.reduce((found, [box, color], n) => found || plank(x, y, box, (u, v) => {
  if (u > box[2] - 8) return v % 2 ? pack(244, 236, 216) : pack(220, 208, 184); // pages
  if (u === 5 || u === 7) return shade(color, 1.35);
  return u > 11 && u < 18 + n && v === 1 ? pack(240, 214, 140) : shade(color, v === 0 ? 1.18 : 0.96);
}), 0));

const PLUSH = [122, 150, 186];
export const cushion = painted(46, 11, (x, y) => {
  const [u, v] = [(x - 22.5) / 23, (y - 5.4) / 5.6], d = Math.abs(u) ** 3.2 + Math.abs(v) ** 2.4;
  if (d > 1) return 0;
  if (Math.abs(u) ** 3.2 * 1.18 + Math.abs(v) ** 2.4 * 1.5 > 1.02) return pack(44, 56, 82);
  if (y === 6) return shade(PLUSH, 0.72); // the seam
  const heart = [[-1, 3], [1, 3], [-2, 4], [-1, 4], [0, 4], [1, 4], [2, 4], [-1, 5], [0, 5], [1, 5]].some(([hx, hy]) => Math.abs(x - 22 - hx) < 0.5 && y - 0 === hy);
  return heart ? pack(246, 216, 226) : shade(PLUSH, 1.2 - y * 0.045 + ((x * 5 + y * 3) % 11 === 0 ? 0.07 : 0));
});

const TREE = [176, 140, 160], ROPE = [214, 184, 132];
export const pad = (u, v) => shade(TREE, v <= 1 ? 1.22 : 0.96);
export const rope = (u, v) => shade(ROPE, (v + (u > 3 ? 1 : 0)) % 3 === 0 ? 0.74 : u < 2 ? 1.08 : 0.96);
/** Two platforms on posts wound with rope, and a ball on a string. */
export const tree = painted(56, 60, (x, y) => {
  const ball = Math.hypot(x - 6, y - 43);
  return plank(x, y, [17, 0, 35, 6], pad) || plank(x, y, [1, 28, 29, 6], pad) || plank(x, y, [6, 55, 44, 5], pad)
    || plank(x, y, [33, 5, 8, 51], rope) || plank(x, y, [16, 33, 7, 23], rope)
    || (ball < 3.4 ? (ball > 2.4 ? EDGE : pack(236, 112, 140)) : 0) || (x === 6 && y > 33 && y < 41 ? pack(150, 130, 140) : 0);
});

const FISH = ['..oo..o', '.ooooOo', 'okoooO.', '.ooooOo', '..oo..o'];
export const BOWL_FRAMES = 8;
/** A goldfish swimming its rounds: to the right in the first half of the frames, back in the second. */
export const fishbowl = (frame) => {
  const right = frame < BOWL_FRAMES / 2, step = right ? frame : BOWL_FRAMES - 1 - frame, fx = 4 + step * 2, fy = 8 + (frame % 2);
  return painted(20, 18, (x, y) => {
    const d = Math.hypot((x - 9.5) / 9.9, (y - 9) / 8.9), rim = y >= 1 && y <= 2 && x > 3 && x < 16;
    if (rim) return y === 1 ? pack(226, 242, 248) : pack(120, 160, 180);
    if (d > 1 || y < 2) return 0;
    if (d > 0.88) return y < 5 ? pack(190, 220, 232) : pack(96, 146, 172);
    const [u, v] = [right ? 6 - (x - fx) : x - fx, y - fy], scale = FISH[v]?.[u];
    if (scale === 'o') return pack(244, 140, 58);
    if (scale === 'O') return pack(204, 92, 38);
    if (scale === 'k') return pack(40, 26, 30);
    if (y > 14) return (x * 3 + y) % 4 ? pack(222, 198, 152) : pack(190, 160, 116);
    if (y > 9 && (x === 15 || (x === 16 && y > 11))) return pack(84, 156, 96);
    if (y < 5) return pack(222, 240, 246);
    return x === 5 && y < 9 ? pack(224, 244, 250) : pack(150, 204, 224);
  });
};
