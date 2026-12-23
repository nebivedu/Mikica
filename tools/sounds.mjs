/** Mikica's voice, made from scratch: a buzzing source shaped by moving formants, as in a real throat. */
const RATE = 22050;
const lerp = (a, b, f) => a + (b - a) * f;

/** Value of a curve given as [time share, value] points. */
function curve(points, f) {
  const n = points.findIndex(([at]) => at >= f);
  if (n <= 0) return n === 0 ? points[0][1] : points.at(-1)[1];
  const [[a, x], [b, y]] = [points[n - 1], points[n]];
  const g = (f - a) / (b - a);
  return lerp(x, y, g * g * (3 - 2 * g));
}

function noiseMaker(seed) {
  let now = seed;
  return () => {
    now = (Math.imul(now, 1103515245) + 12345) & 0x7fffffff;
    return now / 0x3fffffff - 1;
  };
}

/** Two pole resonance whose frequency can change with every sample. */
function resonator() {
  let [y1, y2] = [0, 0];
  return (x, frequency, width) => {
    const r = Math.exp((-Math.PI * width) / RATE);
    const y = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos((4 * Math.PI * frequency) / RATE) + r * r) * x
      + 2 * r * Math.cos((2 * Math.PI * frequency) / RATE) * y1 - r * r * y2;
    [y2, y1] = [y1, y];
    return y;
  };
}

function voice({ seconds, pitch, first, second, loud, breath = 0.05, wobble = 0.012, seed = 1 }) {
  const count = Math.floor(seconds * RATE), noise = noiseMaker(seed);
  const [f1, f2, f3] = [resonator(), resonator(), resonator()];
  let phase = 0;
  return Float32Array.from({ length: count }, (_, n) => {
    const f = n / count, t = n / RATE;
    const hz = curve(pitch, f) * (1 + wobble * Math.sin(2 * Math.PI * 6.3 * t + 2 * f));
    phase = (phase + hz / RATE) % 1;
    const buzz = (phase < 0.62 ? Math.sin((Math.PI * phase) / 0.62) ** 2 : 0) * 2 - 0.62 + 0.35 * Math.sin(2 * Math.PI * phase * 2);
    const source = buzz + breath * noise();
    const sound = f1(source, curve(first, f), 130) + 0.75 * f2(source, curve(second, f), 190) + 0.3 * f3(source, 3500, 320) + 0.1 * buzz;
    return sound * curve(loud, f);
  });
}

const hum = [[0, 0], [0.08, 0.5], [0.25, 1], [0.7, 0.85], [1, 0]];
const hush = (seconds, make) => Float32Array.from({ length: Math.floor(seconds * RATE) }, (_, n) => make(n / RATE, n));

const purr = () => {
  const noise = noiseMaker(5), [low, high] = [resonator(), resonator()];
  const beat = 26, seconds = 52 / beat; // whole beats, so the loop has no seam
  return hush(seconds, (t) => {
    const breathing = 0.75 + 0.25 * Math.sin((2 * Math.PI * t) / seconds);
    const puff = Math.max(0, Math.sin(2 * Math.PI * beat * t)) ** 3;
    return (low(noise() * puff, 170, 90) * 1.6 + high(noise() * puff, 520, 260) * 0.6) * breathing;
  });
};

const crunch = (seed, pops, tone, width) => {
  const noise = noiseMaker(seed), body = resonator();
  return hush(0.3, (t) => body(noise() * pops.reduce((sum, at) => sum + (t > at ? Math.exp(-(t - at) * 95) : 0), 0), tone, width));
};

