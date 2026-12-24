import { clamp, lerp, smooth } from './raster.js';
import { ARCH, blend, CROUCH, GATHER, HANG, HAUL, LEAP, REACH, SIT, SKID, STAND, TALL, TUCK } from './poses.js';

const CIRCLE = Math.PI * 2;
/** A pose between several, each at its own moment: [[0, A], [0.2, B], ...]. */
export function between(t, frames) {
  const n = frames.findIndex(([at]) => at > t);
  if (n === 0) return frames[0][1];
  if (n < 0) return frames.at(-1)[1];
  const [[from, a], [to, b]] = [frames[n - 1], frames[n]];
  return blend(a, b, smooth((t - from) / (to - from)));
}

/** Where a paw is during a footfall: on the ground it goes back as fast as she goes forward, so it never slides. */
function paw(phase, cycle, ground, lift) {
  const f = ((phase % 1) + 1) % 1, half = (cycle * ground) / 2;
  if (f < ground) return [lerp(half, -half, f / ground), 0];
  const g = (f - ground) / (1 - ground);
  return [lerp(-half, half, smooth(g)), lift * Math.sin(Math.PI * g ** 0.8)];
}

/** Dots covered by one full footfall cycle. */
export const CYCLES = Object.freeze({ sneak: 20, walk: 26, trot: 44, run: 80 });
const footfall = (gait, phase, shifts, ground, lift) => shifts.map((shift) => paw(phase + shift, CYCLES[gait], ground, lift));

/** Hind, front, hind, front: one paw after the other, shoulders and hips taking turns. */
function walk(t, { phase }) {
  const [nh, nf, fh, ff] = footfall('walk', phase, [0, 0.25, 0.5, 0.75], 0.62, 4.5);
  const [hips, chest] = [Math.cos(phase * 2 * CIRCLE), Math.cos((phase * 2 + 0.5) * CIRCLE)];
  return {
    ...STAND, hipY: STAND.hipY + 0.8 * hips, chestY: STAND.chestY + 0.6 * chest, headY: STAND.headY - 0.5 * chest, headX: STAND.headX + 0.5 * chest,
    arch: 0.4 * hips, nhX: -12.5 + nh[0], nhY: nh[1], fhX: -8.5 + fh[0], fhY: fh[1], nfX: 9 + nf[0], nfY: nf[1], ffX: 13 + ff[0], ffY: ff[1],
    tail: 1.15 + 0.08 * Math.sin(phase * CIRCLE), tailCurl: -0.9, tailWave: 0.25 * Math.sin(phase * CIRCLE), yaw: 0.5,
  };
}

/** Opposite paws together, with a light bounce. */
function trot(t, { phase }) {
  const [nh, nf, fh, ff] = footfall('trot', phase, [0, 0.52, 0.5, 0.02], 0.44, 6);
  const bounce = Math.cos(phase * 2 * CIRCLE);
  return {
    ...STAND, hipY: STAND.hipY + 1.1 * bounce, chestY: STAND.chestY + 1.1 * bounce, headX: 10, headY: 12 - 0.7 * bounce,
    nhX: -12.5 + nh[0], nhY: nh[1], fhX: -8.5 + fh[0], fhY: fh[1], nfX: 9 + nf[0], nfY: nf[1], ffX: 13 + ff[0], ffY: ff[1],
    tail: 1, tailCurl: -0.6, tailWave: 0.4 * Math.sin(phase * 2 * CIRCLE), yaw: 0.5, near: 0.5,
  };
}

/** A gallop: hind legs push together, front legs catch, and her back bends and stretches in between. */
function run(t, { phase }) {
  const [nh, fh, nf, ff] = footfall('run', phase, [0, 0.09, 0.45, 0.55], 0.3, 9);
  const [stretch, height] = [Math.sin((phase - 0.05) * CIRCLE), Math.cos((phase - 0.3) * 2 * CIRCLE)];
  return {
    ...STAND, hipX: -11 - 2 * stretch, chestX: 9 + 2 * stretch, hipY: 14 + 2.2 * Math.cos((phase - 0.1) * CIRCLE), chestY: 14.5 - 2.2 * Math.cos((phase - 0.1) * CIRCLE),
    arch: 1.2 - 3 * stretch, headX: 11.5, headY: 9.5 + 0.8 * height, yaw: 0.55,
    nhX: -8 + nh[0] - 4 * stretch, nhY: nh[1] + Math.max(0, height), fhX: -4 + fh[0] - 4 * stretch, fhY: fh[1] + Math.max(0, height),
    nfX: 9 + nf[0] + 4 * stretch, nfY: nf[1] + Math.max(0, height), ffX: 13 + ff[0] + 4 * stretch, ffY: ff[1] + Math.max(0, height),
    tail: 0.35 + 0.15 * stretch, tailCurl: -0.2, tailWave: 0.5 * stretch, ears: 0.3, near: 0.9,
  };
}

