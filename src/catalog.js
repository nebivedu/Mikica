/** Everything she can be given or asked, by group. The menu, the panel and the checks all read it from here. */
export const CATALOG = Object.freeze({
  feed: ['fish', 'chicken', 'shrimp', 'kibble', 'churu', 'water'],
  play: ['yarn', 'mouse', 'laser', 'feather', 'butterfly', 'box', 'catnip'],
  place: ['towel', 'cushion', 'tree'],
  decor: ['plant', 'fishbowl', 'books', 'parcel'],
  ask: ['come', 'sit', 'sleep', 'belly', 'zoomies', 'speak', 'gift'],
});
export const offers = (group, name) => Object.hasOwn(CATALOG, group) && CATALOG[group].includes(name);

/** Parts of a thing she can stand on: where their middle is, how wide and how high, in dots. */
export const TOPS = Object.freeze({
  parcel: [{ at: 0, w: 36, h: 25 }],
  books: [{ at: 0, w: 36, h: 13 }],
  cushion: [{ at: 0, w: 42, h: 6 }],
  tree: [{ at: -13, w: 28, h: 30 }, { at: 6, w: 34, h: 58 }],
  plant: [],
  fishbowl: [],
});
/** Things that stay until somebody takes them away, also after a restart. */
export const lasts = (kind) => kind === 'towel' || Object.hasOwn(TOPS, kind);
export const MOST = 4; // of one kind
export const ALL = 14;
