import { BOWL_FRAMES, books, cushion, fishbowl, parcel, tree } from './decor.js';
import { COURSE_ART } from './course.js';
import { createCanvas, drawTube, LIGHT, outline, pack, rampOf, shadeIndex } from './raster.js';

const C = {
  k: pack(30, 26, 34), w: pack(250, 248, 244), g: pack(170, 172, 184), G: pack(112, 115, 130),
  b: pack(104, 158, 206), B: pack(66, 112, 164), l: pack(172, 212, 238),
  r: pack(226, 74, 92), R: pack(170, 40, 66), p: pack(255, 138, 168), P: pack(255, 196, 212),
  o: pack(240, 148, 60), O: pack(196, 104, 36), y: pack(255, 214, 84), Y: pack(255, 240, 160),
  n: pack(158, 100, 56), N: pack(112, 68, 38), t: pack(214, 168, 112), T: pack(186, 138, 84), s: pack(236, 200, 148),
  u: pack(228, 140, 98), q: pack(198, 102, 64), Q: pack(152, 72, 46), e: pack(92, 158, 84), E: pack(56, 112, 58), c: pack(150, 220, 246), m: pack(221, 196, 208), v: pack(176, 130, 220), V: pack(126, 84, 176),
};

/** Turns rows of letters into a dot image {w, h, dots}; a point is transparent. */
function art(text) {
  const rows = text.trim().split('\n').map((row) => row.trim());
  const [h, w] = [rows.length, Math.max(...rows.map((row) => row.length))];
  const dots = new Uint32Array(w * h);
  rows.forEach((row, y) => [...row].forEach((letter, x) => { dots[y * w + x] = C[letter] ?? 0; }));
  return { w, h, dots };
}

const ball = (angle) => {
  const canvas = createCanvas(17, 17, 8.5, 8.5);
  const colors = rampOf([120, 30, 66], [214, 72, 108], [255, 150, 172], [255, 214, 222]);
  drawTube(canvas, [{ x: 0, y: 0, r: 7.2 }], 1, (nx, ny, nz) => {
    const [x, y] = [nx * Math.cos(angle) - ny * Math.sin(angle), nx * Math.sin(angle) + ny * Math.cos(angle)];
    const thread = x > 0 ? Math.sin(17 * (y + 0.35 * x * x)) : Math.sin(17 * (x * 0.8 + 0.4 * y * y));
    const light = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
    return colors[shadeIndex(0.18 + 0.55 * light + (thread > 0.35 ? -0.2 : 0.06))];
  });
  outline(canvas, { rim: 0, seam: 0, edge: pack(74, 18, 44), seamed: () => false, rimmed: () => false });
  return { w: 17, h: 17, dots: canvas.color };
};

export const YARN_FRAMES = 12;

const BOX_W = 46;
/** Cardboard box: the back is drawn behind Mikica, the front over her. */
function box(front) {
  const h = 21;
  const dots = new Uint32Array(BOX_W * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < BOX_W; x++) {
      const [edgeX, body] = [x < 5 || x >= BOX_W - 5, y >= 5];
      if (!front) {
        if (y === 5 && !edgeX) dots[y * BOX_W + x] = C.N;
        else if (y > 5 && !edgeX) dots[y * BOX_W + x] = C.n;
        continue;
      }
      if (body && !edgeX) {
        const side = x === 5 || x === BOX_W - 6 || y === h - 1 || y === 5;
        const tape = x > 20 && x < 25 && y < 12;
        dots[y * BOX_W + x] = side ? C.N : tape ? C.s : (x * 7 + y * 3) % 17 === 0 ? C.T : C.t;
      }
      const flap = Math.abs(y - 5 - (x < 23 ? 5 - x : x - (BOX_W - 6)) * 0.9);
      if (edgeX && flap < 1.6) dots[y * BOX_W + x] = flap < 0.8 ? C.T : C.N;
    }
  }
  return { w: BOX_W, h, dots };
}

