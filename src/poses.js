import { lerp } from './raster.js';

/** Every pose is a flat list of numbers, so any two can be blended. Lengths are dots, angles radians. */
export const STAND = Object.freeze({
  hipX: -11, hipY: 15.5, hipR: 7.4, chestX: 9, chestY: 16, chestR: 7.4, midR: 6.9, arch: 0,
  headX: 9, headY: 12.5, roll: 0, yaw: 0.45, nod: 0,
  nfX: 9, nfY: 0, ffX: 14, ffY: 0, nhX: -14, nhY: 0, fhX: -8, fhY: 0,
  frontLegs: 1, hindLegs: 1, pawsUp: 0, peekL: 0, peekR: 0, peekX: 12,
  tail: 0.9, tailCurl: -0.5, tailWave: 0, tailLength: 27, tailFloor: 2.4, tailFront: 0,
  patchX: 0.55, patchY: -1, breath: 0, spin: 0, front: 0,
  gazeX: 0, gazeY: 0, near: 0.35, lid: 0, wink: 0, joy: 0, cross: 0,
  mouth: 0, tongue: 0, ears: 0, twitchL: 0, twitchR: 0, whiskers: 0,
});

export const POSE_KEYS = Object.freeze(Object.keys(STAND));
const of = (changes, base = STAND) => Object.freeze({ ...base, ...changes });

export const SIT = of({
  hipX: -6, hipY: 8.6, hipR: 8.6, chestX: 2.5, chestY: 17, chestR: 7.2, midR: 8.2, headX: 3.5, headY: 13.2, yaw: 0.2,
  nfX: 4.5, nfY: 0, ffX: 9.5, ffY: 0, nhX: -1, nhY: 0, fhX: 2, fhY: 0,
  tail: -0.4, tailCurl: 0.9, tailLength: 24, patchX: 0.5, patchY: 0.5,
});

export const LOAF = of({
  hipX: -9, hipY: 8.4, hipR: 8.4, chestX: 7, chestY: 8.4, chestR: 8.4, midR: 8.8, headX: 7, headY: 11, yaw: 0.25,
  frontLegs: 0, hindLegs: 0, peekL: 1, peekR: 1, peekX: 13, tail: -0.7, tailCurl: -2.45, tailFront: 1, tailLength: 25,
  patchX: 0.6, patchY: 0,
});

/** Small and round, all of her behind the front of a house or tunnel, her face at its hole. */
export const DEN = of({
  hipX: -3, hipY: 8.4, hipR: 8.4, chestX: 3, chestY: 8.4, chestR: 8.4, midR: 8.8, headX: 1, headY: 9.5, yaw: 0.05,
  frontLegs: 0, hindLegs: 0, peekL: 0, peekR: 0, tail: -0.7, tailCurl: -2.45, tailFront: 1, tailLength: 14, patchY: 0.5,
}, LOAF);

export const CURL = of({
  hipX: -8, hipY: 8.4, hipR: 8.6, chestX: 6, chestY: 7.8, chestR: 8, midR: 9, headX: 6, headY: 2.8, roll: -0.12, yaw: 0.1, nod: -0.12,
  frontLegs: 0, hindLegs: 0, peekL: 0, peekR: 0, tail: -0.7, tailCurl: -2.45, tailFront: 1, tailLength: 32,
  lid: 1, ears: 0.15, patchY: 40,
});

export const FLOP = of({
  hipX: -14, hipY: 7, hipR: 7.2, chestX: 5, chestY: 7, chestR: 7.4, midR: 6.8, headX: 13, headY: 4.6, roll: -0.2, yaw: 0.1,
  nfX: 15, nfY: 0, ffX: 20, ffY: 0, nhX: -3, nhY: 0, fhX: 1, fhY: 0,
  tail: -0.35, tailCurl: 0.5, tailLength: 26, patchX: 0.6, patchY: -2,
});

