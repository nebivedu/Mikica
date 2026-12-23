import { clamp } from './raster.js';
import { highOf, IN_AIR, PIECES } from './catalog.js';
import { MARGIN } from './moves.js';
import { FLOOR } from './world.js';

const JUMP = 110;  // dots she jumps up to catch hold of a scratcher
const JUMP_FROM = 30;  // dots from a scratcher to where she jumps at it
const ABOVE = 22;  // dots above a scratcher that she reaches with her paws from its top
const IN_SIGHT = 30; // dots from the top of the screen that she climbs at most
const BESIDE_IT = 20; // dots beside a scratcher that a climbing cat takes up

/** The topmost of the scratchers that hang under each other. */
function topmost(mat, props, n = 0) {
  const upper = mat.tie?.how === 'under' && props.find(({ id }) => id === mat.tie.to);
  return upper && upper.kind === mat.kind && n < props.length ? topmost(upper, props, n + 1) : mat;
}

/** The shelf, bridge or hammock right on top of a scratcher, whatever it hangs on: that way she cannot get past it. */
function lidOf(top, props, world, size) {
  const end = top.y - highOf(top) * size, box = top.tie?.how === 'side' && world.windows.find(({ id }) => id === top.tie.to);
  const over = props.filter((prop) => PIECES[prop.kind]?.level > 0 && !prop.hidden && prop.on === IN_AIR && Math.abs(prop.x - top.x) <= (PIECES[prop.kind].w / 2) * size
    && prop.y >= end - ABOVE * size && prop.y <= end + 14 * size && !(box && box.y > prop.y + 1)); // above the edge of its window it is not in the way
  return over.reduce((low, prop) => (!low || prop.y > low.y ? prop : low), undefined);
}

/** What she gets onto from the top of a scratcher: the piece right on top of it, else its window, else the next surface above it. */
function ledgeOver({ top, lid }, over, surfaces, size) {
  const { tie } = top, end = top.y - highOf(top) * size;
  const leads = (s) => (lid ? s.thing === lid.id : s.y < top.y - 30 * size && ((tie?.how === 'side' && s.id === tie.to) || (s.y >= end - ABOVE * size && s.y <= end + 14 * size)));
  return surfaces.filter((s) => s.id !== FLOOR && over >= s.x0 && over <= s.x1 && leads(s)).reduce((low, s) => (!low || s.y > low.y ? s : low), undefined);
}

/** Climbing on one side: where the edge is, and where she stands once she is up; onto its window always on the window's side. */
function sideOfMat(mat, side, { top, lid }, surfaces, size) {
  const half = PIECES.scratcher.w / 2, edge = mat.x + side * half * size;
  const over = top.tie?.how === 'side' && !lid ? top.x + top.tie.side * (half - MARGIN) * size : edge - side * MARGIN * size;
  return { side, edge, over, ledge: ledgeOver({ top, lid }, over, surfaces, size) };
}

/** The better side: on the screen, then one that leads somewhere, then one without a window in the way; the outer one of two equal ones. */
function bestSide(mat, props, surfaces, world, size) {
  const top = topmost(mat, props), lid = lidOf(top, props, world, size), end = mat.y - highOf(mat) * size;
  const worth = ({ edge, side, ledge }) => {
    const x = edge + side * BESIDE_IT * size, seen = x > MARGIN * size && x < world.w - MARGIN * size;
    const blocked = mat.tie?.how === 'under' && world.windows.some((box) => x > box.x && x < box.x + box.w && end > box.y && end < box.y + box.h);
    return (seen ? 4 : 0) + (ledge ? 2 : 0) + (blocked ? 0 : 1);
  };
  const first = mat.tie?.side || -1, [outer, inner] = [first, -first].map((side) => sideOfMat(mat, side, { top, lid }, surfaces, size));
  return worth(inner) > worth(outer) ? inner : outer;
}

/** Every scratcher as a way up: its edge, where she stands before it, how high she climbs, and what she gets onto; to is null when there is nothing up there. */
export function climbsOf(props, surfaces, world, size) {
  const { w } = PIECES.scratcher;
  return props.filter((prop) => prop.kind === 'scratcher' && prop.on === IN_AIR && !prop.hidden).map((mat) => {
    const { side, edge, over, ledge } = bestSide(mat, props, surfaces, world, size), top = mat.y - highOf(mat) * size;
    return { id: mat.id, side, edge, over, at: edge + side * JUMP_FROM * size, x: mat.x - (w / 2) * size, w: w * size, top, foot: mat.y, y: Math.max(ledge?.y ?? top, world.top + IN_SIGHT * size), to: ledge?.id ?? null };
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
