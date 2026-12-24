import { ART, eaten, mirrored, YARN_FRAMES } from './art.js';
import { BOWL_FRAMES } from './decor.js';
import { CAT_GROUND, CAT_H, CAT_W, CAT_X, createCatCanvas, drawCat } from './drawcat.js';
import { POSE_KEYS } from './poses.js';
import { MOTIONS } from './motions.js';
import { turned } from './springs.js';
import { matParts } from './course.js';
import { boxAround, hiddenPart } from './hidden.js';
import { ownerOf } from './things.js';
import { sizeOf } from './state.js';
import { mouthAt } from './plans.js';
import { isEmptyBowl } from './props.js';
import { bubbleArt, bubbleTail } from './bubble.js';
import { bubbleNow } from './talk.js';

const PLACES = new Set(POSE_KEYS.filter((key) => /[XYR]$|^arch$|Length$|Floor$/.test(key) && !/^gaze|^patch|^twitch/.test(key)));
const BIG = /^(box|towel|cushion|tree|plant|fishbowl|books|parcel|post|tower|house|steps|shelf|bridge|scratcher|hammock|tunnel|hoop)-/; // she can be in, on or before them, so she is touched first
const TOUCHABLE = new Set(['yarn', 'mouse', 'note', 'rose', 'leaf', 'fish', 'chicken', 'shrimp', 'kibble', 'water', 'catnip', 'churu', 'feather']);
const HELD_Z = 14, BUBBLE_Z = 17, NEAR = 3; // dots around small things that still count as touching them

/** Rounded pose: while it stays the same, her picture does not have to be drawn again. */
const keyOf = (pose, facing) => POSE_KEYS.map((key) => Math.round(pose[key] * (PLACES.has(key) ? 3 : 24))).join() + facing;

const sideOf = (state) => (state.turn >= 0 ? 1 : -1);

/** She in one of her poses, cut out without the empty space around her. */
function portrait(name) {
  const canvas = drawCat(createCatCanvas(), MOTIONS[name](name === 'yawn' || name === 'meow' ? 0.9 : 0.4, { phase: 0.12, swing: 0, reach: 0, nap: 0 }));
  const filled = Array.from(canvas.color.keys()).filter((at) => canvas.color[at]);
  const columns = filled.map((at) => at % CAT_W), rows = filled.map((at) => Math.floor(at / CAT_W));
  const [left, top] = [columns.reduce((a, b) => Math.min(a, b)), rows.reduce((a, b) => Math.min(a, b))];
  const [w, h] = [columns.reduce((a, b) => Math.max(a, b)) - left + 1, rows.reduce((a, b) => Math.max(a, b)) - top + 1];
  return { w, h, dots: Uint32Array.from({ length: w * h }, (_, at) => canvas.color[(top + Math.floor(at / w)) * CAT_W + left + (at % w)]) };
}

