/** Mikica's voice, built the way a throat works: a tone with all its overtones, shaped by a mouth that opens and closes. */
export const RATE = 32000;
const TAU = 2 * Math.PI;
const mix = (a, b, f) => a + (b - a) * f;

/** Smooth curve through [time share, value] points. */
export function curve(points, f) {
  const n = points.findIndex(([at]) => at >= f);
  if (n <= 0) return n === 0 ? points[0][1] : points.at(-1)[1];
  const [[a, x], [b, y]] = [points[n - 1], points[n]], g = (f - a) / (b - a);
  return mix(x, y, g * g * (3 - 2 * g));
}

export function noiseMaker(seed) {
  let now = seed;
  return () => { now = (Math.imul(now, 1103515245) + 12345) & 0x7fffffff; return now / 0x3fffffff - 1; };
}

/** Slow random drifting between -1 and 1, about speed times a second: no living throat holds a tone exactly. */
function drift(seed, speed) {
  const noise = noiseMaker(seed), stops = Array.from({ length: 200 }, noise);
  return (t) => { const at = t * speed, n = Math.floor(at), g = at - n; return mix(stops[n % 200], stops[(n + 1) % 200], g * g * (3 - 2 * g)); };
}

/** Two pole resonance whose frequency may change with every sample. */
export function resonator() {
  let [y1, y2] = [0, 0];
  return (x, frequency, width) => {
    const r = Math.exp((-Math.PI * width) / RATE), y = (1 - r) * Math.sqrt(1 - 2 * r * Math.cos((2 * TAU * frequency) / RATE) + r * r) * x + 2 * r * Math.cos((TAU * frequency) / RATE) * y1 - r * r * y2;
    [y2, y1] = [y1, y];
    return y;
  };
}

/** How strongly a mouth passes a tone of this height. A cat's throat is about half as long as a person's, so everything lies higher. */
function mouth(hz, open, tongue) {
  const peaks = [[mix(520, 1250, open), mix(150, 240, open), 1], [mix(1500, 2500, tongue) + 350 * open, 330, mix(0.3, 0.85, open)], [mix(3500, 4100, tongue), 520, mix(0.12, 0.5, open)], [5900, 900, 0.22 * open], [8200, 1400, 0.1 * open]];
  return peaks.reduce((sum, [at, width, gain]) => sum + gain / Math.sqrt(1 + ((hz - at) / width) ** 2), 0) + 0.05;
}

/**
 * One call. pitch, open, tongue and loud are curves over its length; effort makes it brighter, rough adds the
 * creak of a cat that means it, trill rolls it like a purr.
 */
export function call({ seconds, pitch, open, tongue, loud, effort = 0.5, rough = 0, breath = 0.03, trill = 0, seed = 1 }) {
  const count = Math.floor(seconds * RATE), noise = noiseMaker(seed), [slow, quick, shimmer] = [drift(seed + 1, 7), drift(seed + 2, 60), drift(seed + 3, 24)];
  const [air1, air2] = [resonator(), resonator()], BLOCK = 64, MOST = 26, phases = new Float64Array(MOST + 1).map((_, k) => (k * k * 0.7) % TAU);
  const levels = new Float64Array(MOST + 1), goals = new Float64Array(MOST + 1), out = new Float32Array(count);
  let half = 0;
  for (let n = 0; n < count; n++) {
    const f = n / count, t = n / RATE, roll = trill ? Math.sin(TAU * 27 * t) : 0;
    const hz = curve(pitch, f) * (1 + 0.014 * slow(t) + 0.005 * quick(t) + 0.05 * trill * roll), opened = curve(open, f), force = curve(loud, f);
    if (n % BLOCK === 0) {
      const slope = 1.75 - 0.75 * effort - 0.35 * force * opened, tone = curve(tongue, f);
      for (let k = 1; k <= MOST; k++) goals[k] = hz * k < RATE * 0.44 ? mouth(hz * k, opened, tone) * k ** -slope : 0;
      if (n === 0) levels.set(goals);
    }
    let sum = 0;
    for (let k = 1; k <= MOST; k++) {
      levels[k] += (goals[k] - levels[k]) * 0.02;
      phases[k] = (phases[k] + (TAU * hz * k) / RATE) % TAU;
      sum += levels[k] * Math.sin(phases[k]);
    }
    half = (half + (Math.PI * hz) / RATE) % TAU; // every second swing a little weaker: that is the creak
    const hiss = noise() * breath * (0.55 + 0.45 * Math.sin(phases[1]));
    const wind = air1(hiss, mix(900, 1700, opened), 700) * 5 + air2(hiss, 4300, 1800) * 3;
    out[n] = (sum * (1 + rough * curve([[0, 0], [0.45, 0.3], [0.8, 1], [1, 0.8]], f) * Math.sin(half)) + wind) * force * (1 + 0.07 * shimmer(t)) * (1 - trill * (0.38 - 0.38 * roll));
  }
  return room(out);
}

/** Takes away what small loudspeakers cannot play anyway. */
export function highPass(samples, hz, times = 2) {
  const f = Math.exp((-TAU * hz) / RATE);
  return Array.from({ length: times }).reduce((now) => { let [out, before] = [0, 0]; return now.map((v) => { out = f * (out + v - before); before = v; return out; }); }, samples);
}

/** The faint echo of a living room, so that she does not seem to sit inside the loudspeaker. */
export function room(dry, amount = 0.16) {
  const taps = [[0.0091, 0.7], [0.0147, -0.55], [0.0213, 0.5], [0.0297, -0.36], [0.0389, 0.3], [0.0521, 0.2]], tail = Math.floor(0.09 * RATE), out = new Float32Array(dry.length + tail);
  let soft = 0;
  for (let n = 0; n < out.length; n++) {
    const echo = taps.reduce((sum, [late, gain]) => sum + gain * (dry[n - Math.floor(late * RATE)] ?? 0), 0);
    soft += (echo - soft) * 0.34; // walls and sofas swallow the high tones
    out[n] = (dry[n] ?? 0) + soft * amount;
  }
  return out;
}
