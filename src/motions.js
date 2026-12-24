import { clamp, lerp, smooth } from './raster.js';
import { BELLY, BOW, CURL, DEN, DANGLE, DROP, EAT, FLOP, LOAF, REAR, SIT, SPLOOT, STAND, CROUCH, blend } from './poses.js';
import { between, GAITS } from './gaits.js';
import { turned } from './springs.js';
import { scatter } from './rng.js';

const TAU = Math.PI * 2;
const wave = (t, seconds, shift = 0) => Math.sin((t / seconds + shift) * TAU);
const pulse = (t, start, end, soft = 0.2) => smooth((t - start) / soft) * smooth((end - t) / soft);
/** Comes and goes: for the first part of every period it rises to 1 and falls again. */
const now = (t, every, long, shift = 0) => pulse((t + shift) % every, 0, long, long / 3);

/** Washing: a paw and then her face, her chest, her side, or a hind leg up in the air. */
function groom(t) {
  const cycle = t % 4.4, wiping = smooth((cycle - 2.2) / 0.3) * smooth((4.2 - cycle) / 0.3), lick = wave(cycle, 0.42);
  const licking = {
    ...SIT, nfX: 13.5, nfY: 18 + 0.8 * lick, pawsUp: 1, headX: 4.5, headY: 11.8, nod: -0.12 + 0.05 * lick, yaw: 0.35, lid: 0.55, gazeY: -0.8,
    tongue: lick > 0 ? 0.9 : 0, roll: -0.08,
  };
  const rub = wave(cycle, 0.6);
  const wipe = { ...SIT, nfX: 14 + rub, nfY: 27 + 3.5 * rub, pawsUp: 1, headX: 5, headY: 11.8, roll: -0.24 - 0.05 * rub, lid: 1, nod: -0.05, twitchR: 0.1 * rub };
  return blend(licking, wipe, wiping);
}

function groomChest(t) {
  const lick = wave(t, 0.5), rest = now(t, 3.4, 0.9);
  const low = { ...SIT, headX: 5, headY: 7.8 + 1.4 * lick, nod: -0.26 + 0.06 * lick, yaw: 0.2, lid: 0.7, gazeY: -1, tongue: lick < 0.2 ? 1 : 0, chestY: 17.5 };
  return blend(low, { ...SIT, headY: 11, lid: 0.4 }, rest);
}

function groomSide(t) {
  const lick = wave(t, 0.46);
  return { ...SIT, headX: -4 + 0.8 * lick, headY: 7.5 + 1.2 * lick, yaw: -0.6, nod: -0.2, roll: 0.22, lid: 0.7, gazeY: -0.9, tongue: lick < 0.1 ? 1 : 0, chestX: 3.5, tailWave: 0.4 * wave(t, 2) };
}

function groomLeg(t) {
  const lick = wave(t, 0.5);
  return {
    ...SIT, hipX: -6, hipY: 8.5, chestX: -2, chestY: 16.5, headX: 7, headY: 1.5 + lick, nod: -0.24, yaw: 0.5, roll: -0.2, lid: 0.7, gazeY: -0.8, tongue: lick < 0.1 ? 1 : 0,
    fhX: 24, fhY: 21 + 0.6 * lick, pawsUp: 2, nhX: 6, nfX: 0, ffX: 6, tail: -0.35, tailCurl: 0.5,
  };
}

function scratch(t) {
  const kick = wave(t, 0.16);
  return {
    ...SIT, pawsUp: 2, nhX: -4 + 1.2 * kick, nhY: 24 + 2.4 * kick, headX: 5, headY: 11.5, roll: 0.34, lid: 1, yaw: 0.3, nod: 0.05,
    twitchR: 0.1 * kick, hipX: -5, tailWave: 0.5 * wave(t, 0.5),
  };
}

function knead(t) {
  const press = wave(t, 1.05);
  return {
    ...STAND, hipY: 12.5, hipX: -10, chestY: 13 + 0.5 * press, chestX: 8, headX: 8, headY: 11.6, yaw: 0.3, nhX: -12, fhX: -7,
    nfX: 10, nfY: Math.max(0, press) * 4.5, ffX: 15.5, ffY: Math.max(0, -press) * 4.5, lid: 0.6, roll: 0.06 * press, tail: 0.7, tailCurl: -0.9,
    tailWave: 0.4 * wave(t, 2.2),
  };
}

