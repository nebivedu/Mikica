import { TOPS } from './catalog.js';
import { FLOOR, HEAD_ROOM } from './world.js';

/** What a thing on the screen offers to stand on. Every level of a cat tree has its own name. */
export const topsOf = (prop, size) => (TOPS[prop.kind] ?? []).map(({ at, w, h }, n) => {
  const middle = prop.x + at * size;
  return { id: prop.id + '+'.repeat(n), thing: prop.id, x0: middle - (w * size) / 2, x1: middle + (w * size) / 2, y: prop.y - h * size, left: prop.x };
});
export const ownerOf = (id) => String(id).replace(/\++$/, '');

const AT_SIDE = 16; // dots from the side of the screen that her middle keeps

/** Floor, windows and things she can get onto; levels beyond the side of the screen do not count. */
export function surfacesWith(base, props, world, size) {
  const tops = props.filter((prop) => !prop.hidden).flatMap((prop) => topsOf(prop, size));
  return [...base, ...tops.filter((top) => top.y >= world.top + HEAD_ROOM * size && top.x1 >= AT_SIDE * size && top.x0 <= world.w - AT_SIDE * size)
    .map((top) => ({ ...top, x0: Math.max(0, top.x0), x1: Math.min(world.w, top.x1) }))];
}

/** Things ordered so that whatever carries something comes before what it carries. */
export function byDepth(props) {
  const byId = new Map(props.map((prop) => [prop.id, prop]));
  const depth = (prop, n = 0) => {
    const below = prop?.on && byId.get(ownerOf(prop.on));
    return below && n < props.length ? 1 + depth(below, n + 1) : 0;
  };
  return [...props].sort((a, b) => depth(a) - depth(b));
}

/** The highest surface at x that is no more than reach below y; the floor when there is none. */
export function surfaceBelow(surfaces, x, y, reach) {
  const under = surfaces.filter((s) => s.id !== FLOOR && x >= s.x0 && x <= s.x1 && s.y >= y - 4 && s.y - y <= reach);
  return under.reduce((best, s) => (s.y < best.y ? s : best), surfaces[0]);
}
