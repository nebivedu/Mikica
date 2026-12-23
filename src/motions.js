import { clamp, lerp, smooth } from './raster.js';
import { BELLY, BOW, CROUCH, CURL, DANGLE, DROP, EAT, FLOP, LEAP, LOAF, REAR, SIT, STAND, blend } from './poses.js';

const TAU = Math.PI * 2;
const wave = (t, seconds, shift = 0) => Math.sin((t / seconds + shift) * TAU);
const pulse = (t, start, end, soft = 0.2) => smooth((t - start) / soft) * smooth((end - t) / soft);

/** Where a paw is during a step cycle: half the time on the ground moving back, half in the air. */
function paw(phase, stride, lift) {
  const f = ((phase % 1) + 1) % 1;
  if (f < 0.5) return [lerp(stride, -stride, f * 2), 0];
  const g = (f - 0.5) * 2;
  return [lerp(-stride, stride, smooth(g)), lift * Math.sin(g * Math.PI)];
}

export const WALK_CYCLE = 24, RUN_CYCLE = 74; // dots covered by one full step cycle

function walk(t, { phase }) {
  const [nh, nf, fh, ff] = [0, 0.25, 0.5, 0.75].map((shift) => paw(phase + shift, 6, 4));
  const bob = 0.7 * Math.cos(phase * 2 * TAU);
  return {
    ...STAND,
    hipY: STAND.hipY + bob, chestY: STAND.chestY - bob * 0.6, headY: STAND.headY + bob * 0.3,
    nhX: -12 + nh[0], nhY: nh[1], fhX: -8 + fh[0], fhY: fh[1], nfX: 9 + nf[0], nfY: nf[1], ffX: 13 + ff[0], ffY: ff[1],
    tail: 1.15 + 0.1 * Math.sin(phase * TAU), tailCurl: -0.9, tailWave: 0.6 * Math.sin(phase * TAU), yaw: 0.5,
  };
}

function run(t, { phase }) {
  const [nh, fh] = [0, 0.1].map((shift) => paw(phase + shift, 15, 7));
  const [nf, ff] = [0.5, 0.6].map((shift) => paw(phase + shift, 15, 8));
  const stretch = Math.sin(phase * TAU);
  return {
    ...STAND,
    hipX: -11 - 1.5 * stretch, chestX: 9 + 1.5 * stretch, hipY: 14 + 2 * Math.cos(phase * TAU), chestY: 14.5 - 2 * Math.cos(phase * TAU),
    arch: 1.5 - 2.5 * stretch, headX: 11, headY: 9.5, yaw: 0.55,
    nhX: -9 + nh[0], nhY: nh[1], fhX: -5 + fh[0], fhY: fh[1], nfX: 9 + nf[0], nfY: nf[1], ffX: 13 + ff[0], ffY: ff[1],
    tail: 0.35 + 0.15 * stretch, tailCurl: -0.2, tailWave: 0.5 * stretch, ears: 0.3, near: 0.9,
  };
}

function groom(t) {
  const cycle = t % 4.4;
  const wiping = smooth((cycle - 2.2) / 0.3) * smooth((4.2 - cycle) / 0.3);
  const lick = wave(cycle, 0.42);
  const licking = {
    ...SIT, nfX: 13.5, nfY: 18 + 0.8 * lick, pawsUp: 1, headX: 4.5, headY: 11.8, nod: -0.12 + 0.05 * lick, yaw: 0.35, lid: 0.55, gazeY: -0.8,
    tongue: lick > 0 ? 0.9 : 0, roll: -0.08,
  };
  const rub = wave(cycle, 0.6);
  const wipe = { ...SIT, nfX: 14 + rub, nfY: 27 + 3.5 * rub, pawsUp: 1, headX: 5, headY: 11.8, roll: -0.24 - 0.05 * rub, lid: 1, nod: -0.05, twitchR: 0.1 * rub };
  return blend(licking, wipe, wiping);
}

function scratch(t) {
  const kick = wave(t, 0.16);
  return {
    ...SIT, pawsUp: 2, nhX: -4 + 1.2 * kick, nhY: 24 + 2.4 * kick, headX: 5, headY: 11.5, roll: 0.34, lid: 1, yaw: 0.3, nod: 0.05,
    twitchR: 0.1 * kick, mouth: 0, hipX: -5, tailWave: 0.5 * wave(t, 0.5),
  };
}

function knead(t) {
  const press = wave(t, 1.05);
  return {
    ...STAND, hipY: 12.5, hipX: -10, chestY: 13 + 0.4 * press, chestX: 8, headX: 8, headY: 11.6, yaw: 0.3, nhX: -12, fhX: -7,
    nfX: 10, nfY: Math.max(0, press) * 4.5, ffX: 15.5, ffY: Math.max(0, -press) * 4.5, lid: 0.6, roll: 0.05 * press, tail: 0.7, tailCurl: -0.9,
    tailWave: 0.4 * wave(t, 2.2),
  };
}

