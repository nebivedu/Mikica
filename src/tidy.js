import { ALL, CATALOG, lasts, roomForKind } from './catalog.js';
import { play, propOf, setProp } from './state.js';

const REMEMBERED = 20; // seconds in which something put away can be brought back
const isEaten = ({ left }) => left <= 0;

/** How many of a kind are out. */
export const countOf = ({ props }, kind) => props.filter((prop) => prop.kind === kind && !isEaten(prop)).length;

/** Puts some things away. They are kept for a while, in case it was a mistake; what hung on the cursor is not. */
function putAway(state, gone, what) {
  if (!gone.length) return state;
  const kept = gone.filter((prop) => !prop.held && !isEaten(prop) && state.grip?.what !== prop.id);
  const hung = state.props.filter((prop) => !gone.includes(prop) && kept.some(({ id }) => id === prop.tie?.to)).map(({ id, tie, x, y }) => ({ id, tie, x, y }));
  const grip = gone.some(({ id }) => id === state.grip?.what) ? null : state.grip;
  return play({ ...state, grip, props: state.props.filter((prop) => !gone.includes(prop)), bin: kept.length ? { props: kept, hung, what, until: state.clock + REMEMBERED } : state.bin }, 'plop', 0.3);
}

/** Takes away one of a kind: the newest, but rather one on which nothing hangs. */
export function takeAway(state, kind) {
  const same = state.props.filter((prop) => prop.kind === kind && !isEaten(prop));
  const one = same.findLast((prop) => !state.props.some((other) => other.tie?.to === prop.id)) ?? same.at(-1);
  return one ? putAway(state, [one], kind) : state;
}

/** Everything of one page of the panel, or simply everything. */
export function clearAway(state, group) {
  if (group === 'all') return { ...putAway(state, state.props, 'all'), card: null };
  return Object.hasOwn(CATALOG, group) ? putAway(state, state.props.filter(({ kind }) => CATALOG[group].includes(kind)), 'page') : state;
}

/** What was put away last and can still be brought back. */
export const binOf = ({ bin, clock }) => (bin && clock < bin.until ? bin : null);

/** Of these, as many as there is still room for next to what has come since. */
const whatFits = (props, more) => more.reduce((all, prop) => (all.filter(({ kind }) => kind === prop.kind).length >= roomForKind(prop.kind)
  || (lasts(prop.kind) && all.filter(({ kind }) => lasts(kind)).length >= ALL) ? all : [...all, prop]), props);

/** Everything is where it was, and what hung on it hangs on it again, unless it was moved. */
export function bringBackLast(state) {
  const bin = binOf(state);
  if (!bin) return { ...state, bin: null };
  const back = { ...state, props: whatFits(state.props, bin.props), bin: null };
  const tied = bin.hung.reduce((next, { id, tie, x, y }) => {
    const prop = propOf(next, id);
    return prop && !prop.tie && propOf(next, tie.to) && Math.hypot(prop.x - x, prop.y - y) < 1 ? setProp(next, id, { tie }) : next;
  }, back);
  return play(tied, 'chirp', 0.4);
}