const TOWEL_W = 66;
const TOWEL = { light: pack(188, 124, 154), main: pack(160, 94, 128), dark: pack(130, 70, 104), edge: pack(78, 38, 62) };
/** Her pink towel, folded once: she lies between the back and the low front, so it looks soft. */
function towel(front) {
  const h = front ? 5 : 11;
  const dots = Uint32Array.from({ length: TOWEL_W * h }, (_, at) => {
    const x = at % TOWEL_W, y = Math.floor(at / TOWEL_W), side = Math.min(x, TOWEL_W - 1 - x);
    if (side < (y === 0 ? 2 : y === 1 ? 1 : 0)) return 0; // round corners
    if (side === 0 || y === 0 || y === h - 1 || (y === 1 && side === 1)) return TOWEL.edge;
    if (y === h - 4) return TOWEL.dark; // the fold
    if (x > TOWEL_W - 13 && x < TOWEL_W - 8) return x % 2 ? TOWEL.dark : TOWEL.main; // woven band
    return (x * 5 + y * 7) % 4 === 0 ? TOWEL.light : (x * 3 + y * 5) % 7 === 0 ? TOWEL.dark : TOWEL.main;
  });
  return { w: TOWEL_W, h, dots };
}

export const ART = Object.freeze({
  fish: art(`
    .....kkkkkk........
    ...kkBBBBBBkk....kk
    ..kBbbBbbBbbBk..kbk
    .kbbbbbBbbBbbBkkbBk
    kbkwbbBbbBbbBbbbBk.
    kbbbbbbBbbBbbbkbBk.
    .kllbbBbbBbblkkkbBk
    ..kkwwwwwwwkk...kbk
    ....kkkkkkk......kk`),
  chicken: art(`
    ....kkkkk......
    ..kkooooykk....
    .kooooooooyk...
    .kOooooooooyk..
    kOoooooooooyk..
    kOOoooooooook..
    .kOOooooooOk...
    ..kkOOOOOkkkk..
    ....kkkkk.kwwk.
    ..........kwgwk
    ...........kwwk
    ............kk.`),
  shrimp: art(`
    ...kkkkkk...
    .kkpPpPppkk.
    kpPppPppPppk
    kppkkkkkpPpk
    .kk.....kppk
    .......kpPk.
    ..kk..kppk..
    .krrkkpPk...
    ..kkrrkk....
    ....kk......`),
  churu: art(`
    ....................
    kkkkkkkkkkkkkkkkkk..
    kppppPwwwwwPpppppkss
    kprprPwrrrwPprprpkss
    kppppPwwwwwPpppppkss
    kkkkkkkkkkkkkkkkkk..`),
  kibble: art(`
    ......nNn.nn......
    ...nNnnnNnNnNn....
    kkkkkkkkkkkkkkkkkk
    kPpppppppppppppppk
    .kpppppwwppwwpppk.
    .kpppppwwwwwwpppk.
    ..kppppppwwppppk..
    ..krrrrrrrrrrrrk..
    ...kkkkkkkkkkkk...`),
  kibbleEmpty: art(`
    ..................
    ..................
    kkkkkkkkkkkkkkkkkk
    kPpppppppppppppppk
    .kpppppwwppwwpppk.
    .kpppppwwwwwwpppk.
    ..kppppppwwppppk..
    ..krrrrrrrrrrrrk..
    ...kkkkkkkkkkkk...`),
  water: art(`
    ..................
    ...cccccccccccc...
    kkkkwwcccccwcckkkk
    klbbbbbbbbbbbbbbbk
    .kbbbbbbcbbbbbbbk.
    .kbbbbbcccbbbbbbk.
    ..kbbbbbcbbbbbbk..
    ..kBBBBBBBBBBBBk..
    ...kkkkkkkkkkkk...`),
  waterEmpty: art(`
    ..................
    ..................
    kkkkkkkkkkkkkkkkkk
    klbbbbbbbbbbbbbbbk
    .kbbbbbbcbbbbbbbk.
    .kbbbbbcccbbbbbbk.
    ..kbbbbbcbbbbbbk..
    ..kBBBBBBBBBBBBk..
    ...kkkkkkkkkkkk...`),
  mouse: art(`
    ..kkk.kkk........
    .kpPkkpPkkkk.....
    ..kkggggggggkk...
    .kgkggggggggggk..
    pggggggggggggGkpp
    .kggggggggGGGk..p
    ..kkkkkkkkkkk..pp`),
  feather: art(`
    ......g......
    .....kyk.....
    ....kvkrk....
    ...kvVkrRk...
    ..kvvVkrrRk..
    ..kvVvkrRrk..
    .kcvVvkrRrok.
    .kcCvVkRrook.
    .kccvkkrkook.
    ..kcck..kok..
    ...kk....k...`),
  butterflyA: art(`
    .kk.......kk.
    koyk.k.k.kyok
    koyyk.k.kyyok
    kOoyykkkyyoOk
    .kOoyyNyyoOk.
    ..kkooNookk..
    .kOoykkkyoOk.
    .kooOk.kOook.
    ..kkk...kkk..`),
  butterflyB: art(`
    ...kk...kk...
    ...kok.kok...
    ...kyokoyk...
    ...kOykyOk...
    ....koNok....
    ....kkNkk....
    ....kokok....
    ....kOkOk....
    .....k.k.....`),
  cup: art(`
    kkkkkkkkk...
    kwcccccck...
    kkkkkkkkkkk.
    krrrrrrrk.k.
    krwrwrrrk.k.
    krwwwrrrk.k.
    krrwrrrrkkk.
    krrrrrrrk...
    kRRRRRRRk...
    .kkkkkkk....`),
  shards: art(`
    ....................
    ....................
    ...k..........k.....
    ..krk....kk..kwk..k.
    .krrk.k.krrk.kkk.krk
    krRkkkwkkRrkk...krRk`),
  note: art(`
    .kkkkkkkkkkk.
    kwwwwwwwwwwwk
    kwPwwwwwwwPwk
    kwwPwwwwwPwwk
    kwwwPrwrPwwwk
    kwwwrrrrrwwwk
    kwwwwrrrwwwwk
    kwwwwwrwwwwwk
    kwwwwwwwwwwwk
    .kkkkkkkkkkk.`),
  rose: art(`
    ...kkkkk....
    ..krrRrrk...
    .krRrrrRrk..
    .krrRRRrrk..
    .kRrrrrrRk..
    ..kRRrRRk...
    ...kkEkk....
    .kk..E......
    keek.E.kk...
    .keekEkeek..
    ..kkeEeek...
    ....kEkk....
    .....E......
    .....E......
    .....E......`),
  leaf: art(`
    .....kkkk.
    ...kkoOok.
    ..koOoook.
    .koooOok..
    .kOooOok..
    koOOok....
    kkkkk.....
    k.........`),
  catnip: art(`
    ....kkkk....
    ...kEeeEk...
    ....kEEk....
    ..kkkkkkkk..
    .kssssssssk.
    .ksseEesssk.
    .kseeeEessk.
    .kssEeessk..
    ..kkkkkkkk..`),
  heart: art(`
    .kk.kk.
    kprkrrk
    kPrrrrk
    krrrrRk
    .krrRk.
    ..kRk..
    ...k...`),
  zed: art(`
    kkkkkkk
    kwwwwwk
    kkkkwwk
    .kkwwk.
    kkwwkkk
    kwwwwwk
    kkkkkkk`),
  music: art(`
    ..kkkkk
    ..kvvvk
    ..kvkvk
    ..kvkvk
    kkvkvvk
    kvvkkkk
    kkkk...`),
  alert: art(`
    kkkk
    kyyk
    kyyk
    kyyk
    kkkk
    kyyk
    kkkk`),
  puzzled: art(`
    .kkkkk.
    kcwcwck
    kckkkck
    .kkkcck
    ..kcck.
    ..kkkk.
    ..kck..
    ..kkk..`),
  spark: art(`
    ..y..
    .yYy.
    yYwYy
    .yYy.
    ..y..`),
  crumb: art(`
    nt
    tN`),
  drop: art(`
    .c.
    ccc
    cwc`),
  dust: art(`
    .gg.
    gwwg
    .gg.`),
  laser: art(`
    ..RRR..
    .RrrrR.
    RrrwrrR
    RrwwwrR
    RrrwrrR
    .RrrrR.
    ..RRR..`),
  stringDot: art(`
    g`),
  boxBack: box(false),
  boxFront: box(true),
  plant: art(`
    .......kkk.............
    ......kprpk...kkk......
    .....kprypk..kPpPk.....
    ......kprpk.kPpypPk....
    ..kkk..kkkEk.kPpPk.....
    .krprk...kEk..kEk..kk..
    kryyprk..kEkkkEk.krrk..
    .krprk.kkkEeEEk.kryyrk.
    ..kkEk.keekEek...krrk..
    ...kEk.keeeEk..kkkEk...
    ....kEkkeeeEk.keekEk...
    .kkk.kEkkeEkkkeeekEk...
    keeekkEEkeEkeeeekEk....
    .keeeekEEEEEeeekEk.....
    ..kkeeeEEEEEEEkEEk.....
    ....kkkEEEEEEEEkk......
    ...kkkkkkkkkkkkkkk.....
    ...kuuuqqqqqqqqqQk.....
    ...kuqqqqqqqqqqQQk.....
    ....kkkkkkkkkkkkk......
    ....kuuqqqqqqqqQk......
    ....kuqqqqqqqqqQk......
    .....kuqqqqqqqQk.......
    .....kuqqqqqqqQk.......
    ......kqqqqqqQk........
    ......kQQQQQQQk........
    .......kkkkkkk.........`),
  parcel, books, cushion, tree, ...COURSE_ART,
  heartFull: art(`
    .kk.kk.
    kprkrrk
    kPrrrrk
    krrrrRk
    .krrRk.
    ..kRk..
    ...k...`),
  heartHalf: art(`
    .kk.kk.
    kprkmmk
    kPrrmmk
    krrrmmk
    .krrmk.
    ..kRk..
    ...k...`),
  heartEmpty: art(`
    .kk.kk.
    kmmkmmk
    kmmmmmk
    kmmmmmk
    .kmmmk.
    ..kmk..
    ...k...`),
  soundOn: art(`
    ....k...k.
    ...kk.k..k
    kkkkk..k.k
    kkkkk..k.k
    kkkkk..k.k
    ...kk.k..k
    ....k...k.`),
  soundOff: art(`
    ....k.....
    ...kk.r..r
    kkkkk..rr.
    kkkkk..rr.
    kkkkk..rr.
    ...kk.r..r
    ....k.....`),
  ...Object.fromEntries(Array.from({ length: BOWL_FRAMES }, (_, n) => [`fishbowl${n}`, fishbowl(n)])),
  towelBack: towel(false),
  towelFront: towel(true),
  ...Object.fromEntries(Array.from({ length: YARN_FRAMES }, (_, n) => [`yarn${n}`, ball((-n / YARN_FRAMES) * Math.PI * 2)])),
});

/** The first part of a picture from the right or the left, for food that is being eaten. */
export function eaten(picture, left, fromRight) {
  const cut = Math.round(picture.w * (1 - left));
  const dots = picture.dots.map((color, at) => {
    const x = at % picture.w;
    const bitten = (fromRight ? picture.w - 1 - x : x) < cut + (Math.floor(at / picture.w) % 3 === 1 ? 1 : 0);
    return left < 1 && bitten ? 0 : color;
  });
  return { ...picture, dots };
}

export function mirrored(picture) {
  const { w, dots } = picture;
  return { ...picture, dots: dots.map((_, at) => dots[at - (at % w) + (w - 1 - (at % w))]) };
}
