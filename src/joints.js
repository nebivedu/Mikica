import { clamp } from './raster.js';
import { PIECES } from './catalog.js';

/** How pieces hang on windows and on each other. A tie says what a piece hangs on and how; where it is follows from that. */
const CLICK_NEAR = 22; // dots around a joint in which a piece clicks into it
const FLUSH = 14; // dots around the top edge of a window in which a piece lines up with it
const HELD_BY = 20; // dots of a scratcher that have to stay beside its window
const isRope = (kind) => PIECES[kind].level === 0;

const contains = (box, x, y) => x > box.x && x < box.x + box.w && y > box.y && y < box.y + box.h;
const middleOf = (kind, { x, y }, size) => ({ x, y: y - (PIECES[kind].h / 2) * size });
/** Whether another window lies over a place on the window with the given id. */
const covered = (world, id, { x, y }) => world.windows.slice(0, Math.max(0, world.windows.findIndex((box) => box.id === id))).some((box) => contains(box, x, y));

function besideWindow(kind, tie, box, size) {
  const { w, h, level } = PIECES[kind], lowest = box.h + (tie.side && isRope(kind) ? (h - HELD_BY) * size : 0);
  const y = box.y + (tie.flush ? (level || h) * size : clamp(tie.down, 0, lowest));
  if (tie.how === 'face') return { x: box.x + Math.min(tie.across, box.w), y };
  return { x: (tie.side < 0 ? box.x : box.x + box.w) + tie.side * (w / 2) * size, y };
}

/** Whether a piece hangs on a window itself, not on another piece. */
export const onWindow = (tie) => tie?.how === 'side' || tie?.how === 'face';

/** Where a piece is that hangs like this; null when what it hangs on is not there. */
export function placeOf(kind, tie, props, world, size) {
  if (onWindow(tie)) {
    const box = world.windows.find(({ id }) => id === tie.to);
    return box ? besideWindow(kind, tie, box, size) : null;
  }
  const other = props.find(({ id }) => id === tie.to), its = PIECES[other?.kind], { w, h, level } = PIECES[kind];
  if (!its) return null;
  if (tie.how === 'end') return { x: other.x + tie.side * ((its.w + w) / 2) * size, y: other.y + (level - its.level) * size };
  if (tie.how === 'under') return { x: other.x + tie.side * ((its.w - w) / 2) * size, y: other.y + h * size };
  return { x: other.x - tie.side * ((w - its.w) / 2) * size, y: other.y - its.h * size }; // over the top of a scratcher
}

/** Whether a tie leads to the piece with this id, perhaps over others. */
const leadsTo = (tie, id, props, n = 0) => Boolean(tie) && (tie.to === id || (n <= props.length && leadsTo(props.find((prop) => prop.id === tie.to)?.tie, id, props, n + 1)));

/** Every way a piece could hang: beside each window, and at both ends of every other piece. */
function tiesFor(prop, y, others, world, size) {
  const { h, level } = PIECES[prop.kind];
  const windows = world.windows.flatMap((box) => [-1, 1].map((side) => ({
    to: box.id, how: 'side', side, down: y - box.y, flush: Math.abs(y - box.y - (level || h) * size) < FLUSH * size,
  })));
  const pieces = others.filter((other) => PIECES[other.kind] && !other.hidden && !leadsTo(other.tie, prop.id, others)).flatMap((other) => [-1, 1].map((side) => {
    if (isRope(prop.kind)) return { to: other.id, how: 'under', side: isRope(other.kind) ? other.tie?.side || side : side };
    return { to: other.id, how: isRope(other.kind) ? 'over' : 'end', side };
  }));
  return { windows, pieces };
}

const AIR = 3; // dots two pieces may overlap without being in each other's way
function boundsOf(kind, { x, y }, size) {
  const { w, h, level } = PIECES[kind], high = Math.min(h, level ? level + 2 : h);
  return { x0: x - (w / 2 - AIR) * size, x1: x + (w / 2 - AIR) * size, y0: y - (high - AIR) * size, y1: y - AIR * size };
}

/** Whether a piece has room there: on the screen, on the visible part of its window and not on top of another piece. */
function isFree(kind, place, tie, others, world, size) {
  const mine = boundsOf(kind, place, size), wide = (PIECES[kind].w / 2) * size;
  if (place.x < wide - 1 || place.x > world.w - wide + 1 || covered(world, tie.to, middleOf(kind, place, size))) return false;
  return !others.some((other) => {
    if (!PIECES[other.kind] || other.hidden) return false;
    const its = boundsOf(other.kind, other, size);
    return mine.x0 < its.x1 && mine.x1 > its.x0 && mine.y0 < its.y1 && mine.y1 > its.y0;
  });
}

const placesFor = (kind, ties, others, world, size) => ties.map((tie) => ({ ...placeOf(kind, tie, others, world, size), tie }))
  .filter((place) => isFree(kind, place, place.tie, others, world, size));

/** The joint a piece clicks into when it is let go at a place, {x, y, tie}: at the nearest one, else flat on the window there, else none. */
export function jointFor(prop, at, others, world, size, reach = CLICK_NEAR) {
  const { windows, pieces } = tiesFor(prop, at.y, others, world, size);
  const far = (place) => Math.hypot(place.x - at.x, place.y - at.y) - (place.tie.how === 'side' ? 2 * size : 0); // a window holds better than another piece
  const [best] = placesFor(prop.kind, [...windows, ...pieces], others, world, size).filter((place) => far(place) <= reach * size).sort((a, b) => far(a) - far(b));
  if (best) return best;
  const middle = middleOf(prop.kind, at, size), box = world.windows.find((window) => contains(window, middle.x, middle.y));
  return box ? { x: at.x, y: at.y, tie: { to: box.id, how: 'face', side: 0, across: at.x - box.x, down: at.y - box.y } } : null;
}

const EASY = 90; // dots above the floor where a piece is hung that nobody has placed
/** Where a piece goes that was only clicked: on with the row, else beside the nearest window; null when there is no such place. */
export function jointNear(kind, x, others, world, size) {
  const { h, level } = PIECES[kind], rope = isRope(kind), y = world.floor - (rope ? 8 : EASY) * size;
  const { windows, pieces } = tiesFor({ kind }, y, others, world, size);
  const fits = (place) => place.y - (level || h) * size > world.top + 62 * size && place.y < world.floor - 2 * size;
  const beside = placesFor(kind, windows, others, world, size).filter(fits).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
  const further = placesFor(kind, pieces.toReversed(), others, world, size).filter(fits);
  return (rope ? [...beside, ...further] : [...further, ...beside])[0] ?? null;
}

/** The window a piece hangs on in the end, perhaps over other pieces. */
function windowOf(tie, others, n = 0) {
  if (!tie || n > others.length) return null;
  return onWindow(tie) ? tie.to : windowOf(others.find(({ id }) => id === tie.to)?.tie, others, n + 1);
}

/** Fixed pieces: they follow what they hang on. Without it they stay where they are, and wait for their window to come back. */
export function hangOn(prop, others, world, size) {
  const place = prop.tie && placeOf(prop.kind, prop.tie, others, world, size), still = { on: 'air', vx: 0, vy: 0 };
  if (place) return { ...place, ...still, hidden: covered(world, windowOf(prop.tie, others), middleOf(prop.kind, place, size)) };
  const edge = 20 * size, waits = onWindow(prop.tie);
  return { ...still, x: clamp(prop.x, edge, world.w - edge), y: clamp(prop.y, world.top + edge, world.floor), hidden: false, tie: waits ? prop.tie : null };
}