function yawn(t) {
  const open = pulse(t, 0.25, 1.7, 0.45);
  return { ...SIT, mouth: open, lid: open > 0.25 ? 1 : 0.3, nod: 0.22 * open, ears: 0.7 * open, roll: 0.07 * open, headY: SIT.headY + 1.2 * open };
}

/** Front end down, bottom up, claws out. */
function bow(t) {
  const down = smooth(t / 0.7) * smooth((2.9 - t) / 0.6), back = pulse(t, 0.7, 2.3, 0.4);
  const low = { ...BOW, nfX: 22 + 2.5 * back, ffX: 26 + 2.5 * back, hipY: BOW.hipY + 1.5 * back, mouth: 0.55 * back, ears: 0.4 * back, tailWave: 0.4 * wave(t, 0.8) };
  return blend(STAND, low, down);
}

/** Then the other end: leaning forward with one hind leg far behind her. */
function stretch(t) {
  const out = pulse(t, 0.1, 1.9, 0.5);
  const long = { ...STAND, hipX: -8, hipY: 14.5, chestX: 12, chestY: 16, headX: 9, headY: 13.5, nod: 0.15, lid: 0.95, nhX: -27, nhY: 4 + 0.8 * wave(t, 0.18) * out, fhX: -7, nfX: 11, ffX: 16, tail: 0.5, tailCurl: -0.4 };
  return blend(STAND, long, out);
}

function meow(t) {
  const open = pulse(t, 0.05, 0.62, 0.14);
  return { ...SIT, mouth: 0.85 * open, nod: 0.12 * open, lid: 0.35 * open, headY: SIT.headY + open, headX: SIT.headX + 0.8 * open };
}

/** The little noises cats make at birds they cannot reach. */
const chatter = (t) => ({ ...SIT, near: 1, gazeY: 0.5, nod: 0.1, headX: 5, headY: 13.8, mouth: t % 1.3 < 0.8 ? 0.28 + 0.24 * wave(t, 0.11) : 0, tailWave: 1.1 * wave(t, 0.5), ears: -0.1 });

function eat(t) {
  const chew = wave(t, 0.34), up = now(t, 3.1, 0.9);
  const low = { ...EAT, headY: EAT.headY + 0.8 * chew, nod: EAT.nod - 0.05 * chew, mouth: chew > 0.1 ? 0.35 : 0, lid: 0.5, gazeY: -1, tailWave: 0.5 * wave(t, 1.6) };
  return blend(low, { ...low, headY: EAT.headY + 5, nod: 0, lid: 0.3, gazeY: 0, roll: 0.1 * chew }, up);
}

function drink(t) {
  const lap = wave(t, 0.3);
  return { ...EAT, headY: EAT.headY + 0.4 * lap, tongue: lap > -0.2 ? 1 : 0, lid: 0.5, gazeY: -1, tailWave: 0.4 * wave(t, 2) };
}

/** After a meal: tongue around her mouth, very pleased. */
const lickLips = (t) => ({ ...SIT, tongue: t % 0.9 < 0.4 ? 1 : 0, lid: 0.55, nod: 0.08 * wave(t, 0.9), roll: 0.06 * wave(t, 1.8), headY: SIT.headY + 0.4 * wave(t, 0.9) });

function lick(t, { reach }) {
  const lap = wave(t, 0.36);
  const base = reach > 0.5 ? { ...REAR, nfX: 13, nfY: 25, ffX: 17, ffY: 27, yaw: 0.5 } : { ...SIT, yaw: 0.5, headX: 6 };
  return { ...base, nod: 0.12 + 0.05 * lap, tongue: lap > -0.1 ? 1 : 0, lid: 0.55, roll: 0.04 * lap };
}