export const CROUCH = of({
  hipX: -12, hipY: 12, hipR: 7.6, chestX: 8, chestY: 8, chestR: 7.2, headX: 10, headY: 6, yaw: 0.45,
  nfX: 12, ffX: 17, nhX: -10, fhX: -5, tail: 0.1, tailCurl: -0.3, near: 1, ears: 0.1, patchY: -2,
});

export const BOW = of({
  hipX: -11, hipY: 18, hipR: 7.4, chestX: 9, chestY: 8, chestR: 7, midR: 6.6, headX: 9, headY: 6.5, yaw: 0.35,
  nfX: 22, ffX: 26, nhX: -13, fhX: -8, tail: 1.5, tailCurl: -0.8, lid: 1, mouth: 0, patchY: -2,
});

export const LEAP = of({
  hipX: -13, hipY: 14, hipR: 7.2, chestX: 9, chestY: 19, chestR: 7.2, headX: 10, headY: 10.5, yaw: 0.45, roll: 0.1,
  nfX: 23, nfY: 13, ffX: 26, ffY: 16, nhX: -24, nhY: 1, fhX: -21, fhY: -1, tail: 0.2, tailCurl: 0.3, near: 0.9, tailFloor: -20,
});

/** Straight up: as long as she can make herself, paws towards the edge above. */
export const TALL = of({
  hipX: -4, hipY: 12, hipR: 7.2, chestX: 1, chestY: 31, chestR: 6.8, midR: 6.5, headX: 1, headY: 12.5, yaw: 0.35, nod: 0.14,
  nfX: 11, nfY: 46, ffX: 16, ffY: 48, nhX: -8, nhY: -4, fhX: -2, fhY: -5, tail: -1.1, tailCurl: 0.3, near: 0.95, gazeY: 0.9, tailFloor: -40,
});

/** The highest point of a jump: everything pulled in. */
export const TUCK = of({
  hipX: -9, hipY: 15, chestX: 8, chestY: 18, headX: 10, headY: 10.5, yaw: 0.45, arch: 2, nfX: 13, nfY: 9, ffX: 17, ffY: 10,
  nhX: -7, nhY: 7, fhX: -2, fhY: 7, tail: 0.6, tailCurl: 0.2, near: 0.9, tailFloor: -30,
});

/** Coming down: front paws first. */
export const REACH = of({
  hipX: -10, hipY: 22, chestX: 8, chestY: 15, headX: 10, headY: 10, yaw: 0.45, nod: -0.12, nfX: 15, nfY: -1, ffX: 19, ffY: 0,
  nhX: -13, nhY: 9, fhX: -8, fhY: 10, tail: 1.2, tailCurl: 0.3, near: 0.95, gazeY: -0.7, tailFloor: -30,
});

export const HANG_DROP = 46; // dots from the edge down to her feet when she has caught it
/** Hanging from an edge at height 0 by her front paws, eyes just above it. */
export const HANG = of({
  hipX: -3, hipY: -28, hipR: 7.6, chestX: 0, chestY: -11, chestR: 7, midR: 6.9, headX: 0, headY: 13, yaw: 0.4, nod: 0.08,
  nfX: 13, nfY: 0, ffX: 18, ffY: 0, nhX: -5, nhY: -43, fhX: 2, fhY: -42, tail: -1.15, tailCurl: 0.3, tailLength: 22, near: 1, ears: 0.15, tailFloor: -46,
});
/** Half way up: chest over the edge, hind legs still looking for something to stand on. */
export const HAUL = of({
  hipX: -7, hipY: -9, hipR: 7.6, chestX: 7, chestY: 9, chestR: 7.2, headX: 7, headY: 11, yaw: 0.45,
  nfX: 11, nfY: 0, ffX: 17, ffY: 0, nhX: -12, nhY: -22, fhX: -3, fhY: -17, tail: 0.2, tailCurl: 0.4, near: 0.9, ears: 0.2, tailFloor: -40,
});

export const GATHER = of({
  hipX: -10, hipY: 8.6, hipR: 8, chestX: 7, chestY: 9.6, headX: 8, headY: 10, nod: 0.12, yaw: 0.45, nfX: 10, ffX: 15, nhX: -7, fhX: -2,
  tail: 0.1, tailCurl: -0.2, near: 0.95, gazeY: 0.5, patchY: -2,
});

