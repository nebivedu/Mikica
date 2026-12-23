import { clamp } from './raster.js';
import { IN_AIR, PIECES } from './catalog.js';
import { MARGIN } from './moves.js';
import { FLOOR } from './world.js';

const JUMP = 110;  // dots she jumps up to catch hold of a scratcher
const JUMP_FROM = 30;  // dots from a scratcher to where she jumps at it
const ABOVE = 46;  // dots above a scratcher that she still gets onto from its top

/** The side she climbs a scratcher on: the outer one, unless a window or the end of the screen is in the way there. */
function climbingSide(mat, world, size) {
  const { w, h } = PIECES.scratcher, first = mat.tie?.side || -1;
  const open = (side) => {
    const x = mat.x + side * (w / 2 + 20) * size;
    return x > MARGIN * size && x < world.w - MARGIN * size && !(mat.tie?.how === 'under' && world.windows.some((box) => x > box.x && x < box.x + box.w && mat.y - (h / 2) * size > box.y && mat.y - (h / 2) * size < box.y + box.h));
  };
  return open(first) || !open(-first) ? first : -first;
}

/** What she gets onto from the top of a scratcher: its window, or the next surface right above it. */
function ledgeOver(mat, over, props, surfaces, size, n = 0) {
  const { tie } = mat, top = mat.y - PIECES.scratcher.h * size, upper = tie?.how === 'under' && props.find(({ id }) => id === tie.to);
  if (upper && upper.kind === mat.kind && n < props.length) return ledgeOver(upper, over, props, surfaces, size, n + 1);
  return surfaces.filter((s) => s.id !== FLOOR && over >= s.x0 && over <= s.x1 && s.y < mat.y - 30 * size
    && ((tie?.how === 'side' && s.id === tie.to) || (s.y >= top - ABOVE * size && s.y <= top + 14 * size)))
    .reduce((low, s) => (!low || s.y > low.y ? s : low), undefined);
}

/** Every scratcher as a way up: its edge, where she stands before it, and what she gets onto; to is null when there is nothing up there. */
export function climbsOf(props, surfaces, world, size) {
  return props.filter((prop) => prop.kind === 'scratcher' && prop.on === IN_AIR && !prop.hidden).map((mat) => {
    const side = climbingSide(mat, world, size), edge = mat.x + side * (PIECES.scratcher.w / 2) * size, over = edge - side * MARGIN * size;
    const ledge = ledgeOver(mat, over, props, surfaces, size);
    return { id: mat.id, side, edge, over, at: edge + side * JUMP_FROM * size, foot: mat.y, y: ledge?.y ?? mat.y - PIECES.scratcher.h * size, to: ledge?.id ?? null };
  });
}

/** Whether she can jump at a scratcher from this surface. */
export const startsAt = (s, climb, size) => {
  const edge = Math.min(MARGIN * size, (s.x1 - s.x0) / 2);
  return Math.abs(clamp(climb.at, s.x0 + edge, s.x1 - edge) - climb.at) <= 40 * size && s.y > climb.y + 40 * size && s.y - climb.foot <= JUMP * size;
};
/** The surface right below a scratcher. */
export const footOf = (climb, surfaces, size) => surfaces.filter((s) => startsAt(s, climb, size))
  .reduce((best, s) => (!best || Math.abs(s.y - climb.foot) < Math.abs(best.y - climb.foot) ? s : best), undefined);