/** Nose down, short breaths, a step nearer now and then. */
const sniff = (t) => ({ ...STAND, chestY: 12.5, chestX: 10, headX: 12, headY: 4.5 + 0.7 * wave(t, 0.28) * now(t, 1.1, 0.8), nod: -0.1, near: 0.8, gazeY: -0.6, nfX: 11, ffX: 16, whiskers: 0.3 * wave(t, 0.28), tail: 0.7, tailWave: 0.5 * wave(t, 1.9) });

function stalk(t) {
  const wiggle = t > 0.35 ? wave(t, 0.26) : 0;
  return { ...CROUCH, hipX: CROUCH.hipX + 1.1 * wiggle, hipY: CROUCH.hipY + 0.8 + 0.6 * wiggle, tail: 0.2, tailWave: 1.3 * wave(t, 0.5), near: 1, nhY: Math.max(0, wiggle), fhY: Math.max(0, -wiggle) };
}

function bat(t) {
  const [left, right] = [wave(t, 0.4), wave(t, 0.4, 0.5)];
  return { ...REAR, nfX: 13 + 4 * left, nfY: 22 + 6 * left, ffX: 15 + 4 * right, ffY: 23 + 6 * right, tailWave: wave(t, 0.7), headY: REAR.headY + 0.5 * left, hipX: -5 + 0.6 * left };
}

function swipe(t) {
  const hit = Math.max(0, wave(t, 0.5));
  return { ...CROUCH, chestY: 11, headY: 8.5, nfX: 13 + 9 * hit, nfY: 7 * Math.sin(hit * Math.PI), tailWave: wave(t, 0.8) };
}

/** Sharpening her claws, one arm and then the other. */
function claw(t) {
  const [left, right] = [wave(t, 0.5), wave(t, 0.5, 0.5)];
  return { ...REAR, hipX: -8, chestX: -1, headX: 0, headY: 10.5, nod: 0.1, nfX: 17, nfY: 23 + 8 * left, ffX: 18, ffY: 25 + 8 * right, ears: 0.35, lid: 0.25, near: 0.8, hipY: 10.5 + 0.5 * left, tail: 0.8, tailCurl: -0.4, tailWave: 0.8 * wave(t, 0.7) };
}

/** How far the cup has been pushed after t seconds, 0 to 1: a little, a pause, a little more. */
export const pushed = (t) => smooth((t - 1) / 0.5) * 0.35 + smooth((t - 2.2) / 0.5) * 0.3 + smooth((t - 3.4) / 0.35) * 0.35;

/** One slow paw towards the cup, eyes on whoever is watching. */
function push(t) {
  const slide = pushed(t);
  return { ...SIT, nfX: 9 + 11 * slide, nfY: 6 + 4 * Math.min(1, slide * 3), yaw: 0.1, lid: 0.3, near: 0.3, tailWave: 0.8 * wave(t, 1.4) };
}

function belly(t) {
  const [a, b] = [wave(t, 1.1), wave(t, 1.4, 0.3)];
  return {
    ...BELLY, nfX: 3 + 2 * a, nfY: 16 + a, ffX: 10 + 2 * b, ffY: 17 - b, nhX: -15 + b, nhY: 17 + a, fhX: -8 - a, fhY: 18 + b,
    roll: BELLY.roll + 0.1 * wave(t, 2.6), hipX: BELLY.hipX + 1.2 * wave(t, 1.9), tailWave: 0.8 * wave(t, 1.7),
  };
}

/** Somebody rubs her belly: eyes shut, long arms, kneading the air. */
function bellyRub(t) {
  const [a, b] = [wave(t, 1.3), wave(t, 1.3, 0.5)], long = 0.5 + 0.5 * wave(t, 3.7);
  return {
    ...BELLY, joy: 1, nfX: 5 + 5 * long + a, nfY: 17 + 2.5 * a, ffX: 12 + 6 * long + b, ffY: 17 + 2.5 * b, nhX: -17 - 4 * long, nhY: 15 + 1.5 * b, fhX: -9, fhY: 18 + 1.5 * a,
    roll: BELLY.roll + 0.14 * wave(t, 2.4), hipX: BELLY.hipX + 1.8 * wave(t, 1.5), chestX: BELLY.chestX + 0.8 * wave(t, 1.5, 0.3), tailWave: 0.9 * wave(t, 1.4),
  };
}