export const SKID = of({
  hipX: -13, hipY: 10, hipR: 7.8, chestX: 5, chestY: 14.5, headX: 7, headY: 12, yaw: 0.45, nfX: 17, ffX: 22, nhX: -4, fhX: 1,
  tail: 0.9, tailCurl: 0.6, near: 0.9, ears: 0.35,
});

/** Flat on the floor with the hind legs out behind her. */
export const SPLOOT = of({
  hipX: -12, hipY: 6.6, hipR: 7, chestX: 6, chestY: 6.8, chestR: 7.2, midR: 6.6, headX: 11, headY: 5.4, yaw: 0.3, lid: 0.4,
  nfX: 21, nfY: 0, ffX: 25, ffY: 0, nhX: -27, nhY: 0, fhX: -23, fhY: 0, tail: 0.25, tailCurl: 0.4, patchY: -2,
});

/** On tiptoe with a round back, as when something startles her. */
export const ARCH = of({
  hipX: -8, hipY: 19, chestX: 6, chestY: 19, arch: 5, midR: 7.4, headX: 11, headY: 7, yaw: 0.4, nfX: 7, ffX: 11, nhX: -10, fhX: -5,
  tail: 1.5, tailCurl: 0.1, ears: 0.8, near: 1,
});

export const DROP = of({
  hipX: -11, hipY: 20, chestX: 9, chestY: 15, headX: 9, headY: 11.5, yaw: 0.4, nfX: 14, nfY: -2, ffX: 18, ffY: 0,
  nhX: -11, nhY: 5, fhX: -6, fhY: 6, tail: 1.5, tailCurl: 0.5, near: 1, ears: 0.35, tailFloor: -20,
});

/** Held by the scruff: long body, dangling feet, a rather unimpressed face. */
export const DANGLE = of({
  hipX: -3, hipY: 9, hipR: 7.4, chestX: 0, chestY: 25, chestR: 6.9, midR: 7, headX: 2, headY: 13, yaw: 0.05,
  nfX: 4, nfY: 11, ffX: 9, ffY: 12, nhX: -3, nhY: -7, fhX: 5, fhY: -6, tail: -1.1, tailCurl: 1.2, tailLength: 24, tailFloor: -21,
  near: 0.7, ears: 0.25, lid: 0.1, patchX: 0.35, patchY: 2,
});

export const REAR = of({
  hipX: -5, hipY: 10, hipR: 8.2, chestX: 2, chestY: 23, chestR: 7, midR: 7.6, headX: 4, headY: 12.8, yaw: 0.4,
  nfX: 14, nfY: 22, ffX: 16, ffY: 28, nhX: -3, nhY: 0, fhX: 3, fhY: 0, tail: -0.1, tailCurl: 0.4, near: 0.9, patchX: 0.5, patchY: 0,
});

/** On her back, belly up, paws in the air. */
export const BELLY = of({
  hipX: -13, hipY: 7.4, hipR: 7.6, chestX: 4, chestY: 7.6, chestR: 7.6, midR: 7.2, headX: 15.5, headY: 5.2, roll: -1.25, yaw: -0.1,
  nfX: 3, nfY: 16, ffX: 10, ffY: 17, nhX: -15, nhY: 17, fhX: -8, fhY: 18, tail: -0.3, tailCurl: 0.3, near: 0.8, patchX: 0.1, patchY: 3,
});

export const EAT = of({
  hipX: -11, hipY: 14, chestX: 7, chestY: 11, chestR: 7.2, headX: 12, headY: 3.4, yaw: 0.4, nod: -0.16, nfX: 6, ffX: 11,
  nhX: -13, fhX: -8, tail: 0.6, tailCurl: -0.9, lid: 0.55,
});

export function blend(from, to, f) {
  if (f >= 1) return to;
  const mixed = {};
  for (const key of POSE_KEYS) mixed[key] = lerp(from[key], to[key], f);
  return mixed;
}
