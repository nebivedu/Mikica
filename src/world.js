export const FLOOR = 'floor';
const HEAD_ROOM = 62; // dots she needs above a window to sit there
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
    w, h, windows,
    top: number(raw.top, 0),
    floor: Math.min(h, Math.max(150, number(raw.floor, h))),
    cursor: { x: number(raw.cursor?.x, -1000), y: number(raw.cursor?.y, -1000) },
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

/** Places where she can stand: the floor and the visible top edges of windows, given front to back. */
export function surfacesOf(world, size) {
  const floor = { id: FLOOR, x0: 0, x1: world.w, y: world.floor, left: 0 };
  const tops = world.windows.flatMap((box, n) => {
    if (box.y < world.top + HEAD_ROOM * size || box.y > world.floor - STEP_UP * size) return [];
    const covered = world.windows.slice(0, n)
      .filter((front) => front.y < box.y + 4 && front.y + front.h > box.y - 20 * size)
      .map((front) => [front.x, front.x + front.w]);
    return without([[Math.max(0, box.x), Math.min(world.w, box.x + box.w)]], covered)
      .filter(([x0, x1]) => x1 - x0 >= ROOM * size)
      .map(([x0, x1]) => ({ id: box.id, x0, x1, y: box.y, left: box.x }));
  });
  return [floor, ...tops];
}

export const surfaceUnder = (surfaces, id, x) => surfaces.find((s) => s.id === id && x >= s.x0 - 1 && x <= s.x1 + 1);
