/**
 * Windows that are put aside: on their way into the Dock, or small at the side of the screen in Stage Manager.
 * macOS still tells where they are, but she cannot use them, and what hangs on them must not go along.
 */
const PUT_ASIDE = { w: 260, h: 200, share: 0.5 }; // points a window at the side has at most, and share of its size before
const STAYS = 1;    // seconds after which a small window is there to stay
const RESTS = 0.35; // seconds after which a size is no longer one on the way to another
const LONGEST = 1.5; // seconds a window may be on its way at all

const isShrunk = (box, { w, h }) => box.w < PUT_ASIDE.w && box.h < PUT_ASIDE.h && box.w <= w * PUT_ASIDE.share && box.h <= h * PUT_ASIDE.share;
const isSame = (a, b) => a.w === b.w && a.h === b.h;
const near = (a, b) => Math.abs(a - b) < 1.5;
/** Whether an edge or a corner was pulled from one box to the other: what is opposite stays where it is. */
const isPulled = (a, b) => (near(a.x, b.x) || near(a.x + a.w, b.x + b.w)) && (near(a.y, b.y) || near(a.y + a.h, b.y + b.h));

/** What is known about one window: its size now and since when, and where it was when it last had its usual size, until when. */
function sized(known, box, pressed, clock) {
  const settled = { box, since: clock, left: clock, usual: box };
  if (!known || isSame(box, known.usual)) return settled;
  const same = known.box && isSame(known.box, box), now = { ...known, box, since: same ? known.since : clock };
  const byHand = pressed && known.box && !same && isPulled(known.box, box);
  return byHand || (!isShrunk(box, now.usual) && (clock - now.since > RESTS || clock - now.left > LONGEST)) ? settled : now;
}

/** A window that is gone may come back out of the Dock, and is on its way again then. */
const gone = (known, clock) => ({ ...known, box: null, left: clock });

/** Remembers the sizes of all windows. Those on their way to another size are left where they were, and those that are put aside are taken out of the world. */
export function withoutAside(state, world) {
  const { clock, sizes, props } = state, now = {};
  for (const [id, known] of Object.entries(sizes)) if (props.some(({ tie }) => tie?.to === id)) now[id] = gone(known, clock); // forgotten when nothing hangs on it
  for (const box of world.windows) now[box.id] = sized(sizes[box.id], box, world.pressed, clock);
  const aside = world.windows.filter((box) => isShrunk(box, now[box.id].usual)).map(({ id }) => id);
  const windows = world.windows.filter(({ id }) => !aside.includes(id)).map(({ id }) => now[id].usual);
  return [{ ...state, sizes: now }, { ...world, windows, aside, stowed: aside.filter((id) => clock - now[id].since > STAYS) }];
}
