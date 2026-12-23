import { PIECES } from './catalog.js';
import { onWindow, SHORTEST } from './joints.js';

/** How ties are saved. Pieces are named by their place in the list; a window has another name after a restart and is found by where it is. */
const isSide = (side) => side === -1 || side === 1;

export function packTie(tie, ids) {
  const { how, side, down, across, flush } = tie;
  if (!onWindow(tie)) return { how, side, to: ids.indexOf(tie.to) };
  return how === 'face' ? { how, across: Math.round(across), down: Math.round(down) } : { how, side, down: Math.round(down), flush };
}

/** A tie as it was saved, or null when it is missing or damaged. */
export function readTie(raw, kind) {
  if (!raw || !PIECES[kind]) return null;
  const { how, side, to, down, across, flush } = raw;
  if (how === 'face') return Number.isFinite(down) && Number.isFinite(across) ? { to: null, how, side: 0, across, down } : null;
  if (how === 'side') return isSide(side) && Number.isFinite(down) ? { to: null, how, side, down, flush: flush === true } : null;
  return ['end', 'under', 'over'].includes(how) && isSide(side) && Number.isInteger(to) ? { to, how, side } : null;
}

/** The saved height of a scratcher in dots; undefined for other pieces and older saves. */
export const readHigh = (high, kind) => (PIECES[kind]?.level === 0 && Number.isFinite(high) ? Math.max(SHORTEST, Math.round(high)) : undefined);

/** Whether a piece of one kind can hang on one of another kind like this. */
export function canHang(kind, how, other) {
  if (!PIECES[other]) return false;
  const [mine, its] = [kind, other].map((one) => PIECES[one].level === 0); // whether it is a scratcher
  return how === 'under' ? mine : !mine && its === (how === 'over');
}
