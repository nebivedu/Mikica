export const FLOOR = 'floor';
export const HEAD_ROOM = 62; // dots she needs above a window to sit there
export const LOW_ROOM = 36;  // dots she needs to lie or creep there
const DEEP = 20;      // dots of a window that have to be left below her
const ROOM = 60;      // shortest edge worth jumping on, in dots
const STEP_UP = 30;   // windows lower than this above the floor are not worth a jump

/** What a host tells about the desktop, checked and with safe values for whatever is missing. */
export function readWorld(raw = {}) {
  const number = (value, fallback) => (Number.isFinite(value) ? value : fallback);
  const [w, h] = [Math.max(200, number(raw.w, 1440)), Math.max(200, number(raw.h, 900))];
  const windows = (Array.isArray(raw.windows) ? raw.windows : [])
    .filter((box) => box && [box.x, box.y, box.w, box.h].every(Number.isFinite) && box.w > 0 && box.h > 0)
    .map(({ id, x, y, w: wide, h: high }) => ({ id: String(id), x, y, w: wide, h: high }));
  return {
    w, h, windows, aside: [], stowed: [], // windows that are put aside, and those of them that stay there, see aside.js
    top: number(raw.top, 0),
    floor: Math.min(h, Math.max(150, number(raw.floor, h))),
    cursor: { x: number(raw.cursor?.x, -1000), y: number(raw.cursor?.y, -1000) },
    pressed: raw.pressed === true,
    tug: Math.max(0, number(raw.tug, 0)), // how far the hand moved the mouse while Mikica had the cursor
    away: Math.max(0, number(raw.away, 0)),
    hour: Math.min(24, Math.max(0, number(raw.hour, 12))),
  };
}

/** Parts of [x0, x1] that are left after removing the given spans. */
function without(spans, cuts) {
  return cuts.reduce((left, [a, b]) => left.flatMap(([x0, x1]) => {
    if (b <= x0 || a >= x1) return [[x0, x1]];
    return [[x0, a], [b, x1]].filter(([p, q]) => q > p);
  }), spans);
}

/** Where she stands on a window: on its top edge or, when that is too close to the menu bar, a little lower on its title bar. */
const edgeOf = (box, world, size) => Math.max(box.y, world.top + LOW_ROOM * size);
/** low: only room to lie and creep. sunk: not the edge itself, so nothing else can stand there. */
export const roomAbove = (y, world, size) => (y < world.top + HEAD_ROOM * size ? { low: true } : {});

/** Places where she can stand: the floor and the visible top edges of windows, given front to back. */
export function surfacesOf(world, size) {
  const floor = { id: FLOOR, x0: 0, x1: world.w, y: world.floor, left: 0, right: world.w };
  const tops = world.windows.flatMap((box, n) => {
    const y = edgeOf(box, world, size), sunk = y > box.y + 0.5;
    if (box.y < world.top - 2 || y > world.floor - STEP_UP * size || (sunk && box.y + box.h < y + DEEP * size)) return [];
    const room = roomAbove(y, world, size), kind = room.low ? { ...room, sunk } : room;
    const covered = world.windows.slice(0, n)
      .filter((front) => front.y < y + 4 && front.y + front.h > y - 20 * size)
      .map((front) => [front.x, front.x + front.w]);
    return without([[Math.max(0, box.x), Math.min(world.w, box.x + box.w)]], covered)
      .filter(([x0, x1]) => x1 - x0 >= ROOM * size)
      .map(([x0, x1]) => ({ id: box.id, x0, x1, y, left: box.x, right: box.x + box.w, ...kind }));
  });
  return [floor, ...tops];
}

/** Whole top edges of windows, also where another window covers them: what stands there goes along with its window. */
export const ledgesOf = (world, size) => world.windows
  .filter((box) => box.y >= world.top + 8 * size && box.y <= world.floor - STEP_UP * size)
  .map((box) => ({ id: box.id, x0: box.x, x1: box.x + box.w, y: box.y, left: box.x, right: box.x + box.w }));

/** Where something that stands at x is after what it stands on went from one place to another. It goes along with a window that is moved.
    When the window is resized it stays where it is, and an edge that comes closer than keep pushes it along. */
export function alongWith(x, was, now, keep) {
  const left = now.left - was.left, right = now.right - (was.right ?? now.right - left), wide = now.right - now.left;
  if (Math.abs(left - right) < 0.5) return x + left;
  const both = Math.abs(left) >= 0.5 && Math.abs(right) >= 0.5, edge = Math.min(keep, wide / 2);
  const wanted = both ? now.left + ((x - was.left) / (was.right - was.left)) * wide : x; // it fills the screen, or half of it
  return Math.min(now.right - edge, Math.max(now.left + edge, wanted));
}

export const surfaceUnder = (surfaces, id, x) => surfaces.find((s) => s.id === id && x >= s.x0 - 1 && x <= s.x1 + 1);

const SCREEN = 'screen';
/** The box whose side she climbs; the sides of the screen count too, a good way up. */
export function wallBox(world, id, size) {
  const window = id !== SCREEN && world.windows.find((box) => box.id === id);
  if (id !== SCREEN) return window && { ...window, goal: edgeOf(window, world, size) };
  return { id, x: world.w, y: world.floor - 170 * size, w: 0, h: 170 * size };
}

/** Sides of windows with room for her beside them and a free corner above: [{id, side}], side -1 is the left one. */
export function wallsOf(world, surfaces, size) {
  const room = 34 * size;
  const sides = world.windows.flatMap((box) => [-1, 1].filter((side) => {
    const edge = side < 0 ? box.x : box.x + box.w;
    if (side < 0 ? edge < room : edge > world.w - room) return false;
    return surfaces.some((s) => s.id === box.id && Math.abs((side < 0 ? s.x0 : s.x1) - edge) < 2);
  }).map((side) => ({ id: box.id, side })));
  return sides.length ? sides : [{ id: SCREEN, side: -1 }];
}
