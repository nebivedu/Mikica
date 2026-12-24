import { clamp } from './raster.js';
import { POSE_KEYS } from './poses.js';

/**
 * Every number of her pose hangs on a spring, so nothing starts or stops at once and the tail and head
 * trail a little behind her body. The springs are solved exactly: any pace of pictures gives the same movement.
 */
export function spring(speed, damping, dt) {
  if (damping >= 1) {
    const e = Math.exp(-speed * dt);
    return [e * (1 + speed * dt), e * dt, -e * speed * speed * dt, e * (1 - speed * dt)];
  }
  const own = speed * Math.sqrt(1 - damping * damping);
  const [e, c, s] = [Math.exp(-damping * speed * dt), Math.cos(own * dt), Math.sin(own * dt) / own];
  return [e * (c + damping * speed * s), e * s, -e * speed * speed * s, e * (c - damping * speed * s)];
}

/** Groups of numbers that move alike: how fast, how damped, and how many dots a change of 1 moves on the screen. */
const GROUPS = {
  feet: { keys: ['nfX', 'nfY', 'ffX', 'ffY', 'nhX', 'nhY', 'fhX', 'fhY'], speed: 40, damping: 1, reach: 1 },
  body: { keys: ['hipX', 'hipY', 'hipR', 'chestX', 'chestY', 'chestR', 'midR', 'arch', 'peekX', 'patchX', 'patchY', 'front', 'spin'], speed: 24, damping: 1, reach: 1 },
  head: { keys: ['headX', 'headY'], speed: 18, damping: 0.85, reach: 1 },
  tilt: { keys: ['roll', 'yaw', 'nod'], speed: 15, damping: 0.8, reach: 11 },
  tail: { keys: ['tail', 'tailCurl', 'tailWave'], speed: 10, damping: 0.55, reach: 9 },
  tailShape: { keys: ['tailLength', 'tailFloor'], speed: 14, damping: 1, reach: 1 },
  ears: { keys: ['ears', 'twitchL', 'twitchR', 'whiskers'], speed: 45, damping: 0.6, reach: 7 },
  eyes: { keys: ['lid', 'wink', 'gazeX', 'gazeY', 'mouth', 'tongue'], speed: 42, damping: 1, reach: 4 },
  pupils: { keys: ['near'], speed: 9, damping: 1, reach: 2 },
  breath: { keys: ['breath'], speed: 9, damping: 1, reach: 0.35 },
  parts: { keys: ['frontLegs', 'hindLegs', 'pawsUp', 'peekL', 'peekR', 'tailFront', 'joy', 'cross'], speed: 16, damping: 1, reach: 0 },
};
const GROUP_OF = new Map(Object.values(GROUPS).flatMap((group) => group.keys.map((key) => [key, group])));
for (const key of POSE_KEYS) if (!GROUP_OF.has(key)) throw new Error(`${key} has no spring`);

const QUICK = new Set(['walk', 'trot', 'run', 'sneak', 'leap', 'snatch', 'drop', 'land', 'gather', 'skid', 'kick', 'swipe', 'bat', 'scratch', 'shake', 'claw', 'pullUp', 'chatter']);
const LAZY = new Set(['loaf', 'perch', 'flop', 'sleep', 'belly', 'sploot', 'roll', 'bow', 'stretch', 'purrLoaf', 'purrFlop', 'purrSleep']);
const GENTLY = { yawn: [0.36, 1.2], rise: [0.6, 1.2], overTop: [0.55, 1.2], scratch: [0.8, 0.25], shake: [1, 0.15] }; // how fast at first, and for how long: waking, getting up, over the corner of a window
function hurry(motion, t) {
  const [rate, until] = GENTLY[motion] ?? [];
  if (t < until) return rate;
  return QUICK.has(motion) ? 1.5 : LAZY.has(motion) && t < 1.2 ? 0.5 : 1;
}

export const STILL = Object.freeze(Object.fromEntries(POSE_KEYS.map((key) => [key, 0])));

/** Moves a pose towards its goal: {pose, flow, stir}. flow holds the speeds, stir is the fastest dot in dots per second. */
export function follow(pose, flow, goal, motion, t, dt) {
  const rate = hurry(motion, t);
  const solved = new Map(Object.values(GROUPS).map((group) => [group, spring(group.speed * rate, group.damping, dt)]));
  const next = {}, speeds = {};
  let stir = 0;
  for (const key of POSE_KEYS) {
    const group = GROUP_OF.get(key), [a, b, c, d] = solved.get(group);
    const off = pose[key] - goal[key], speed = flow[key];
    next[key] = goal[key] + a * off + b * speed;
    speeds[key] = c * off + d * speed;
    stir = Math.max(stir, Math.abs(speeds[key]) * group.reach);
  }
  return { pose: next, flow: speeds, stir };
}

const SIDEWAYS = ['hipX', 'chestX', 'headX', 'peekX', 'patchX', 'yaw', 'gazeX', 'roll', 'nfX', 'ffX', 'nhX', 'fhX'];
const APART = { nfX: -3.4, ffX: 3.4, nhX: -6, fhX: 6 };

/** The same pose seen while she turns around: side 1 is from the side, 0 is straight from the front. */
export function turned(pose, side) {
  const f = Math.sin(clamp(side, 0, 1) * Math.PI / 2);
  if (f > 0.999) return pose;
  const next = { ...pose, front: 1 - (1 - pose.front) * f };
  for (const key of SIDEWAYS) next[key] = pose[key] * f + (APART[key] ?? 0) * (1 - f);
  return next;
}
