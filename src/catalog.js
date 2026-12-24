/** Everything she can be given or asked, by group. The menu, the panel and the checks all read it from here. */
export const CATALOG = Object.freeze({
  feed: ['fish', 'chicken', 'shrimp', 'kibble', 'churu', 'water'],
  play: ['yarn', 'mouse', 'laser', 'feather', 'butterfly', 'box', 'catnip'],
  place: ['towel', 'cushion', 'post', 'tree', 'tower', 'house', 'steps', 'tunnel', 'hoop'],
  climb: ['scratcher', 'shelf', 'bridge', 'hammock'],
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
  house: [{ at: 0, w: 58, h: 50 }, { at: 13, w: 32, h: 82 }],
  steps: [{ at: -21, w: 20, h: 13 }, { at: 0, w: 20, h: 26 }, { at: 21, w: 20, h: 39 }],
  shelf: [{ at: 0, w: 54, h: 12 }],
  bridge: [{ at: 0, w: 122, h: 8 }],
  hammock: [{ at: 0, w: 76, h: 9 }],
  scratcher: [],
  tunnel: [],
  hoop: [],
  plant: [],
  fishbowl: [],
});
/** Things that stay until somebody takes them away, also after a restart. */
export const lasts = (kind) => kind === 'towel' || kind === 'box' || Object.hasOwn(TOPS, kind);
/** Pieces that hang on windows and on each other: how wide and high they are, and how high the edge is that lines up; 0 for what she climbs. */
export const PIECES = Object.freeze({
  scratcher: { w: 12, h: 84, level: 0 },
  shelf: { w: 56, h: 12, level: 12 },
  bridge: { w: 126, h: 32, level: 8 },
  hammock: { w: 96, h: 30, level: 26 },
});
/** Things that are fixed: they stay in the air where they are put. */
export const isFixed = (kind) => Object.hasOwn(PIECES, kind);
/** How high a piece is, in dots: a scratcher on the side of a window is as high as the window. */
export const highOf = ({ kind, high }) => high ?? PIECES[kind].h;
export const IN_AIR = 'air';
/** What she runs over, through and up when she is asked to run the course. */
export const COURSE = Object.freeze(['steps', 'scratcher', 'shelf', 'bridge', 'hammock', 'tunnel', 'hoop', 'tree', 'tower', 'house', 'post', 'parcel', 'books']);
export const MOST = 6; // of one kind
export const MOST_PIECES = 12; // of one kind that can be connected
export const PORTIONS = 3; // of one food that may stand around
export const ALL = 32; // that last
/** How many of a kind there may be at once. */
export const roomForKind = (kind) => (isFixed(kind) ? MOST_PIECES : Object.hasOwn(TOPS, kind) ? MOST : CATALOG.feed.includes(kind) ? PORTIONS : 1);
