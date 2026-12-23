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

function canJump(a, b, size) {
  const across = Math.max(0, b.x0 - a.x1, a.x0 - b.x1);
  return a.y - b.y <= UP * size && across <= LEAP_ACROSS * size;
}

/** The fewest jumps from one surface to another; straight there when nothing is in between to step on. */
function hops(from, goal, surfaces, size) {
  let paths = [[from]];
  const seen = new Set([from]);
  for (let n = 0; n < 5 && paths.length; n++) {
    const next = [];
    for (const path of paths) {
      for (const s of surfaces) {
        if (seen.has(s) || !canJump(path.at(-1), s, size)) continue;
        if (s === goal) return [...path.slice(1), s];
        seen.add(s);
        next.push([...path, s]);
      }
    }
    paths = next;
  }
  return [goal];
}

/** Up onto b: looks up first when it is high, then straight up, catching the edge or clearing it. */
function jumpUp(a, b, x, at, size, dice, pace) {
  const high = (a.y - b.y) / size, land = inside(b, at, MARGIN * size), tall = high > 46;
  const side = x <= land ? -1 : 1;
  const start = inside(a, land + (tall ? 0 : side * 32 * size), MARGIN * size);
  const catches = tall && (high > 90 || dice.chance(0.6));
  return [
    { do: 'go', x: start, pace }, { do: 'face', x: tall ? land + side * -9 * size : land },
    ...(tall ? [{ do: 'stay', motion: 'lookUp', secs: dice.between(0.6, 1.2) }] : []),
    { do: 'leap', x: land, to: b.id, rise: tall ? 14 : 9, grab: catches },
    catches ? { do: 'pullUp', hang: dice.between(0.25, 1) } : { do: 'stay', motion: 'land', secs: 0.36 },
  ];
}

function jumpDown(a, b, x, at, size, pace) {
  const near = clamp(at, x - 90 * size, x + 90 * size), land = inside(b, near, MARGIN * size);
  const start = inside(a, clamp(x, land - 90 * size, land + 90 * size), 6 * size);
  return [
    ...(Math.abs(start - x) > 2 ? [{ do: 'go', x: start, pace }] : []), { do: 'face', x: land },
    ...((b.y - a.y) / size > 60 ? [{ do: 'stay', motion: 'lookDown', secs: 0.55 }] : []),
    { do: 'leap', x: land, to: b.id, rise: 7 }, { do: 'stay', motion: 'land', secs: 0.36 },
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
  return hops(from, goal, surfaces, size).flatMap((next) => {
    const steps = here.y > next.y ? jumpUp(here, next, at, x, size, dice, pace) : jumpDown(here, next, at, x, size, pace);
    here = next;
    at = steps.findLast((item) => item.do === 'leap').x;
    return steps;
  });
}

export const toFloor = (state, tools, x, pace) => routeTo(state, tools, FLOOR, x, pace);
