/**
 * Windows that are put aside: on their way into the Dock, or small at the side of the screen in Stage Manager.
 * macOS still tells where they are, but she cannot use them, and what hangs on them must not go along.
 */
const PUT_ASIDE = { w: 260, h: 200, share: 0.5 }; // points a window at the side has at most, and share of its size before
const STEADY = 1; // seconds after which a size is no longer one on the way to another, and a small window is there to stay

const isShrunk = (box, usual) => box.w < PUT_ASIDE.w && box.h < PUT_ASIDE.h && box.w <= usual.w * PUT_ASIDE.share && box.h <= usual.h * PUT_ASIDE.share;

/** What is known about one window: its size now and since when, and its usual size. */
function sized(known, box, pressed, clock) {
  if (!known) return { w: box.w, h: box.h, since: clock, usual: { w: box.w, h: box.h } };
  const same = known.w === box.w && known.h === box.h, now = same ? known : { ...known, w: box.w, h: box.h, since: clock };
  if (now.w === now.usual.w && now.h === now.usual.h) return now;
  const byHand = pressed && !same && known.w > 0; // somebody pulls at its edge
  return byHand || (clock - now.since > STEADY && !isShrunk(box, now.usual)) ? { ...now, usual: { w: box.w, h: box.h } } : now;
}

/** A window that is gone may come back out of the Dock, and is on its way again then. */
const gone = (known) => (known.w ? { ...known, w: 0, h: 0 } : known);

/** Remembers the sizes of all windows, and takes those out of the world that are put aside. */
export function withoutAside(state, world) {
  const { clock, sizes, props } = state, now = {};
  for (const [id, known] of Object.entries(sizes)) if (props.some(({ tie }) => tie?.to === id)) now[id] = gone(known); // forgotten when nothing hangs on it
  for (const box of world.windows) now[box.id] = sized(sizes[box.id], box, world.pressed, clock);
  const isAside = (box) => isShrunk(box, now[box.id].usual), small = world.windows.filter(isAside);
  if (!small.length) return [{ ...state, sizes: now }, world];
  const stays = small.filter(({ id }) => clock - now[id].since > STEADY).map(({ id }) => id);
  return [{ ...state, sizes: now }, { ...world, windows: world.windows.filter((box) => !small.includes(box)), aside: small.map(({ id }) => id), stowed: stays }];
}