/** Belly near the ground, only her shoulders moving. */
function sneak(t, { phase }) {
  const [nh, nf, fh, ff] = footfall('sneak', phase, [0, 0.25, 0.5, 0.75], 0.7, 3);
  const roll = Math.sin(phase * 2 * CIRCLE);
  return {
    ...CROUCH, hipY: 9.5 + 0.5 * roll, chestY: 9 - 0.7 * roll, headX: 12, headY: 4.5 + 0.7 * roll, near: 1,
    nhX: -11 + nh[0], nhY: nh[1], fhX: -6 + fh[0], fhY: fh[1], nfX: 9 + nf[0], nfY: nf[1], ffX: 14 + ff[0], ffY: ff[1], tail: -0.1, tailCurl: 0.2, tailWave: 0.3 * roll,
  };
}

/** Up long, at the top pulled in, down front paws first. The steeper the jump, the more upright she is; towards an edge she stays long until her paws have it. */
function leap(t, { vx = 0, vy = 0, size = 1, grab }) {
  if (grab?.edge) return TALL;
  const up = clamp(-vy / size / 380, -1, 1), steep = smooth((Math.abs(vy) / (Math.abs(vx) + 1) - 1.6) / 3);
  return up > 0 ? blend(TUCK, blend(LEAP, TALL, steep), smooth(up * 1.6)) : blend(TUCK, REACH, smooth(-up * 1.8));
}

const TOUCH = Object.freeze({ ...REACH, hipY: 20, chestY: 9, headX: 10, headY: 8.5, nfY: 0, ffY: 0, nhY: 5, fhY: 6, nhX: -10, fhX: -5, tailFloor: STAND.tailFloor });
const SOAK = Object.freeze({ ...CROUCH, hipY: 9.5, chestY: 9.5, headY: 7, near: 0.6 });
/** Front paws, then hind paws, then a deep knee bend that takes the weight. */
const land = (t) => between(t, [[0, REACH], [0.05, TOUCH], [0.15, SOAK], [0.38, STAND]]);

/** Straight up at a toy above her, as long as she can make herself, until her paws have it. */
const snatch = (t) => ({ ...TALL, nfX: TALL.nfX + 2 * Math.sin(t * 26), ffX: TALL.ffX - 2 * Math.sin(t * 26), nhY: TALL.nhY - 2 * smooth(t / 0.3) });

/** Holding on with her claws while the hind legs kick. */
function hang(t) {
  const kick = Math.sin(t * 15);
  return { ...HANG, hipX: HANG.hipX + 1.2 * Math.sin(t * 7), nhY: HANG.nhY + 5 * Math.max(0, kick), fhY: HANG.fhY + 5 * Math.max(0, -kick), nhX: HANG.nhX + 2 * kick, fhX: HANG.fhX - 2 * kick, tailWave: Math.sin(t * 8) };
}
const KNEELING = Object.freeze({ ...CROUCH, hipY: 10, near: 0.8 });
const pullUp = (t, { low }) => between(t, [[0, HANG], [0.3, HAUL], [0.52, KNEELING], [0.8, low ? CROUCH : STAND]]);
/** From the side of a window over its corner: chest first, then the hind legs follow. */
const overTop = (t, { low }) => between(t, [[0, HAUL], [0.3, KNEELING], [0.7, low ? CROUCH : STAND]]);
/** Gets up from lying: first her hips, then her chest. */
const rise = (t) => between(t, [[0, { ...CROUCH, hipY: 14.5, chestY: 9, headX: 9, headY: 8, near: 0.5 }], [0.2, { ...CROUCH, hipY: 15.5, chestY: 10, headX: 9, headY: 9, near: 0.4 }], [0.4, STAND]]);

/** Judges how high it is: head up, bobbing a little. */
function lookUp(t) {
  const bob = Math.sin(t * 9) * smooth(t / 0.3);
  return { ...SIT, headX: 2 + 0.6 * bob, headY: 13.6 + 0.4 * bob, nod: 0.3, gazeY: 1, near: 0.95, yaw: 0.25, tail: -0.3, tailWave: 0.9 * Math.sin(t * 6) };
}

/** Leans over the edge to see where she will land. */
const lookDown = (t) => ({ ...STAND, hipX: -10, chestX: 11, chestY: 11.5, headX: 12, headY: 3 + 0.5 * Math.sin(t * 8), nod: -0.2, gazeY: -1, near: 0.95, nfX: 13, ffX: 18, tail: 1, tailCurl: 0.3, tailWave: 0.6 * Math.sin(t * 5) });

export const GAITS = Object.freeze({
  walk, trot, run, sneak, leap, snatch, land, hang, pullUp, overTop, rise, lookUp, lookDown,
  gather: () => GATHER,
  skid: (t) => ({ ...SKID, tailWave: Math.sin(t * 12) }),
  arch: (t) => ({ ...ARCH, tailWave: 0.4 * Math.sin(t * 14), headX: 11 - smooth(t / 0.3) }),
});