function yawn(t) {
  const open = pulse(t, 0.25, 1.7, 0.45);
  return { ...SIT, mouth: open, lid: open > 0.25 ? 1 : 0.3, nod: 0.2 * open, ears: 0.6 * open, tongue: 0, roll: 0.05 * open, headY: SIT.headY + open };
}

function bow(t) {
  const down = smooth(t / 0.6) * smooth((2.9 - t) / 0.5);
  const back = pulse(t, 0.7, 2.3, 0.3);
  const low = { ...BOW, nfX: 22 + 1.5 * back, ffX: 26 + 1.5 * back, mouth: 0.55 * back, ears: 0.4 * back, tailWave: 0.4 * wave(t, 0.8) };
  return blend(STAND, low, down);
}

function meow(t) {
  const open = pulse(t, 0.05, 0.62, 0.14);
  return { ...SIT, mouth: 0.85 * open, nod: 0.12 * open, lid: 0.35 * open, headY: SIT.headY + 0.8 * open };
}

function eat(t) {
  const chew = wave(t, 0.34);
  return { ...EAT, headY: EAT.headY + 0.7 * chew, nod: EAT.nod - 0.05 * chew, mouth: chew > 0.1 ? 0.35 : 0, lid: 0.5, gazeY: -1, tailWave: 0.5 * wave(t, 1.6) };
}

function drink(t) {
  const lap = wave(t, 0.3);
  return { ...EAT, headY: EAT.headY + 0.3 * lap, tongue: lap > -0.2 ? 1 : 0, lid: 0.5, gazeY: -1, tailWave: 0.4 * wave(t, 2) };
}

function lick(t, { reach }) {
  const lap = wave(t, 0.36);
  const base = reach > 0.5 ? { ...REAR, nfX: 13, nfY: 25, ffX: 17, ffY: 27, yaw: 0.5 } : { ...SIT, yaw: 0.5, headX: 6 };
  return { ...base, nod: 0.12 + 0.05 * lap, tongue: lap > -0.1 ? 1 : 0, lid: 0.55, roll: 0.04 * lap };
}

function stalk(t) {
  const wiggle = t > 0.35 ? wave(t, 0.26) : 0;
  return { ...CROUCH, hipX: CROUCH.hipX + 0.9 * wiggle, hipY: CROUCH.hipY + 0.8 + 0.5 * wiggle, tail: 0.2, tailWave: 1.3 * wave(t, 0.5), near: 1 };
}

function bat(t) {
  const [left, right] = [wave(t, 0.4), wave(t, 0.4, 0.5)];
  return { ...REAR, nfX: 13 + 4 * left, nfY: 22 + 6 * left, ffX: 15 + 4 * right, ffY: 23 + 6 * right, tailWave: wave(t, 0.7), headY: REAR.headY + 0.5 * left };
}

function swipe(t) {
  const hit = Math.max(0, wave(t, 0.5));
  return { ...CROUCH, chestY: 11, headY: 8.5, nfX: 13 + 9 * hit, nfY: 7 * Math.sin(hit * Math.PI), tailWave: wave(t, 0.8) };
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
    roll: BELLY.roll + 0.08 * wave(t, 2.6), tailWave: 0.8 * wave(t, 1.7),
  };
}

/** Grabs the hand and kicks with her hind legs, only in play. */
function kick(t) {
  const [a, b] = [wave(t, 0.2), wave(t, 0.2, 0.5)];
  return { ...BELLY, nfX: 9, nfY: 19, ffX: 13, ffY: 18, nhX: -8 + 4 * a, nhY: 18 + 3 * a, fhX: -4 + 4 * b, fhY: 18 + 3 * b, mouth: 0.4, near: 1, ears: 0.5 };
}

function rub(t) {
  const lean = wave(t, 1.3);
  return { ...STAND, headX: 10.5 + 1.2 * lean, headY: 11.5, roll: -0.22 + 0.16 * lean, yaw: 0.45, joy: 1, tail: 1.5, tailCurl: -0.3, tailWave: 0.7 * lean, chestX: 9.5 + 0.8 * lean };
}

function dangle(t, { swing }) {
  return {
    ...DANGLE, spin: clamp(swing, -0.7, 0.7), nhX: -3 + 1.4 * wave(t, 1.3), fhX: 5 + 1.4 * wave(t, 1.3, 0.4), nfY: 11 + 0.8 * wave(t, 1.7),
    tailWave: wave(t, 1.5),
  };
}

function land(t) {
  const squash = smooth(1 - t / 0.28);
  return blend(STAND, { ...CROUCH, near: 0.6, headY: 7, hipY: 10 }, squash);
}