const RECIPES = {
  meow1: () => voice({ seconds: 0.78, pitch: [[0, 480], [0.22, 690], [0.55, 640], [1, 410]], first: [[0, 380], [0.3, 950], [0.6, 900], [1, 480]], second: [[0, 2300], [0.3, 1850], [0.65, 1350], [1, 900]], loud: hum }),
  meow2: () => voice({ seconds: 1.05, pitch: [[0, 520], [0.18, 740], [0.5, 760], [1, 470]], first: [[0, 360], [0.25, 900], [0.7, 980], [1, 450]], second: [[0, 2500], [0.25, 2000], [0.7, 1450], [1, 850]], loud: [[0, 0], [0.07, 0.4], [0.3, 1], [0.75, 0.8], [1, 0]], wobble: 0.018, seed: 2 }),
  meow3: () => voice({ seconds: 0.46, pitch: [[0, 610], [0.3, 830], [1, 600]], first: [[0, 420], [0.4, 880], [1, 560]], second: [[0, 2500], [0.4, 2000], [1, 1300]], loud: hum, seed: 3 }),
  chirp: () => voice({ seconds: 0.3, pitch: [[0, 430], [0.5, 640], [1, 900]], first: [[0, 420], [1, 760]], second: [[0, 1700], [1, 2300]], loud: [[0, 0], [0.15, 0.8], [0.7, 0.8], [1, 0]], wobble: 0.05, seed: 4 }),
  mrrp: () => {
    const base = voice({ seconds: 0.42, pitch: [[0, 300], [0.6, 420], [1, 620]], first: [[0, 380], [1, 640]], second: [[0, 1400], [1, 2000]], loud: [[0, 0], [0.15, 0.9], [0.75, 0.8], [1, 0]], seed: 6 });
    return base.map((v, n) => v * (0.55 + 0.45 * Math.sin((2 * Math.PI * 27 * n) / RATE)));
  },
  sneeze: () => { const noise = noiseMaker(9), nose = resonator(); return hush(0.22, (t) => nose(noise(), 2900 - 5000 * t, 900) * Math.exp(-t * 17) * Math.min(1, t * 160)); },
  purr,
  munch: () => crunch(11, [0, 0.09, 0.17], 900, 500),
  crunch: () => crunch(12, [0, 0.05, 0.1, 0.16, 0.2], 2300, 900),
  lap: () => { const noise = noiseMaker(13), wet = resonator(); return hush(0.12, (t) => wet(noise(), 700 + 6000 * t, 240) * Math.exp(-t * 48) * Math.min(1, t * 300)); },
  thud: () => hush(0.16, (t) => Math.sin(2 * Math.PI * (95 - 180 * t) * t) * Math.exp(-t * 30)),
  plop: () => hush(0.12, (t) => Math.sin(2 * Math.PI * (210 - 500 * t) * t) * Math.exp(-t * 38)),
  claw: () => { const noise = noiseMaker(17), nail = resonator(); return hush(0.34, (t) => nail(noise(), 1900 + 900 * Math.sin(t * 40), 1100) * (t % 0.11 < 0.075 ? 0.7 : 0.1) * Math.sin((Math.PI * t) / 0.34)); },
  hop: () => { const noise = noiseMaker(14), air = resonator(); return hush(0.16, (t) => air(noise(), 500 + 3000 * t, 700) * Math.sin(Math.PI * Math.min(1, t / 0.16))); },
  squeak: () => hush(0.14, (t) => Math.sin(2 * Math.PI * (1500 + 1400 * Math.sin((Math.PI * t) / 0.14)) * t) * Math.sin((Math.PI * t) / 0.14) * 0.6),
  crash: () => { const noise = noiseMaker(15); return hush(0.6, (t) => ([2100, 3170, 4230, 5290].reduce((sum, hz, n) => sum + Math.sin(2 * Math.PI * hz * t + n) * Math.exp(-t * (13 + 5 * n)), 0) * 0.3 + noise() * Math.exp(-t * 32))); },
};

const PEAK = { purr: 0.5, hop: 0.35, lap: 0.5, crunch: 0.55, munch: 0.55 };

/** 16 bit mono WAV, brought to an even loudness and faded at both ends (except the purr, which loops). */
function toWav(samples, name) {
  const peak = samples.reduce((top, v) => Math.max(top, Math.abs(v)), 1e-9), gain = (PEAK[name] ?? 0.8) / peak;
  const fade = name === 'purr' ? 1 : 0.004 * RATE;
  const file = Buffer.alloc(44 + samples.length * 2);
  file.write('RIFF', 0); file.writeUInt32LE(36 + samples.length * 2, 4); file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16); file.writeUInt16LE(1, 20); file.writeUInt16LE(1, 22); file.writeUInt32LE(RATE, 24);
  file.writeUInt32LE(RATE * 2, 28); file.writeUInt16LE(2, 32); file.writeUInt16LE(16, 34); file.write('data', 36); file.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, n) => file.writeInt16LE(Math.round(v * gain * Math.min(1, n / fade, (samples.length - 1 - n) / fade) * 32767), 44 + n * 2));
  return file;
}

export const buildSounds = () => Object.fromEntries(Object.entries(RECIPES).map(([name, make]) => [name, toWav(make(), name)]));
