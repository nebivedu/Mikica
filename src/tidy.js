import { CATALOG } from './catalog.js';
import { play } from './state.js';

const REMEMBERED = 20; // seconds in which something put away can be brought back
const isEaten = ({ left }) => left <= 0;

/** How many of a kind are out. */
export const countOf = ({ props }, kind) => props.filter((prop) => prop.kind === kind && !isEaten(prop)).length;

/** Puts some things away. They are kept for a while, in case it was a mistake; what hung on the cursor is not. */
function putAway(state, gone, what) {
  if (!gone.length) return state;
  const kept = gone.filter((prop) => !prop.held && !isEaten(prop) && state.grip?.what !== prop.id);
  const grip = gone.some(({ id }) => id === state.grip?.what) ? null : state.grip;
  return play({ ...state, grip, props: state.props.filter((prop) => !gone.includes(prop)), bin: kept.length ? { props: kept, what, until: state.clock + REMEMBERED } : null }, 'plop', 0.3);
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
  return Object.hasOwn(CATALOG, group) ? putAway(state, state.props.filter(({ kind }) => CATALOG[group].includes(kind)), 'all') : state;
}

/** What was put away last and can still be brought back. */
export const binOf = ({ bin, clock }) => (bin && clock < bin.until ? bin : null);

/** Everything is where it was. */
export function bringBackLast(state) {
  const bin = binOf(state);
  return bin ? play({ ...state, props: [...state.props, ...bin.props], bin: null }, 'chirp', 0.4) : { ...state, bin: null };
}
