import { call, curve, highPass, noiseMaker, RATE, resonator, room } from './voice.mjs';

const TAU = 2 * Math.PI;
const make = (seconds, at) => Float32Array.from({ length: Math.floor(seconds * RATE) }, (_, n) => at(n / RATE, n));
const dice = (seed) => { const noise = noiseMaker(seed); for (let n = 0; n < 7; n++) noise(); return (a, b) => a + ((b - a) * (noise() + 1)) / 2; };

/** Mouth curves: nearly closed for the m, wide open for the a, rounded and closing for the ow. */
const MEOW = { open: [[0, 0.02], [0.1, 0.12], [0.34, 1], [0.6, 0.85], [1, 0.08]], tongue: [[0, 0.9], [0.25, 1], [0.6, 0.5], [1, 0]] };

const meows = {
  meow1: () => call({ seconds: 0.72, pitch: [[0, 430], [0.28, 640], [0.55, 610], [1, 420]], ...MEOW, loud: [[0, 0], [0.12, 0.35], [0.36, 1], [0.68, 0.7], [1, 0]], effort: 0.45, rough: 0.05, seed: 21 }),
  meow2: () => call({ seconds: 1.15, pitch: [[0, 450], [0.2, 620], [0.45, 735], [0.7, 680], [1, 430]], open: [[0, 0.02], [0.09, 0.15], [0.3, 0.95], [0.7, 1], [1, 0.1]], tongue: [[0, 0.8], [0.2, 1], [0.7, 0.55], [1, 0.05]], loud: [[0, 0], [0.08, 0.35], [0.3, 0.95], [0.66, 1], [1, 0]], effort: 0.7, rough: 0.16, breath: 0.04, seed: 22 }),
  meow3: () => call({ seconds: 0.38, pitch: [[0, 560], [0.35, 760], [1, 640]], open: [[0, 0.05], [0.4, 0.7], [1, 0.15]], tongue: [[0, 1], [1, 0.6]], loud: [[0, 0], [0.18, 0.7], [0.45, 1], [1, 0]], effort: 0.35, seed: 23 }),
  meow4: () => call({ seconds: 0.95, pitch: [[0, 400], [0.3, 560], [0.5, 690], [0.8, 720], [1, 590]], open: [[0, 0.02], [0.2, 0.2], [0.48, 1], [0.8, 0.8], [1, 0.15]], tongue: [[0, 0.7], [0.3, 1], [1, 0.25]], loud: [[0, 0], [0.1, 0.4], [0.5, 1], [0.78, 0.75], [1, 0]], effort: 0.6, rough: 0.1, seed: 24 }),
  meow5: () => call({ seconds: 0.58, pitch: [[0, 380], [0.3, 510], [0.6, 540], [1, 460]], open: [[0, 0.02], [0.35, 0.55], [0.65, 0.5], [1, 0.05]], tongue: [[0, 0.8], [0.5, 0.7], [1, 0.1]], loud: [[0, 0], [0.2, 0.6], [0.5, 0.9], [1, 0]], effort: 0.2, breath: 0.05, seed: 25 }),
};
const trills = Object.fromEntries([1, 2].flatMap((n) => [
  [`chirp${n}`, () => call({ seconds: 0.27 + 0.05 * n, pitch: [[0, 400 + 30 * n], [0.45, 560], [1, 790 + 60 * n]], open: [[0, 0.05], [0.6, 0.35], [1, 0.4]], tongue: [[0, 0.6], [1, 1]], loud: [[0, 0], [0.16, 0.9], [0.7, 0.8], [1, 0]], effort: 0.3, trill: 0.55, seed: 30 + n })],
  [`mrrp${n}`, () => call({ seconds: 0.4 + 0.06 * n, pitch: [[0, 270 + 20 * n], [0.6, 370], [1, 520 + 40 * n]], open: [[0, 0], [0.6, 0.12], [1, 0.3]], tongue: [[0, 0.4], [1, 0.9]], loud: [[0, 0], [0.14, 0.9], [0.78, 0.8], [1, 0]], effort: 0.25, trill: 1, breath: 0.05, seed: 40 + n })],
]));

