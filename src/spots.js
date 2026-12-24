import { clamp } from './raster.js';
import { isFixed } from './catalog.js';
import { sizeOf } from './state.js';
import { surfaceUnder } from './world.js';

/** How wide the things are that stay where they are put, in dots. */
export const WIDE = Object.freeze({ towel: 66, cushion: 46, post: 28, tree: 56, tower: 72, house: 62, steps: 64, tunnel: 108, hoop: 36, plant: 23, fishbowl: 20, books: 37, parcel: 38, box: 46 });
const ELBOW_ROOM = 5;    // dots between two things
const NEXT_TO_HER = 74;  // dots from her to something new
const DROP_FROM = 110; // dots it falls

/** What new things land on: what she is on, but not her tree, and not a window right below the menu bar, where only she fits. */
function groundOf({ cat, props }, surfaces) {
  const here = surfaceUnder(surfaces, cat.on, cat.x) ?? surfaces[0];
  if (here.sunk) return surfaces[0];
  if (!here.thing) return here;
  const thing = props.find(({ id }) => id === here.thing);
  return surfaces.find(({ id, thing: other }) => !other && id === thing?.on) ?? surfaces[0];
}

/** Whether something this wide would stand clear of everything on that ground, also of what is still falling. */
const standsClear = (props, ground, x, half, size) => props.every((prop) => !WIDE[prop.kind] || prop.held || isFixed(prop.kind) || (prop.on !== null && prop.on !== ground.id)
  || Math.abs(prop.x - x) >= half + (WIDE[prop.kind] / 2 + ELBOW_ROOM) * size);

/** Where it is the least crowded, when nothing has room to stand clear any more. */
function leastCrowded(props, ground, places) {
  const others = props.filter((prop) => WIDE[prop.kind] && !prop.held && !isFixed(prop.kind) && (prop.on === null || prop.on === ground.id));
  const room = (x) => Math.min(...others.map((prop) => Math.abs(prop.x - x)));
  return places.reduce((best, x) => (room(x) > room(best) ? x : best));
}

/** Above a free place next to her, on the same window if she sits on one; the nearest one when things stand around already. */
export function besideHer(state, { world, surfaces }, kind = null) {
  const size = sizeOf(state), { cat } = state, here = groundOf(state, surfaces), half = (kind && WIDE[kind] ? WIDE[kind] / 2 : 0) * size;
  const low = Math.max(24 * size, half, here.x0 + Math.max(14 * size, half)), high = Math.max(low, Math.min(world.w - Math.max(24 * size, half), here.x1 - Math.max(14 * size, half)));
  const [front, back] = [cat.facing, -cat.facing].map((side) => cat.x + side * NEXT_TO_HER * size);
  const x = front > low && front < high ? front : back > low && back < high ? back : clamp(front, low, high);
  const y = Math.max(world.top + 24, Math.min(here.thing ? cat.y : here.y, world.floor) - DROP_FROM * size);
  if (!half || standsClear(state.props, here, x, half, size)) return { x, y };
  const step = 4 * size, places = Array.from({ length: Math.floor((high - low) / step) + 1 }, (_, n) => low + n * step);
  const clear = places.filter((place) => standsClear(state.props, here, place, half, size)).sort((a, b) => Math.abs(a - x) - Math.abs(b - x));
  return { x: clear[0] ?? leastCrowded(state.props, here, places), y };
}
