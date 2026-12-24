import { clamp } from './raster.js';
import { highOf, PIECES } from './catalog.js';

/** How pieces hang on windows and on each other. A tie says what a piece hangs on and how; where it is follows from that. */
const CLICK_NEAR = 22; // dots around a joint in which a piece clicks into it
const FLUSH = 14; // dots around the top edge of a window in which a piece lines up with it
const LOWEST = 90; // dots above the floor down to which a scratcher goes when its window hangs higher, so that she can reach it
const UPPER = 20; // dots below the upper end of a scratcher at which it has to be seen
export const SHORTEST = 37; // dots: both its ends and one piece of rope
const isRope = (kind) => PIECES[kind]?.level === 0;

const contains = (box, x, y) => x > box.x && x < box.x + box.w && y > box.y && y < box.y + box.h;
const middleOf = (kind, { x, y, high }, size) => ({ x, y: y - (highOf({ kind, high }) / 2) * size });
/** Whether another window lies over a place on the window with the given id. */
const covered = (world, id, { x, y }) => world.windows.slice(0, Math.max(0, world.windows.findIndex((box) => box.id === id))).some((box) => contains(box, x, y));
/** Where a piece has to be seen to be there: its middle, but the upper end of a scratcher at the side of a window, which can go on far below it. */
const eyeOf = (kind, place, size) => (isRope(kind) && place.tie?.how === 'side' ? { x: place.x, y: place.y - (highOf({ kind, high: place.high }) - UPPER) * size } : middleOf(kind, place, size));

/** A scratcher covers the whole side of a window, so that she climbs on it all the way up; inside the edge when there is no room beside it. */
function alongSide(side, box, world, size) {
  const half = (PIECES.scratcher.w / 2) * size, edge = side < 0 ? box.x : box.x + box.w, beside = edge + side * half;
  const end = Math.min(world.floor, Math.max(box.y + box.h, world.floor - LOWEST * size)), high = Math.max(SHORTEST, Math.round((end - box.y) / size));
  return { x: beside < half - 1 || beside > world.w - half + 1 ? edge - side * half : beside, y: Math.min(world.floor, box.y + high * size), high };
}

function besideWindow(kind, tie, box, world, size) {
  if (tie.how === 'side' && isRope(kind)) return alongSide(tie.side, box, world, size);
  const { w, h, level } = PIECES[kind], y = box.y + (tie.flush ? (level || h) * size : clamp(tie.down, 0, box.h));
  if (tie.how === 'face') return { x: box.x + Math.min(tie.across, box.w), y };
  return { x: (tie.side < 0 ? box.x : box.x + box.w) + tie.side * (w / 2) * size, y };
}

/** Whether a piece hangs on a window itself, not on another piece. */
export const onWindow = (tie) => tie?.how === 'side' || tie?.how === 'face';

/** Where a piece is that hangs like this; null when what it hangs on is not there. */
export function placeOf(kind, tie, props, world, size) {
  if (onWindow(tie)) {
    const box = world.windows.find(({ id }) => id === tie.to);
    return box ? { high: undefined, ...besideWindow(kind, tie, box, world, size) } : null;
  }
  const other = props.find(({ id }) => id === tie.to), its = PIECES[other?.kind], { w, h, level } = PIECES[kind];
  if (!its) return null;
  if (tie.how === 'end') return { x: other.x + tie.side * ((its.w + w) / 2) * size, y: other.y + (level - its.level) * size };
  if (tie.how === 'under') {
    const room = Math.floor((world.floor - other.y) / size), high = room < h ? Math.max(SHORTEST, room) : undefined; // shorter when the floor is near
    return { x: other.x + tie.side * ((its.w - w) / 2) * size, y: Math.min(world.floor, other.y + highOf({ kind, high }) * size), high };
  }
  return { x: other.x - tie.side * ((w - its.w) / 2) * size, y: other.y - highOf(other) * size }; // over the top of a scratcher
}

/** Whether a tie leads to the piece with this id, perhaps over others. */
export const leadsTo = (tie, id, props, n = 0) => Boolean(tie) && (tie.to === id || (n <= props.length && leadsTo(props.find((prop) => prop.id === tie.to)?.tie, id, props, n + 1)));