/** From one side over her back and round again. */
const roll = (t) => {
  const rub = wave(t, 0.8);
  return between(t, [[0, FLOP], [0.6, { ...BELLY, joy: 0 }], [1.1, { ...BELLY, hipX: -10, chestX: 6, roll: -0.95 }], [1.7, { ...BELLY, hipX: -15, chestX: 3 + rub, roll: -1.4 }], [2.5, FLOP]]);
};

/** Grabs the hand and kicks with her hind legs, only in play. */
function kick(t) {
  const [a, b] = [wave(t, 0.2), wave(t, 0.2, 0.5)];
  return { ...BELLY, nfX: 9, nfY: 19, ffX: 13, ffY: 18, nhX: -8 + 4 * a, nhY: 18 + 3 * a, fhX: -4 + 4 * b, fhY: 18 + 3 * b, mouth: 0.4, near: 1, ears: 0.5, hipX: BELLY.hipX + a };
}

function rub(t) {
  const lean = wave(t, 1.3);
  return { ...STAND, headX: 10.5 + 1.4 * lean, headY: 11.5, roll: -0.22 + 0.18 * lean, yaw: 0.45, joy: 1, tail: 1.5, tailCurl: -0.3, tailWave: 0.7 * lean, chestX: 9.5 + 0.9 * lean, hipX: -11 + 0.5 * lean };
}

/** Shakes herself from the head to the tail. */
function shake(t) {
  const hard = pulse(t, 0, 0.75, 0.15), side = wave(t, 0.12) * hard;
  return { ...STAND, roll: 0.42 * side, twitchL: 0.25 * wave(t, 0.12, 0.2) * hard, twitchR: 0.25 * wave(t, 0.12, 0.3) * hard, lid: hard > 0.3 ? 1 : 0, arch: 1.2 * side, tailWave: 1.6 * wave(t, 0.12, 0.4) * hard, headY: 11.5 };
}

function dangle(t, { swing }) {
  return {
    ...DANGLE, spin: clamp(swing, -0.7, 0.7), nhX: -3 + 1.6 * wave(t, 1.3), nhY: -7 + 0.8 * wave(t, 0.9), fhX: 5 + 1.6 * wave(t, 1.3, 0.4), nfY: 11 + 0.8 * wave(t, 1.7),
    tailWave: wave(t, 1.5), roll: 0.08 * wave(t, 2.9),
  };
}

/** The ways she sleeps: rolled up, on her side, sitting on her paws, or on her back without any shame. */
const NAPS = [
  CURL,
  { ...FLOP, lid: 1, headX: 12, headY: 2.8, roll: -0.12, nfX: 17, ffX: 23, nhX: -4, fhX: 2 },
  { ...LOAF, lid: 1, headX: 9, headY: 3.4, nod: -0.16, yaw: 0.2 },
  { ...BELLY, lid: 1, near: 0.2, nfX: 5, nfY: 13, ffX: 12, ffY: 14, nhX: -18, nhY: 12, fhX: -10, fhY: 15 },
];
export const NAP_COUNT = NAPS.length;

/** Breathes slowly; now and then her paws and whiskers run after something in a dream. */
function sleep(t, { nap = 0 } = {}) {
  const base = NAPS[nap] ?? CURL, breath = wave(t, 4.2), dream = now(t, 19, 1.6, 6) * wave(t, 0.16), limbs = nap === 1 || nap === 3 ? dream : 0;
  return {
    ...base, breath: 2.6 * breath, headY: base.headY + 0.5 * breath, twitchL: 0.12 * dream, whiskers: 0.25 * dream,
    nfX: base.nfX + 1.2 * limbs, ffX: base.ffX - 1.2 * limbs, nhX: base.nhX + limbs,
  };
}

function sneeze(t) {
  const build = pulse(t, 0.1, 0.75, 0.25), burst = pulse(t, 0.75, 1.1, 0.08);
  return { ...SIT, nod: 0.18 * build - 0.25 * burst, lid: Math.max(build, burst) > 0.3 ? 1 : 0, mouth: 0.4 * build, headY: SIT.headY + build - 2.5 * burst, ears: 0.5 * burst };
}