/** Breathing out and in, each a row of soft puffs about 25 times a second; ends in the pause between two breaths, so it loops without a seam. */
function purr() {
  const [out, breathIn, rest] = [0.98, 0.82, 0.1], once = out + breathIn + 2 * rest, seconds = 2 * once, noise = noiseMaker(5), random = dice(6);
  const [chest, throat, nose] = [resonator(), resonator(), resonator()];
  let next = 0, puff = 0, age = 1, strength = 0;
  return highPass(make(seconds, (t) => {
    const at = t % once, leaving = at < out + rest, f = leaving ? at / out : (at - out - rest) / breathIn;
    const breath = f >= 0 && f <= 1 ? curve([[0, 0], [0.16, 1], [0.8, 0.85], [1, 0]], f) * (leaving ? 1 : 0.62) : 0;
    if (t >= next) { next = t + random(0.94, 1.06) / (leaving ? 24.5 : 27.5); strength = random(0.75, 1); age = 0; }
    age += 1 / RATE;
    puff = Math.min(1, age * 900) * Math.exp(-age * 95) * strength;
    const hit = puff * (1 + 0.8 * noise());
    return (chest(hit, leaving ? 185 : 210, 80) * 1.2 + throat(hit, leaving ? 390 : 450, 150) * 1.3 + nose(noise() * (puff + 0.05), leaving ? 820 : 1080, 500) * (leaving ? 0.7 : 1)) * breath;
  }), 130);
}

/** Many tiny knocks at random times: how kibble cracks, paper rustles and claws scratch. */
function grains({ seconds, count, tone, width, fade, seed, shape = () => 1, low = 0 }) {
  const random = dice(seed), noise = noiseMaker(seed + 50), body = resonator(), jaw = resonator();
  const hits = Array.from({ length: count }, () => ({ at: random(0.004, seconds * 0.86), loud: random(0.25, 1) ** 2, tone: random(...tone) })).filter(({ at }) => random(0, 1) < shape(at / seconds)).sort((a, b) => a.at - b.at);
  let n = -1;
  return make(seconds, (t) => {
    while (n + 1 < hits.length && hits[n + 1].at <= t) n++;
    const hit = hits[n], push = hit ? noise() * hit.loud * Math.exp(-(t - hit.at) * fade) : 0;
    return (body(push, hit?.tone ?? tone[0], width) + (low ? low * jaw(push, 260, 160) : 0)) * Math.min(1, (seconds - t) * 40);
  });
}
const bites = Object.fromEntries([1, 2, 3].flatMap((n) => [
  [`munch${n}`, () => grains({ seconds: 0.3, count: 10 + n, tone: [420, 1100], width: 420, fade: 90, seed: 60 + n, low: 1.2, shape: (f) => (f < 0.35 || f > 0.55 ? 1 : 0.2) })],
  [`crunch${n}`, () => grains({ seconds: 0.32, count: 30 + 2 * n, tone: [1700, 4200], width: 600, fade: 260, seed: 70 + n, low: 1.6, shape: (f) => (f < 0.4 ? 1 : f < 0.6 ? 0.25 : 0.8) })],
  [`lap${n}`, () => { const noise = noiseMaker(80 + n), wet = resonator(), pitch = 520 + 70 * n; return make(0.15, (t) => wet(noise(), 1300, 700) * Math.exp(-t * 85) * Math.min(1, t * 500) * 0.7 + (t > 0.03 ? Math.sin(TAU * (pitch + 3600 * (t - 0.03)) * (t - 0.03)) * Math.exp(-(t - 0.03) * 62) * 0.5 : 0)); }],
]));

/** Something soft or light that lands: a low knock with a little rustle. */
const landing = ({ seconds, from, to, fade, rustle, seed }) => () => {
  const noise = noiseMaker(seed), cloth = resonator();
  let phase = 0;
  return room(make(seconds, (t) => { phase += (TAU * (to + (from - to) * Math.exp(-t * 40))) / RATE; return (Math.sin(phase) * Math.exp(-t * fade) + rustle * cloth(noise(), 900, 900) * Math.exp(-t * fade * 1.5) * 4) * Math.min(1, t * 700); }), 0.25);
};