/** Every way a piece could hang: beside each window, and at both ends of every other piece. */
function tiesFor(prop, y, others, world, size) {
  const { h, level } = PIECES[prop.kind];
  const windows = world.windows.flatMap((box) => [-1, 1].map((side) => ({
    to: box.id, how: 'side', side, down: y - box.y, flush: !isRope(prop.kind) && Math.abs(y - box.y - (level || h) * size) < FLUSH * size,
  })));
  const pieces = others.filter((other) => PIECES[other.kind] && !other.hidden && !leadsTo(other.tie, prop.id, others)).flatMap((other) => [-1, 1].map((side) => {
    if (isRope(prop.kind)) return { to: other.id, how: 'under', side: isRope(other.kind) ? other.tie?.side || side : side };
    return { to: other.id, how: isRope(other.kind) ? 'over' : 'end', side };
  }));
  return { windows, pieces };
}

const AIR = 3; // dots two pieces may overlap without being in each other's way
function boundsOf(kind, { x, y, high }, size) {
  const { w, h, level } = PIECES[kind], tall = level ? Math.min(h, level + 2) : highOf({ kind, high });
  return { x0: x - (w / 2 - AIR) * size, x1: x + (w / 2 - AIR) * size, y0: y - (tall - AIR) * size, y1: y - AIR * size };
}

/** Whether a piece has room there: on the screen, on the visible part of its window and not on top of another piece. */
function isFree(prop, place, others, world, size) {
  const { kind } = prop, mine = boundsOf(kind, place, size), wide = (PIECES[kind].w / 2) * size;
  if (place.x < wide - 1 || place.x > world.w - wide + 1 || covered(world, place.tie?.to, eyeOf(kind, place, size))) return false;
  return !others.some((other) => {
    if (!PIECES[other.kind] || other.hidden || (prop.id && leadsTo(other.tie, prop.id, others))) return false; // what hangs on it comes along
    const its = boundsOf(other.kind, other, size);
    return mine.x0 < its.x1 && mine.x1 > its.x0 && mine.y0 < its.y1 && mine.y1 > its.y0;
  });
}

const placesFor = (prop, ties, others, world, size) => ties.map((tie) => ({ ...placeOf(prop.kind, tie, others, world, size), tie }))
  .filter((place) => isFree(prop, place, others, world, size));

/** The nearest place to the left or right of this one where a piece does not cover another. */
export function roomFor(prop, at, others, world, size) {
  const step = (PIECES[prop.kind].w + 24) * size;
  const places = Array.from({ length: 24 }, (_, n) => ({ ...at, x: at.x + Math.ceil(n / 2) * (n % 2 ? step : -step) }));
  return places.find((place) => isFree(prop, place, others, world, size)) ?? at;
}

/** The joint a piece clicks into when it is let go at a place, {x, y, tie}: at the nearest one, else flat on the window there, else none. */
export function jointFor(prop, at, others, world, size, reach = CLICK_NEAR) {
  const { windows, pieces } = tiesFor(prop, at.y, others, world, size);
  const middle = middleOf(prop.kind, at, size), rope = isRope(prop.kind);
  const beside = (place) => Math.hypot(place.x - at.x, Math.max(0, place.y - highOf({ ...prop, high: place.high }) * size - middle.y, middle.y - place.y)); // anywhere along the side of the window
  const far = (place) => (place.tie.how !== 'side' ? Math.hypot(place.x - at.x, place.y - at.y) : (rope ? beside(place) : Math.hypot(place.x - at.x, place.y - at.y)) - 2 * size); // a window holds better than another piece
  const places = placesFor(prop, [...windows, ...pieces], others, world, size).sort((a, b) => far(a) - far(b));
  if (places.length && far(places[0]) <= reach * size) return places[0];
  const box = world.windows.find((window) => contains(window, middle.x, middle.y)), side = rope && box && places.find(({ tie }) => tie.how === 'side' && tie.to === box.id);
  if (rope) return side || null; // both its sides are taken
  return box ? { x: at.x, y: at.y, tie: { to: box.id, how: 'face', side: 0, across: at.x - box.x, down: at.y - box.y } } : null;
}

const EASY = 90; // dots above the floor where a piece is hung that nobody has placed
/** Where a piece goes that was only clicked: on with the row, else beside the nearest window; null when there is no such place. */
export function jointNear(kind, x, others, world, size) {
  const { h, level } = PIECES[kind], rope = isRope(kind), y = world.floor - (rope ? 8 : EASY) * size;
  const { windows, pieces } = tiesFor({ kind }, y, others, world, size);
  const leads = (place) => place.y - (rope ? highOf({ kind, high: place.high }) : level || h) * size > world.top + 62 * size, fits = (place) => leads(place) && place.y < world.floor - 2 * size;
  const beside = placesFor({ kind }, windows, others, world, size).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)), further = placesFor({ kind }, pieces.toReversed(), others, world, size).filter(fits);
  return (rope ? [...beside.filter(leads), ...further, ...beside] : [...further, ...beside.filter(fits)])[0] ?? null; // rather to a window she can get onto
}