/** A butterfly has landed on her nose. */
const nose = (t) => ({ ...SIT, cross: 1, gazeY: -0.6, near: 0.8, yaw: 0.1, nod: 0.06, roll: 0.05 * wave(t, 2.2) });

const purring = (base) => (t) => ({ ...base, joy: 1, roll: base.roll + 0.1 * wave(t, 1.8), headY: base.headY + 0.5 * wave(t, 0.9), tailWave: 0.5 * wave(t, 1.6) });

/** Hanging tail and dangling paws for resting on the edge of a window. */
const perch = (t) => ({ ...LOAF, tail: -1.25, tailCurl: 0.45, tailFront: 0, tailFloor: -21, tailLength: 24, tailWave: 1.1 * wave(t, 2.6), lid: 0.35 });

const IN_BOX = { ...SIT, yaw: 0.1, near: 0.8, headY: 13, tail: 1.45, tailCurl: -0.4, nfY: 3, ffY: 3, nhY: 3, fhY: 3, hipY: 11 };
/** Sitting quietly, her tail rests and then flicks a few times. */
const sit = (t) => ({ ...SIT, tailWave: 0.9 * wave(t, 1.3) * now(t, 7.3, 3.2, 5), headY: SIT.headY + 0.2 * wave(t, 3.4) });
/** Straight at whoever is looking at her. */
const front = (t) => turned({ ...SIT, tail: -0.2, tailWave: 0.6 * wave(t, 2.7), near: 0.55, headY: SIT.headY + 0.3 * wave(t, 3.1) }, 0);

/** Up the side of a window, body along it. */
function climb(t, context) {
  const creep = GAITS.sneak(t, context);
  return { ...creep, spin: Math.PI / 2, roll: -1.35, yaw: 0.35, nod: 0.1, gazeY: 1, headX: 11, headY: 6, tail: 0.5, tailCurl: 0.5, tailWave: 0.8 * wave(t, 0.6), tailFloor: -60, near: 1 };
}

export const MOTIONS = Object.freeze({
  ...GAITS,
  stand: (t) => ({ ...STAND, tailWave: 0.4 * wave(t, 2.4) }),
  greet: (t) => ({ ...STAND, tail: 1.5, tailCurl: -0.35, tailWave: 0.5 * wave(t, 0.7), headY: 13.2, yaw: 0.3 }),
  beg: (t) => ({ ...SIT, near: 1, gazeY: 0.4, roll: 0.12 * wave(t, 3), tailWave: 0.7 * wave(t, 1.1) }),
  love: (t) => ({ ...SIT, lid: pulse(t, 0.3, 2.2, 0.6), roll: 0.08, near: 0.5 }),
  tilt: (t) => ({ ...front(t), roll: 0.3 * smooth((t - 0.2) / 0.3) * (Math.floor(t / 2.2) % 2 ? -1 : 1), near: 0.9 }),
  listen: (t) => ({ ...SIT, twitchR: 0.26 * now(t, 2.6, 1.4), twitchL: -0.2 * now(t, 3.1, 1.2, 1), yaw: -0.25, near: 0.6 }),
  tailFlick: (t) => ({ ...SIT, tail: -0.35 + 0.35 * now(t, 1.1, 0.45), tailCurl: 0.7, tailWave: 1.7 * wave(t, 0.55), ears: 0.3, lid: 0.3 }),
  loaf: (t) => ({ ...LOAF, breath: 1.2 * wave(t, 3.4), lid: 0.35 + 0.6 * now(t, 11, 3.5, 2) }),
  sploot: (t) => ({ ...SPLOOT, tailWave: 0.7 * wave(t, 2.8), breath: 1.2 * wave(t, 3.2), lid: 0.35 + 0.5 * now(t, 9, 3) }),
  flop: (t) => ({ ...FLOP, tailWave: 0.8 * wave(t, 2.3) }),
  box: (t) => ({ ...IN_BOX, tailWave: 0.7 * wave(t, 2.8), roll: 0.06 * wave(t, 4) }),
  den: (t) => ({ ...DEN, breath: 0.6 * wave(t, 3.4), headX: DEN.headX + 2 * now(t, 9, 2.5, 2), lid: 0.2 + 0.7 * now(t, 13, 4, 6), ears: 0.2 * now(t, 5, 0.4) }),
  duck: (t) => ({ ...IN_BOX, hipY: 7, chestY: 9.5, headY: 8 + 1.5 * now(t, 1.6, 0.7), tail: 1.2, near: 1, ears: 0.1 }),
  stareAway: (t) => ({ ...SIT, yaw: 0.85, gazeX: 0.8, gazeY: 0.7, near: 1, roll: 0.2 * smooth((t - 1.6) / 0.4) }),
  drop: (t) => ({ ...DROP, tailWave: wave(t, 0.4), nfX: DROP.nfX + wave(t, 0.3), nhX: DROP.nhX - wave(t, 0.3) }),
  purrSit: purring(SIT), purrLoaf: purring(LOAF), purrFlop: purring(FLOP),
  purrSleep: (t, context) => ({ ...sleep(t, context), joy: 1 }),
  purrDen: (t) => ({ ...DEN, joy: 1, headY: DEN.headY + 0.5 * wave(t, 0.9), roll: 0.08 * wave(t, 1.8) }),
  purrBox: (t) => ({ ...IN_BOX, joy: 1, headY: 13 + 0.5 * wave(t, 0.9), roll: 0.08 * wave(t, 1.8) }),
  sit, front, groom, groomChest, groomSide, groomLeg, scratch, knead, yawn, bow, stretch, meow, chatter, eat, drink, lick, lickLips, sniff, stalk, bat, swipe, claw, push,
  belly, bellyRub, roll, kick, rub, shake, dangle, sleep, sneeze, perch, nose, climb,
});

