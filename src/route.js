import { clamp } from './raster.js';
import { sizeOf } from './state.js';
import { MARGIN, standingOn } from './moves.js';
import { FLOOR } from './world.js';

const UP = 130;     // dots she jumps up without thinking twice
const LEAP_ACROSS = 120; // dots she jumps sideways
const inside = (s, x, margin) => {
  const edge = Math.min(margin, (s.x1 - s.x0) / 2);
  return clamp(x, s.x0 + edge, s.x1 - edge);
};

/** How much effort it is to get from a, where she stands at x, onto b. High jumps are hard work, so she takes stairs when there are some. */
function effort(a, b, at, size) {
  const across = Math.max(0, b.x0 - a.x1, a.x0 - b.x1) / size, up = (a.y - b.y) / size;
  if (up > UP || across > LEAP_ACROSS) return Infinity;
  const walk = Math.abs(clamp(at, b.x0, b.x1) - at) / size;
  return 0.5 + (up > 0 ? (up / 48) ** 2 : 0.5 * (up / 110) ** 2) + (across / 70) ** 2 + walk / 260;
}

/** The easiest way from one surface to another; straight there when nothing is in between to step on. */
function easiest(from, goal, at, surfaces, size) {
  const known = new Map([[from, { cost: 0, at, way: [] }]]), done = new Set();
  for (;;) {
    const [here, best] = [...known].filter(([s]) => !done.has(s)).reduce((a, b) => (!a[1] || b[1].cost < a[1].cost ? b : a), []);
    if (!here) return [goal];
    if (here === goal) return best.way;
    done.add(here);
    for (const next of surfaces) {
      if (done.has(next)) continue;
      const cost = best.cost + effort(here, next, best.at, size);
      if (cost < (known.get(next)?.cost ?? Infinity)) known.set(next, { cost, at: clamp(best.at, next.x0, next.x1), way: [...best.way, next] });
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

/** Steps that bring her to the surface with the given name, near x. Empty when she is there or cannot get there. */
export function routeTo(state, tools, id, x, pace = 'trot') {
  const { surfaces, dice } = tools, size = sizeOf(state);
  const from = standingOn(state, tools);
  const away = (s) => Math.max(0, s.x0 - x, x - s.x1);
  const goal = surfaces.filter((s) => s.id === id).sort((a, b) => away(a) - away(b))[0];
  if (!from || !goal || from === goal) return [];
  let [here, at] = [from, state.cat.x];
  return easiest(from, goal, at, surfaces, size).flatMap((next) => {
    const steps = here.y > next.y ? jumpUp(here, next, at, x, size, dice, pace) : jumpDown(here, next, at, x, size, pace);
    here = next;
    at = steps.findLast((item) => item.do === 'leap').x;
    return steps;
  });
}

export const toFloor = (state, tools, x, pace) => routeTo(state, tools, FLOOR, x, pace);
