import { clamp, lerp, mixRgb, pack } from './raster.js';

const RIM = [104, 98, 26], GOLD = [190, 176, 78], LIME = [210, 208, 108], GLOW = [230, 236, 160]; // yellow green, paler around the pupil
const PUPIL = [6, 5, 10], SHINE = pack(255, 255, 255);
const NARROW = [0.2, 0.74], ROUND = [0.6, 0.72]; // half size of the pupil, slit and wide open
const FINE = 4;      // samples per dot, each way
const COVER = 0.45;  // share of a dot that has to lie inside the eye
export const EYE = 10;

/** Color at a point of the eye (both coordinates in [-1, 1]) or null outside it. */
function eyeColor(u, v, center, pupil) {
  if (u * u + v * v > 1) return null;
  const du = u - center[0], dv = v - center[1];
  if (Math.abs(du / pupil[0]) ** 3 + Math.abs(dv / pupil[1]) ** 3 < 1) return PUPIL;
  const f = clamp((Math.hypot(du, dv) - 0.25) / 0.85, 0, 1);
  const base = f < 0.35 ? mixRgb(GLOW, LIME, f / 0.35) : mixRgb(LIME, GOLD, (f - 0.35) / 0.65);
  const angle = Math.atan2(dv, du);
  const ray = Math.sin(13 * angle) * Math.sin(5 * angle + 1);
  const lined = mixRgb(base, ray < 0 ? GOLD : GLOW, 0.3 * Math.abs(ray));
  return mixRgb(lined, RIM, (0.3 * Math.max(0, v - 0.35)) / 0.65);
}

/** Pupil aligned to whole dots: [first dot, number of dots]. */
function snap(center, half, size) {
  const count = clamp(Math.round(half * size), 1, size - 2);
  return [clamp(Math.round(((center + 1) / 2) * size - count / 2), 1, size - 1 - count), count];
}

function paintEye(size, gazeX, gazeY, near, lid) {
  const slit = Math.max(NARROW[0], 2 / size);
  const half = [lerp(slit, ROUND[0], near), Math.min(lerp(NARROW[1], ROUND[1], near), 1 - 1.6 / size)];
  const aim = [gazeX * Math.max(0.14, 0.7 - 0.75 * half[0]), gazeY * Math.max(0.05, 0.92 - half[1])];
  const [x0, w] = snap(aim[0], half[0], size), [y0, h] = snap(aim[1], half[1], size);
  const center = [(2 * x0 + w) / size - 1, (2 * y0 + h) / size - 1], pupil = [w / size, h / size];
  const dots = [];
  const open = Math.round(size * (1 - lid));
  for (let y = 0; y < open; y++) {
    for (let x = 0; x < size; x++) {
      const inside = [];
      for (let n = 0; n < FINE * FINE; n++) {
        const u = (2 * (x + ((n % FINE) + 0.5) / FINE)) / size - 1;
        const v = (2 * (y + (Math.floor(n / FINE) + 0.5) / FINE)) / size - 1;
        const color = eyeColor(u, v, center, pupil);
        if (color) inside.push(color);
      }
      if (inside.length < COVER * FINE * FINE) continue;
      const mean = [0, 1, 2].map((i) => inside.reduce((sum, c) => sum + c[i], 0) / inside.length);
      dots.push([x, y, pack(...mean.map(Math.floor))]);
    }
  }
  const shineAt = [x0 + Math.floor(w / 4), y0 + h - 1 - Math.floor(h / 4)];
  const shiny = lid < 0.45 && w > 1;
  return dots.map(([x, y, c]) => (shiny && x === shineAt[0] && y === shineAt[1] ? [x, y, SHINE] : [x, y, c]));
}

const ready = new Map();
const rounded = (v, n) => Math.round(v * n) / n;

/** Dots [x, y from the bottom, color] of one open eye; every look is painted once and remembered. */
export function eyeDots({ gazeX, gazeY, near, lid }, size = EYE) {
  const look = [rounded(gazeX, 5), rounded(gazeY, 5), rounded(near, 5), rounded(lid, size)];
  const key = `${size}:${look.join(',')}`;
  if (!ready.has(key)) {
    if (ready.size > 400) ready.clear();
    ready.set(key, paintEye(size, ...look));
  }
  return ready.get(key);
}