/** Motions in which she lies, so that she has to get up before she can go anywhere. */
export const LYING = new Set(['sleep', 'loaf', 'perch', 'flop', 'sploot', 'belly', 'bellyRub', 'roll', 'purrSleep', 'purrLoaf', 'purrFlop']);

/** Motions in which eyes and head are free to follow something interesting. */
const WATCHFUL = new Set(['stand', 'greet', 'sit', 'front', 'beg', 'loaf', 'flop', 'sploot', 'box', 'duck', 'den', 'perch', 'walk', 'trot', 'sneak', 'stalk', 'bat', 'swipe', 'belly', 'dangle', 'push', 'purrFlop', 'tailFlick']);

const BLINK = { every: 5.6, long: 0.2, again: 0.36, twice: 0.18 };
/** Whether her eyes are closed for a moment: about every six seconds, sooner or later, and sometimes twice. */
function isBlinking(clock) {
  const n = Math.floor(clock / BLINK.every), t = clock - n * BLINK.every - scatter(n + 0.61) * (BLINK.every - 1);
  return (t > 0 && t < BLINK.long) || (scatter(n + 0.13) < BLINK.twice && t > BLINK.again && t < BLINK.again + BLINK.long);
}

/** Pose at time t with blinking, breathing, ear twitches and a gaze towards look {x, y in [-1, 1], near}. */
export function poseOf(name, t, clock, context, look) {
  const pose = MOTIONS[name](t, context);
  const ear = clock % 7.3;
  const lively = {
    ...pose,
    lid: isBlinking(clock) ? 1 : pose.lid,
    breath: pose.breath || 0.6 * wave(clock, 3.2),
    twitchR: pose.twitchR + (ear < 0.35 && name !== 'sleep' ? 0.13 * Math.sin(ear * 40) : 0),
    twitchL: pose.twitchL + (ear > 4 && ear < 4.5 && name !== 'sleep' ? 0.16 * Math.sin((ear - 4) * TAU) : 0),
  };
  if (!look || !WATCHFUL.has(name)) return lively;
  return {
    ...lively,
    gazeX: clamp(look.x * 1.2, -1, 1), gazeY: clamp(look.y * 1.1, -1, 1),
    yaw: clamp(lerp(pose.yaw, 0.62 * look.x, 0.65), -0.62, 0.62),
    nod: pose.nod + clamp(0.22 * look.y, -0.14, 0.2),
    near: Math.max(pose.near, look.near), lid: lively.lid === pose.lid ? pose.lid * 0.6 : lively.lid,
  };
}