/** The window a piece hangs on in the end, perhaps over other pieces. */
function windowOf(tie, others, n = 0) {
  if (!tie || n > others.length) return null;
  return onWindow(tie) ? tie.to : windowOf(others.find(({ id }) => id === tie.to)?.tie, others, n + 1);
}

const SAME = 3; // dots a window may be off and still be the one a piece hung on
const GROWN = { x: 20, y: 8 }; // the same after a restart, when a piece may have another size than before
/** Whether another scratcher already hangs at this side of a window. */
const isTaken = (box, side, others) => others.some(({ kind, tie }) => isRope(kind) && tie?.how === 'side' && tie.to === box.id && tie.side === side);

/** How a piece hangs whose window has another name now: on the window at the same place, or on one that took its place. */
function tieFound(prop, others, world, size) {
  const { tie } = prop, rope = isRope(prop.kind) && tie.how === 'side', restarted = tie.to === null && tie.how === 'side', slack = restarted ? GROWN : { x: SAME, y: SAME };
  const top = ({ y, high }) => y - highOf({ kind: prop.kind, high }) * size;
  const fits = world.windows.filter((box) => !rope || !isTaken(box, tie.side, others)).map((box) => {
    const place = besideWindow(prop.kind, tie, box, world, size), dx = Math.abs(place.x - prop.x), dy = Math.max(Math.abs(place.y - prop.y), Math.abs(top(place) - top(prop)));
    const overlaps = rope && restarted && prop.y > box.y && top(prop) < place.y; // it may have another height by now
    return { box, far: dx + dy, same: dx <= slack.x * size && (overlaps || dy <= slack.y * size) };
  }).filter(({ same }) => same).sort((a, b) => a.far - b.far);
  if (fits.length) return { ...tie, to: fits[0].box.id };
  const { x, y } = middleOf(prop.kind, prop, size), under = rope && restarted && world.windows.find((box) => contains(box, x, y));
  return under ? { to: under.id, how: 'face', side: 0, across: prop.x - under.x, down: prop.y - under.y } : null; // moved while she was away
}

/** Scratchers do not hang in the middle of a window; they belong to the nearer side that is free. */
function atSide(prop, tie, others, world) {
  const box = isRope(prop.kind) && tie?.how === 'face' && world.windows.find(({ id }) => id === tie.to);
  if (!box) return tie;
  const nearer = tie.across < box.w / 2 ? -1 : 1, side = [nearer, -nearer].find((one) => !isTaken(box, one, others));
  return side ? { to: box.id, how: 'side', side, down: 0, flush: false } : null;
}

const LOOSE = 20; // dots of a single piece in the air that stay on the screen
/** How far a piece in the air has to move sideways to be on the screen, with everything that hangs on it. */
function inward(prop, others, world, size) {
  const row = others.filter((other) => leadsTo(other.tie, prop.id, others)), alone = !prop.tie && !row.length;
  const half = ({ kind }) => (alone ? LOOSE : PIECES[kind].w / 2) * size;
  const [x0, x1] = [Math.min(...[prop, ...row].map((one) => one.x - half(one))), Math.max(...[prop, ...row].map((one) => one.x + half(one)))];
  if (x1 - x0 > world.w) return clamp(prop.x, half(prop), world.w - half(prop)) - prop.x; // a row wider than the screen
  return Math.max(0, -x0) - Math.max(0, x1 - world.w);
}

/** Fixed pieces: they follow what they hang on. Without it they stay where they are, and wait for their window to come back; they cannot be seen while it is put aside. */
export function hangOn(prop, others, world, size) {
  const lost = onWindow(prop.tie) && !world.windows.some(({ id }) => id === prop.tie.to), base = windowOf(prop.tie, others);
  const tie = atSide(prop, (lost && !world.aside.includes(prop.tie.to) && tieFound(prop, others, world, size)) || prop.tie, others, world), place = tie && placeOf(prop.kind, tie, others, world, size), still = { on: 'air', vx: 0, vy: 0 };
  if (place) return { ...place, ...still, tie, hidden: world.stowed.includes(base) || covered(world, windowOf(tie, others), eyeOf(prop.kind, { ...place, tie }, size)) };
  const y = clamp(prop.y, world.top + LOOSE * size, world.floor), high = prop.high && Math.min(prop.high, Math.max(SHORTEST, Math.floor((y - world.top) / size))); // she may have got bigger in the meantime
  return { ...still, x: prop.x + inward(prop, others, world, size), y, high, hidden: world.stowed.includes(base), tie: lost ? prop.tie : null };
}