const others = {
  thud: landing({ seconds: 0.18, from: 330, to: 170, fade: 34, rustle: 0.6, seed: 91 }),
  plop: landing({ seconds: 0.14, from: 420, to: 260, fade: 46, rustle: 0.5, seed: 92 }),
  hop: () => { const noise = noiseMaker(93), air = resonator(); return make(0.2, (t) => air(noise(), 380 + 1300 * t, 420) * Math.sin(Math.PI * Math.min(1, t / 0.2)) ** 2); },
  claw1: () => scratching(101), claw2: () => scratching(102),
  sneeze: () => { const noise = noiseMaker(94), [nose, lips] = [resonator(), resonator()]; return room(make(0.3, (t) => (nose(noise(), 3300 - 2600 * t, 1500) + 0.7 * lips(noise(), 1500, 700)) * (t < 0.05 ? 0.16 * (t / 0.05) : Math.min(1, (t - 0.05) * 260) * Math.exp(-(t - 0.05) * 21)))); },
  squeak: () => { let phase = 0; const rubber = resonator(); return make(0.2, (t) => { const f = t / 0.2; phase = (phase + (1150 + 700 * Math.sin(Math.PI * f) + 40 * Math.sin(TAU * 38 * t)) / RATE) % 1; return rubber(Math.sin(TAU * phase) + 0.35 * Math.sin(2 * TAU * phase), 2100, 900) * Math.sin(Math.PI * f) ** 0.7; }); },
  crash,
};

function scratching(seed) {
  const strokes = grains({ seconds: 0.42, count: 120, tone: [900, 2600], width: 900, fade: 420, seed, shape: (f) => ((f * 3) % 1 < 0.72 ? 1 : 0.03) });
  return strokes.map((v, n) => v * (0.5 + 0.5 * Math.min(1, ((n / strokes.length * 3) % 1) * 3)));
}

/** A cup breaks: a hard knock, ringing pieces, then a few shards that jump on. */
function crash() {
  const noise = noiseMaker(95), random = dice(96), pieces = Array.from({ length: 11 }, (_, n) => ({ at: n < 4 ? 0 : random(0.05, 0.42), hz: random(1900, 6400), fade: random(16, 46), loud: n < 4 ? 0.6 : random(0.12, 0.4) }));
  return room(make(0.75, (t) => pieces.reduce((sum, { at, hz, fade, loud }) => (t < at ? sum : sum + loud * Math.exp(-(t - at) * fade) * (Math.sin(TAU * hz * (t - at)) + 0.5 * Math.sin(TAU * hz * 1.507 * (t - at)))), 0) * 0.4 + noise() * Math.exp(-t * 60) * 0.8 + Math.sin(TAU * 190 * t) * Math.exp(-t * 45) * 0.6), 0.3);
}

const RECIPES = { ...meows, ...trills, purr, ...bites, ...others };
/** How loud each may get, compared by ear strength rather than by its highest point. */
const LEVEL = { purr: 0.13, hop: 0.05, thud: 0.13, plop: 0.1, lap: 0.07, munch: 0.075, crunch: 0.075, claw: 0.05, squeak: 0.07, sneeze: 0.1, crash: 0.09, meow: 0.17, chirp: 0.12, mrrp: 0.13 };

/** 16 bit mono WAV, faded at both ends. */
function toWav(samples, name) {
  const loudest = samples.reduce((top, v) => Math.max(top, v * v), 0), counted = samples.filter((v) => v * v > loudest * 0.0025); // silence does not count
  const strength = Math.sqrt(counted.reduce((sum, v) => sum + v * v, 0) / Math.max(1, counted.length)), gain = Math.min(LEVEL[name.replace(/\d$/, '')] / strength, 0.9 / Math.sqrt(loudest));
  const fade = 0.006 * RATE, file = Buffer.alloc(44 + samples.length * 2);
  file.write('RIFF', 0); file.writeUInt32LE(36 + samples.length * 2, 4); file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16); file.writeUInt16LE(1, 20); file.writeUInt16LE(1, 22); file.writeUInt32LE(RATE, 24);
  file.writeUInt32LE(RATE * 2, 28); file.writeUInt16LE(2, 32); file.writeUInt16LE(16, 34); file.write('data', 36); file.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, n) => file.writeInt16LE(Math.round(v * gain * Math.min(1, n / fade, (samples.length - 1 - n) / fade) * 32767), 44 + n * 2));
  return file;
}

export const buildSounds = () => Object.fromEntries(Object.entries(RECIPES).map(([name, recipe]) => [name, toWav(recipe(), name)]));