/** Keeps the picture of Mikica and of every prop, each drawn only when it changes. */
export function createScene() {
  const canvas = createCatCanvas();
  const shown = new Uint32Array(CAT_W * CAT_H);
  const pictures = new Map(Object.entries(ART));
  let [drawnKey, shownKey, drawn, last] = ['', '', 0, []];

  /** Draws her when her pose is another one, and leaves out what is hidden by the thing she is in. */
  const redraw = (state, corner) => {
    const pose = turned(state.pose, Math.abs(state.turn)), facing = sideOf(state), key = keyOf(pose, facing), cut = hiddenPart(state, corner, sizeOf(state));
    if (key + (cut?.key ?? '') === shownKey) return;
    if (key !== drawnKey) drawCat(canvas, pose);
    [drawnKey, shownKey, drawn] = [key, key + (cut?.key ?? ''), drawn + 1];
    if (facing > 0) shown.set(canvas.color);
    else for (let at = 0; at < shown.length; at++) shown[at] = canvas.color[at - (at % CAT_W) + (CAT_W - 1 - (at % CAT_W))];
    if (cut) for (let at = 0; at < shown.length; at++) if (shown[at] && cut.hides(at % CAT_W, Math.floor(at / CAT_W))) shown[at] = 0;
  };

  /** Name of a stored picture, making it first when needed. */
  const picture = (name, { flip = false, left = 1, fromRight = false } = {}) => {
    if (!flip && left >= 1) return name;
    const key = `${name}|${flip ? 'm' : ''}|${left < 1 ? Math.round(left * 20) : ''}${left < 1 && fromRight ? 'r' : ''}`;
    if (!pictures.has(key)) {
      const base = left < 1 ? eaten(ART[name], left, fromRight) : ART[name];
      pictures.set(key, flip ? mirrored(base) : base);
    }
    return key;
  };

  const sprite = (state, id, art, x, y, z, { anchor = 'bottom', opacity = 1 } = {}) => {
    const { w, h } = pictures.get(art), scale = sizeOf(state);
    const top = anchor === 'middle' ? y - (h * scale) / 2 : anchor === 'top' ? y : y - h * scale;
    return { id, art, x: x - (w * scale) / 2, y: top, w, h, scale, z, opacity };
  };

  const propSprites = (state, prop) => {
    if (prop.hidden) return []; // its window is behind another one
    const { cat, cursor } = state, size = sizeOf(state), inHand = state.grip?.what === prop.id && state.grip.moved;
    const put = (art, z = 6, more) => sprite(state, prop.id, art, prop.x, prop.y, inHand ? 13 : z, more);
    switch (prop.kind) {
      case 'yarn': return [put(`yarn${((Math.round((prop.angle / (Math.PI * 2)) * YARN_FRAMES) % YARN_FRAMES) + YARN_FRAMES) % YARN_FRAMES}`)];
      case 'mouse': return [put(picture('mouse', { flip: prop.heading > 0 }))];
      case 'laser': return [put('laser', HELD_Z, { anchor: 'middle', opacity: 0.85 })];
      case 'butterfly': return [put(Math.floor(prop.t * (state.clock < (prop.nose ?? 0) ? 2 : 9)) % 2 ? 'butterflyA' : 'butterflyB', HELD_Z, { anchor: 'middle' })];
      case 'churu': {
        if (!prop.held) return [put(picture('churu', { flip: cat.x > prop.x, left: 1 }), 11)];
        const side = cat.x > prop.x ? -1 : 1;
        return [sprite(state, prop.id, picture('churu', { flip: side > 0 }), prop.x + side * 9 * size, prop.y, HELD_Z, { anchor: 'middle' })];
      }
      case 'feather': return !prop.held ? [put('feather', 11)] : [put('feather', HELD_Z, { anchor: 'middle' }), ...[1, 2, 3, 4, 5, 6].map((n) =>
        sprite(state, `${prop.id}:${n}`, 'stringDot', cursor.x + ((prop.x - cursor.x) * n) / 7, cursor.y + ((prop.y - 5 * size - cursor.y) * n) / 7, HELD_Z - 1, { anchor: 'middle' }))];
      case 'box': return [put('boxBack', 4), sprite(state, `${prop.id}:front`, 'boxFront', prop.x, prop.y, boxAround(state)?.id === prop.id ? 12 : 5)];
      case 'towel': return [['', 'towelBack', 4], [':front', 'towelFront', 12]] // a little lower than the floor, so her outline stays inside
        .map(([end, art, z]) => sprite(state, prop.id + end, art, prop.x, prop.y + 2 * size, z));
      case 'tree': case 'tower': case 'post': case 'steps': case 'shelf': case 'bridge': return [put(prop.kind, 3)];
      case 'scratcher': return prop.high === undefined ? [put('scratcher', 3)] : matParts(prop.high).map(([part, down], n) => {
        const { h } = pictures.get(part); // its ends are drawn over the rope
        return sprite(state, n ? `${prop.id}:${n}` : prop.id, part, prop.x, prop.y - (prop.high - down - h) * size, inHand ? 13 : part === 'matTop' || part === 'matEnd' ? 4 : 3);
      });
      case 'hammock': return [['', 'Back', 3], [':front', 'Front', 4]].map(([end, part, z]) => sprite(state, prop.id + end, prop.kind + part, prop.x, prop.y,
        inHand ? 13 : z === 4 && ownerOf(cat.on) === prop.id ? 12 : z));
      case 'house': case 'tunnel': case 'hoop': // she can be in there: then the front is drawn over her, but in the house she looks out of its door
        return [['', 'Back', 3], [':front', 'Front', 4]].map(([end, part, z]) => sprite(state, prop.id + end, prop.kind + part, prop.x, prop.y + 2 * size, // a little low, to cover her outline
          inHand ? 13 : z === 4 && cat.inside === prop.id && prop.kind !== 'house' ? 12 : z));
      case 'cushion': case 'plant': case 'books': case 'parcel': return [put(prop.kind, 5)];
      case 'fishbowl': return [put(`fishbowl${Math.floor(state.clock / 0.6) % BOWL_FRAMES}`, 5)];
      case 'kibble': case 'water': return [put(isEmptyBowl(prop) ? `${prop.kind}Empty` : prop.kind, 11)];
      default: return prop.left <= 0 ? [] : [put(picture(prop.kind, { left: prop.left, fromRight: cat.x > prop.x }))];
    }
  };

  /** Her speech bubble and the tail that points to her. */
  const bubbleSprites = (state) => {
    const now = bubbleNow(state);
    if (!now) return [];
    const { text, look, under, dot, opacity } = now, words = `say:${look}:${text}`, tail = `tail:${look}${under ? ':under' : ''}`;
    if (!pictures.has(words)) pictures.set(words, bubbleArt(text, look));
    if (!pictures.has(tail)) pictures.set(tail, bubbleTail(look, under));
    return [['say', words, now.box, BUBBLE_Z], ['say:tail', tail, now.tail, BUBBLE_Z + 1]]
      .map(([id, art, at, z]) => ({ id, art, ...at, w: pictures.get(art).w, h: pictures.get(art).h, scale: dot, z, opacity }));
  };

  /** All pictures on the screen, positions of their top left corners in points. */
  const sprites = (state) => {
    const { cat } = state, size = sizeOf(state), middle = sideOf(state) > 0 ? CAT_X : CAT_W - CAT_X;
    const corner = { x: cat.x - middle * size, y: cat.y - CAT_GROUND * size };
    redraw(state, corner);
    const her = { id: 'cat', art: `cat#${drawn}`, ...corner, w: CAT_W, h: CAT_H, scale: size, z: 10, opacity: 1 };
    const mouth = mouthAt(state);
    const carried = cat.carry ? [sprite(state, 'carry', picture(cat.carry), mouth.x, mouth.y, 11, { anchor: 'middle' })] : [];
    const bits = state.bits.map((bit) => sprite(state, bit.id, bit.kind, bit.x, bit.y, 16, { anchor: 'middle', opacity: Math.min(1, (bit.life - bit.t) * 3) }));
    last = [her, ...carried, ...state.props.flatMap((prop) => propSprites(state, prop)), ...bits, ...bubbleSprites(state)];
    return last;
  };

  /** Size of a picture. pose:sit and the like are small portraits of her, drawn when first asked for. */
  const measure = (art) => {
    const pose = /^pose:(\w+)$/.exec(art)?.[1];
    if (pose && Object.hasOwn(MOTIONS, pose) && !pictures.has(art)) pictures.set(art, portrait(pose));
    const found = pictures.get(art);
    return found ? { w: found.w, h: found.h } : null;
  };

  /** RGBA bytes of a picture named by a sprite. */
  const pixels = (art) => {
    measure(art);
    const dots = String(art).startsWith('cat#') ? shown : pictures.get(art)?.dots;
    return dots ? new Uint8Array(dots.buffer, dots.byteOffset, dots.byteLength) : null;
  };

  /** Is there a dot of this picture at the point, or right next to it? */
  const onDots = (item, dots, x, y) => {
    const [col, row] = [Math.floor((x - item.x) / item.scale), Math.floor((y - item.y) / item.scale)];
    for (const [dx, dy] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const [cx, cy] = [col + dx, row + dy];
      if (cx >= 0 && cy >= 0 && cx < item.w && cy < item.h && dots[cy * item.w + cx]) return true;
    }
    return false;
  };

  /** What is under the given point: 'cat', the id of a prop, or null. */
  const hit = (x, y) => {
    const small = last.find(({ id, z, x: left, y: top, w, h, scale }) => TOUCHABLE.has(id.split('-')[0]) && z < HELD_Z - 1
      && x >= left - NEAR * scale && x <= left + (w + NEAR) * scale && y >= top - NEAR * scale && y <= top + (h + NEAR) * scale);
    if (small) return small;
    const her = last.find(({ id }) => id === 'cat');
    if (her && onDots(her, shown, x, y)) return her;
    return last.findLast((item) => BIG.test(item.id) && onDots(item, pictures.get(item.art).dots, x, y)) ?? null;
  };

  return { sprites, pixels, measure, hit };
}
