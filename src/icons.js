/** The small pictures of the panel: one for every page, and the hearts that show how she is. */

/** Points for one of their dots, the same as hers when she has her middle size. */
export const ICON_DOT = 1.5;

/** r, g, b for every letter. Of most colours there is a light one, a middle one and a dark one; k is the line around everything. */
export const ICON_COLORS = {
  k: [34, 29, 31], q: [255, 158, 152], r: [221, 78, 84], R: [164, 46, 60], a: [164, 206, 226],
  b: [104, 158, 196], B: [68, 112, 152], l: [158, 198, 116], e: [100, 156, 88], E: [62, 108, 66],
  T: [240, 170, 122], o: [214, 126, 84], O: [166, 86, 58], c: [255, 240, 212], s: [240, 212, 164],
  S: [206, 166, 116], h: [226, 224, 221], g: [174, 171, 170], G: [122, 117, 118], F: [98, 94, 98],
  f: [56, 50, 53], t: [134, 80, 76], Y: [228, 212, 84], w: [255, 253, 249], m: [226, 220, 214],
  y: [250, 210, 84], n: [124, 113, 110], N: [255, 250, 246],
};

/** One letter is one dot, and a point is see-through. All icons are equally large, so the empty dots around them say where they are. */
export const ICON_ROWS = {
  'icon:feed': `
    ................
    ................
    ................
    ......kkkk......
    ....kkBBBk......
    ..kkaaabbbkk..kk
    .kaaaabBbbbbkkak
    kaawkabbBbbbbbbk
    kabkkbbbBbbbbbk.
    kbbbbbbbBbbbbBk.
    kbbbbbbBbbbbBBBk
    .kBbbbbbbbBBkkBk
    ..kkBBBBBBkk..kk
    ....kkkkkk......
    ................
    ................`,
  'icon:play': `
    ................
    .....kkkkk......
    ...kkqqqrRkk....
    ..kqqqqqrRrrk...
    ..kqqqqqRrrrk...
    .kRRRRqRrrrrRk..
    .kqqqqRRrrrRrk..
    .kqqrrrrRrrRrk..
    .kRRRrrrrRrRrk..
    .krrrRRrrrRrrk..
    ..krrrrRrrRrk...
    ..kRRrrrRrrrk..R
    ...kkRrrRrkk...R
    .....kkkkkR...R.
    ...........RRR..
    ................`,
  'icon:place': `
    ................
    .......kk.......
    ......kqrk......
    .....kqqrrk.....
    ....kqqrrrRk....
    ...kqqrrrrrRk...
    ..kqqrrrrrrrRk..
    .kqqrrrrrrrrRRk.
    kkkkkkkkkkkkkkkk
    .kSSSOOOOOOSSSk.
    .kcsofoooofosSk.
    .kcsoffffffosSk.
    .kcsofYffYfosSk.
    .kcsffffffffsSk.
    .kkkkkkkkkkkkkk.
    ................`,
  'icon:climb': `
    ......k......k..
    .....kfk....kfk.
    .....ktfkkkkftk.
    .....kfYfFFfYfk.
    .....kYkYffYkYk.
    .....kYkYffYkYk.
    .....kfYffffYfk.
    kkkkkkkkffkffkkk
    kmmmmmmkFfkFfkmk
    kmrmymemkkmkkmmk
    kmmmmmmmmmmmmmmk
    kwwwwwwwwwwwwwwk
    kwggggggggwwwwwk
    kwwwwwwwwwwwwwmk
    kkkkkkkkkkkkkkkk
    ................`,
  'icon:decor': `
    .......kk.......
    ......kllk......
    ..kkk.klek.kkk..
    .kllekklekkeeek.
    klleeeklekeeeeEk
    kekkeeeleEeekkEk
    .k..keelEeEk..k.
    .....kEeeEk.....
    ...kkkEEEEkkk...
    ...kTTooooOOk...
    ...kkOOOOOOkk...
    ....kTToooOk....
    ....kTooooOk....
    .....kTooOk.....
    .....kkkkkk.....
    ................`,
  'icon:ask': `
    ..kk........kk..
    ..kwk......kwk..
    .kwqwkkkkkkwqwk.
    .kwwwwwwwwwwwwk.
    kwwwwqrwwrrwwwwk
    kwwwqrrrrrrrwwwk
    kwwwrrrrrrrRwwwk
    kwwwrrrrrrrRwwwk
    kwwwwrrrrrRwwwmk
    kwwwwwrrrRwwwwmk
    kwwwwwwrRwwwwwmk
    .kwwwwwwwwwwmmk.
    ..kkkwwmkkkkkk..
    ....kwmk........
    ....kmk.........
    ....kk..........`,
  'icon:settings': `
    ......kkkk......
    ......khhk......
    ...kk.kggk.kk...
    ..khhkggggkggk..
    ..khhhgggggggk..
    ...khggkkgggk...
    kkkgggk..kgggkkk
    khgggk....kgggGk
    khgggk....kgggGk
    kkkgggk..kgggkkk
    ...kgggkkggGk...
    ..kgggggggGGGk..
    ..kggkggggkGGk..
    ...kk.kggk.kk...
    ......kGGk......
    ......kkkk......`,
  heartFull: `
    .kkk.kkk..
    kqqrkrrrk.
    kqrrrrrrk.
    krrrrrrRk.
    .krrrrRk..
    ..krrRk...
    ...kRk....
    ....k.....`,
  heartHalf: `
    .kkk.nnn..
    kqqrkNNNn.
    kqrrrNNNn.
    krrrrNNNn.
    .krrrNNn..
    ..krrNn...
    ...kRn....
    ....k.....`,
  heartEmpty: `
    .nnn.nnn..
    nNNNnNNNn.
    nNNNNNNNn.
    nNNNNNNNn.
    .nNNNNNn..
    ..nNNNn...
    ...nNn....
    ....n.....`,
};
