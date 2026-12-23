import { clamp } from './raster.js';
import { sizeOf } from './state.js';
import { MARGIN, standingOn } from './moves.js';
import { FLOOR } from './world.js';
import { adjoins } from './things.js';
import { startsAt } from './climbs.js';

const UP = 130;     // dots she jumps up without thinking twice
const LEAP_ACROSS = 120; // dots she jumps sideways
const inside = (s, x, margin) => {
  const edge = Math.min(margin, (s.x1 - s.x0) / 2);
  return clamp(x, s.x0 + edge, s.x1 - edge);
};

/** How much effort it is to jump from a, where she stands at x, onto b. High jumps are hard work, so she takes stairs when there are some. */
function effort(a, b, at, size) {
  const across = Math.max(0, b.x0 - a.x1, a.x0 - b.x1) / size, up = (a.y - b.y) / size;
  if (up > UP || across > LEAP_ACROSS) return Infinity;
  const walk = Math.abs(clamp(at, b.x0, b.x1) - at) / size;
  return 0.5 + (up > 0 ? (up / 48) ** 2 : 0.5 * (up / 110) ** 2) + (across / 70) ** 2 + walk / 260;
}

/** How she gets from a onto b: simply on, up a scratcher, or with a jump; and with how much effort. */
function linkOf(a, b, at, climbs, size) {
  const walk = (x) => Math.abs(x - at) / size / 260;
  if (adjoins(a, b, size)) return { cost: 0.05 + walk(clamp(at, b.x0, b.x1)) };
  const jump = effort(a, b, at, size), climb = climbs.find((one) => one.to === b.id && one.over >= b.x0 && one.over <= b.x1 && startsAt(a, one, size));
  const up = climb ? 0.8 + (a.y - b.y) / size / 120 + walk(climb.at) : Infinity;
  return up < jump ? { cost: up, climb } : { cost: jump };
}

/** The easiest way from one surface to another as [{ to, climb }]; straight there when nothing is in between to step on. */
function easiest(from, goal, at, { surfaces, climbs = [] }, size) {
  const known = new Map([[from, { cost: 0, at, way: [] }]]), done = new Set();
  for (;;) {
    const [here, best] = [...known].filter(([s]) => !done.has(s)).reduce((a, b) => (!a[1] || b[1].cost < a[1].cost ? b : a), []);
    if (!here) return [{ to: goal }];
    if (here === goal) return best.way;
    done.add(here);
    for (const next of surfaces) {
      if (done.has(next)) continue;
      const { cost: more, climb } = linkOf(here, next, best.at, climbs, size), cost = best.cost + more;
      if (cost < (known.get(next)?.cost ?? Infinity)) known.set(next, { cost, at: climb ? climb.over : clamp(best.at, next.x0, next.x1), way: [...best.way, { to: next, climb }] });
    }
  }
}

/** Up onto b: looks up first when it is high, then straight up, catching the edge or clearing it. */
function jumpUp(a, b, x, at, size, dice, pace) {
  const high = (a.y - b.y) / size, land = inside(b, at, MARGIN * size), tall = high > 46, hurry = pace === 'run';
  const side = x <= land ? -1 : 1;
  const start = inside(a, land + (tall ? 0 : side * 32 * size), MARGIN * size);
  const catches = tall && (high > 90 || dice.chance(0.6));
  return [
    { do: 'go', x: start, pace }, { do: 'face', x: tall ? land + side * -9 * size : land },
    ...(tall && !hurry ? [{ do: 'stay', motion: 'lookUp', secs: dice.between(0.6, 1.2) }] : []),
    { do: 'leap', x: land, to: b.id, rise: tall ? 14 : 9, grab: catches },
    catches ? { do: 'pullUp', hang: hurry ? 0.15 : dice.between(0.25, 1) } : { do: 'stay', motion: 'land', secs: hurry ? 0.16 : 0.36 },
  ];
}

function jumpDown(a, b, x, at, size, pace) {
  const near = clamp(at, x - 90 * size, x + 90 * size), land = inside(b, near, MARGIN * size), hurry = pace === 'run';
  const start = inside(a, clamp(x, land - 90 * size, land + 90 * size), 6 * size);
  return [
    ...(Math.abs(start - x) > 2 ? [{ do: 'go', x: start, pace }] : []), { do: 'face', x: land },
    ...((b.y - a.y) / size > 60 && !hurry ? [{ do: 'stay', motion: 'lookDown', secs: 0.55 }] : []),
    { do: 'leap', x: land, to: b.id, rise: 7 }, { do: 'stay', motion: 'land', secs: hurry ? 0.16 : 0.36 },
  ];
}

/** Up a scratcher and over the edge above it. */
export const climbUpon = (climb, pace, { look = 0.6, hang = 0.5, ...more } = {}) => [
  { do: 'go', x: climb.at, pace }, { do: 'face', x: climb.edge }, ...(pace === 'run' ? [] : [{ do: 'stay', motion: 'lookUp', secs: look }]),
  { do: 'scale', id: climb.id, side: climb.side, fast: pace === 'run', ...more }, { do: 'pullUp', hang: pace === 'run' ? 0.15 : hang }, { do: 'air' },
];

/** Steps that bring her to the surface with the given name, near x. Empty when she is there or cannot get there. */
export function routeTo(state, tools, id, x, pace = 'trot') {
  const { surfaces, dice } = tools, size = sizeOf(state);
  const from = standingOn(state, tools);
  const away = (s) => Math.max(0, s.x0 - x, x - s.x1);
  const goal = surfaces.filter((s) => s.id === id).sort((a, b) => away(a) - away(b))[0];
  if (!from || !goal || from === goal) return [];
  const way = easiest(from, goal, state.cat.x, tools, size);
  return way.reduce(({ here, at, steps }, { to, climb }, n) => {
    if (climb) return { here: to, at: climb.over, steps: [...steps, ...climbUpon(climb, pace)] };
    if (adjoins(here, to, size)) {
      const land = inside(to, x, MARGIN * size), after = way[n + 1];
      return { here: to, at: land, steps: [...steps, { do: 'cross', to: to.id, x: land, pace, pass: Boolean(after && !after.climb && adjoins(to, after.to, size)) }] };
    }
    const jump = here.y > to.y ? jumpUp(here, to, at, x, size, dice, pace) : jumpDown(here, to, at, x, size, pace);
    return { here: to, at: jump.findLast((item) => item.do === 'leap').x, steps: [...steps, ...jump] };
  }, { here: from, at: state.cat.x, steps: [] }).steps;
}

export const toFloor = (state, tools, x, pace) => routeTo(state, tools, FLOOR, x, pace);
