/** Everything she can be given or asked, by group. The menu, the panel and the checks all read it from here. */
export const CATALOG = Object.freeze({
  feed: ['fish', 'chicken', 'shrimp', 'kibble', 'churu', 'water'],
  play: ['yarn', 'mouse', 'laser', 'feather', 'butterfly', 'box', 'catnip'],
  place: ['towel', 'cushion', 'post', 'tree', 'tower', 'house', 'steps', 'shelf', 'bridge', 'tunnel', 'hoop'],
  decor: ['plant', 'fishbowl', 'books', 'parcel'],
  ask: ['come', 'sit', 'sleep', 'belly', 'zoomies', 'speak', 'gift', 'course'],
});
export const offers = (group, name) => Object.hasOwn(CATALOG, group) && CATALOG[group].includes(name);

/** Parts of a thing she can stand on: where their middle is, how wide and how high, in dots. */
export const TOPS = Object.freeze({
  parcel: [{ at: 0, w: 36, h: 25 }],
  books: [{ at: 0, w: 36, h: 13 }],
  cushion: [{ at: 0, w: 42, h: 6 }],
  tree: [{ at: -13, w: 28, h: 30 }, { at: 6, w: 34, h: 58 }],
  post: [{ at: 0, w: 24, h: 46 }],
  tower: [{ at: -16, w: 30, h: 30 }, { at: 15, w: 30, h: 58 }, { at: -13, w: 30, h: 86 }, { at: 6, w: 38, h: 114 }],
  house: [{ at: 0, w: 48, h: 40 }, { at: 9, w: 32, h: 72 }],
  steps: [{ at: -21, w: 20, h: 13 }, { at: 0, w: 20, h: 26 }, { at: 21, w: 20, h: 39 }],
  shelf: [{ at: 0, w: 54, h: 12 }],
  bridge: [{ at: 0, w: 122, h: 8 }],
  tunnel: [],
  hoop: [],
  plant: [],
  fishbowl: [],
});
/** Things that stay until somebody takes them away, also after a restart. */
export const lasts = (kind) => kind === 'towel' || Object.hasOwn(TOPS, kind);
/** Things that are fixed to the wall: they stay in the air where they are put. */
export const isFixed = (kind) => kind === 'shelf' || kind === 'bridge';
export const IN_AIR = 'air';
/** What she runs over, through and up when she is asked to run the course. */
export const COURSE = Object.freeze(['steps', 'shelf', 'bridge', 'tunnel', 'hoop', 'tree', 'tower', 'house', 'post', 'parcel', 'books']);
export const MOST = 6; // of one kind
export const ALL = 24;