function sleep(t) {
  const breath = wave(t, 4.2);
  return { ...CURL, breath: 1.2 * breath, headY: CURL.headY + 0.3 * breath, twitchL: t % 23 < 0.4 ? 0.12 * wave(t, 0.13) : 0 };
}

function sneeze(t) {
  const build = pulse(t, 0.1, 0.75, 0.25), burst = pulse(t, 0.75, 1.1, 0.08);
  return { ...SIT, nod: 0.18 * build - 0.25 * burst, lid: Math.max(build, burst) > 0.3 ? 1 : 0, mouth: 0.4 * build, headY: SIT.headY + build - 2.5 * burst, ears: 0.5 * burst };
}

/** A butterfly has landed on her nose. */
const nose = (t) => ({ ...SIT, cross: 1, gazeY: -0.6, near: 0.8, yaw: 0.1, nod: 0.06, roll: 0.05 * wave(t, 2.2), tailWave: 0 });

const purring = (base) => (t) => ({ ...base, joy: 1, roll: base.roll + 0.1 * wave(t, 1.8), headY: base.headY + 0.5 * wave(t, 0.9), tailWave: 0.5 * wave(t, 1.6) });

/** Hanging tail and dangling paws for resting on the edge of a window. */
const perch = (t) => ({ ...LOAF, tail: -1.25, tailCurl: 0.45, tailFront: 0, tailFloor: -21, tailLength: 24, tailWave: 1.1 * wave(t, 2.6), lid: 0.35 });

export const MOTIONS = Object.freeze({
  stand: (t) => ({ ...STAND, tailWave: 0.4 * wave(t, 2.4) }),
  greet: (t) => ({ ...STAND, tail: 1.5, tailCurl: -0.35, tailWave: 0.5 * wave(t, 0.7), headY: 13.2, yaw: 0.3 }),
  sit: (t) => ({ ...SIT, tailWave: 0.5 * wave(t, 3.1) }),
  beg: (t) => ({ ...SIT, near: 1, gazeY: 0.4, roll: 0.12 * wave(t, 3), tailWave: 0.7 * wave(t, 1.1) }),
  love: (t) => ({ ...SIT, lid: pulse(t, 0.3, 2.2, 0.5), roll: 0.08, near: 0.5 }),
  loaf: (t) => ({ ...LOAF, breath: 0.6 * wave(t, 3.4), lid: 0.35 }),
  flop: (t) => ({ ...FLOP, tailWave: 0.8 * wave(t, 2.3) }),
  box: (t) => ({ ...SIT, yaw: 0.1, near: 0.8, headY: 13, tail: 1.45, tailCurl: -0.4, tailWave: 0.7 * wave(t, 2.8), roll: 0.06 * wave(t, 4), nfY: 3, ffY: 3, nhY: 3, fhY: 3, hipY: 11 }),
  stareAway: (t) => ({ ...SIT, yaw: 0.85, gazeX: 0.8, gazeY: 0.7, near: 1, roll: t > 1.6 ? 0.2 : 0 }),
  leap: () => LEAP,
  drop: (t) => ({ ...DROP, tailWave: wave(t, 0.4) }),
  purrSit: purring(SIT), purrLoaf: purring(LOAF), purrFlop: purring(FLOP),
  purrSleep: (t) => ({ ...sleep(t), joy: 1 }),
  purrBox: (t) => ({ ...MOTIONS.box(t), joy: 1, headY: 13 + 0.5 * wave(t, 0.9) }),
  walk, run, groom, scratch, knead, yawn, bow, meow, eat, drink, lick, stalk, bat, swipe, push, belly, kick, rub, dangle, land, sleep, sneeze, perch, nose,
});

/** Motions in which eyes and head are free to follow something interesting. */
const WATCHFUL = new Set(['stand', 'greet', 'sit', 'beg', 'loaf', 'flop', 'box', 'perch', 'walk', 'stalk', 'bat', 'swipe', 'belly', 'dangle', 'push', 'purrFlop']);

/** Pose at time t with blinking, breathing, ear twitches and a gaze towards look {x, y in [-1, 1], near}. */
export function poseOf(name, t, clock, context, look) {
  const pose = MOTIONS[name](t, context);
  const blinkAt = clock % 4.7, twitchAt = clock % 7.3;
  const blink = blinkAt < 0.07 || (blinkAt >= 0.14 && blinkAt < 0.2) ? 0.5 : blinkAt < 0.14 ? 1 : 0;
  const lively = {
    ...pose,
    lid: Math.max(pose.lid, blink),
    breath: pose.breath || 0.6 * wave(clock, 3.2),
    twitchR: pose.twitchR + (twitchAt < 0.35 && name !== 'sleep' ? 0.13 * Math.sin(twitchAt * 40) : 0),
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
