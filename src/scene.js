import { ART, eaten, mirrored, YARN_FRAMES } from './art.js';
import { CAT_GROUND, CAT_H, CAT_W, CAT_X, createCatCanvas, drawCat } from './drawcat.js';
import { POSE_KEYS } from './poses.js';
import { sizeOf } from './state.js';
import { mouthAt } from './plans.js';
import { isEmptyBowl } from './props.js';

const PLACES = new Set(POSE_KEYS.filter((key) => /[XYR]$|^arch$|Length$|Floor$/.test(key) && !/^gaze|^patch|^twitch/.test(key)));
const BIG = /^(box|towel)/; // things she can be in or on, so she is touched before them
const TOUCHABLE = new Set(['yarn', 'mouse', 'note', 'rose', 'leaf', 'fish', 'chicken', 'shrimp', 'kibble', 'water', 'catnip']);
const HELD_Z = 14, NEAR = 3; // dots around small things that still count as touching them

/** Rounded pose: while it stays the same, her picture does not have to be drawn again. */
const keyOf = (pose, facing) => POSE_KEYS.map((key) => Math.round(pose[key] * (PLACES.has(key) ? 2 : 20))).join() + facing;

/** Keeps the picture of Mikica and of every prop, each drawn only when it changes. */
export function createScene() {
  const canvas = createCatCanvas();
  const shown = new Uint32Array(CAT_W * CAT_H);
  const pictures = new Map(Object.entries(ART));
  let [drawnKey, drawn, last] = ['', 0, []];

  const redraw = ({ pose, cat }) => {
    const key = keyOf(pose, cat.facing);
    if (key === drawnKey) return;
    drawnKey = key;
    drawn += 1;
    drawCat(canvas, pose);
    if (cat.facing > 0) shown.set(canvas.color);
    else for (let at = 0; at < shown.length; at++) shown[at] = canvas.color[at - (at % CAT_W) + (CAT_W - 1 - (at % CAT_W))];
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
    const { cat, cursor } = state, size = sizeOf(state);
    const put = (art, z = 6, more) => sprite(state, prop.id, art, prop.x, prop.y, z, more);
    switch (prop.kind) {
      case 'yarn': return [put(`yarn${((Math.round((prop.angle / (Math.PI * 2)) * YARN_FRAMES) % YARN_FRAMES) + YARN_FRAMES) % YARN_FRAMES}`)];
      case 'mouse': return [put(picture('mouse', { flip: prop.heading > 0 }))];
      case 'laser': return [put('laser', HELD_Z, { anchor: 'middle', opacity: 0.85 })];
      case 'butterfly': return [put(Math.floor(prop.t * (state.clock < (prop.nose ?? 0) ? 2 : 9)) % 2 ? 'butterflyA' : 'butterflyB', HELD_Z, { anchor: 'middle' })];
      case 'churu': {
        const side = cat.x > prop.x ? -1 : 1;
        return [sprite(state, prop.id, picture('churu', { flip: side > 0 }), prop.x + side * 9 * size, prop.y, HELD_Z, { anchor: 'middle' })];
      }
      case 'feather': return [put('feather', HELD_Z, { anchor: 'middle' }), ...[1, 2, 3, 4, 5, 6].map((n) =>
        sprite(state, `${prop.id}:${n}`, 'stringDot', cursor.x + ((prop.x - cursor.x) * n) / 7, cursor.y + ((prop.y - 5 * size - cursor.y) * n) / 7, HELD_Z - 1, { anchor: 'middle' }))];
      case 'box': return [put('boxBack', 4), sprite(state, `${prop.id}:front`, 'boxFront', prop.x, prop.y, cat.motion === 'box' || cat.motion === 'purrBox' ? 12 : 5)];
      case 'towel': return [['', 'towelBack', 4], [':front', 'towelFront', 12]] // a little lower than the floor, so her outline stays inside
        .map(([end, art, z]) => sprite(state, prop.id + end, art, prop.x, prop.y + 2 * size, z));
      case 'kibble': case 'water': return [put(isEmptyBowl(prop) ? `${prop.kind}Empty` : prop.kind, 11)];
      default: return prop.left <= 0 ? [] : [put(picture(prop.kind, { left: prop.left, fromRight: cat.x > prop.x }))];
    }
  };

  /** All pictures on the screen, positions of their top left corners in points. */
  const sprites = (state) => {
    redraw(state);
    const { cat } = state, size = sizeOf(state);
    const middle = cat.facing > 0 ? CAT_X : CAT_W - CAT_X;
    const her = { id: 'cat', art: `cat#${drawn}`, x: cat.x - middle * size, y: cat.y - CAT_GROUND * size, w: CAT_W, h: CAT_H, scale: size, z: 10, opacity: 1 };
    const mouth = mouthAt(state);
    const carried = cat.carry ? [sprite(state, 'carry', picture(cat.carry), mouth.x, mouth.y, 11, { anchor: 'middle' })] : [];
    const bits = state.bits.map((bit) => sprite(state, bit.id, bit.kind, bit.x, bit.y, 16, { anchor: 'middle', opacity: Math.min(1, (bit.life - bit.t) * 3) }));
    last = [her, ...carried, ...state.props.flatMap((prop) => propSprites(state, prop)), ...bits];
    return last;
  };

  /** RGBA bytes of a picture named by a sprite. */
  const pixels = (art) => {
    const dots = String(art).startsWith('cat#') ? shown : pictures.get(art)?.dots;
    return dots ? new Uint8Array(dots.buffer, dots.byteOffset, dots.byteLength) : null;
  };

  const onCat = (her, x, y) => {
    const [col, row] = [Math.floor((x - her.x) / her.scale), Math.floor((y - her.y) / her.scale)];
    for (const [dx, dy] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
      const [cx, cy] = [col + dx, row + dy];
      if (cx >= 0 && cy >= 0 && cx < her.w && cy < her.h && shown[cy * her.w + cx]) return true;
    }
    return false;
  };

  /** What is under the given point: 'cat', the id of a prop, or null. */
  const hit = (x, y) => {
    const small = last.find(({ id, x: left, y: top, w, h, scale }) => TOUCHABLE.has(id.split('-')[0])
      && x >= left - NEAR * scale && x <= left + (w + NEAR) * scale && y >= top - NEAR * scale && y <= top + (h + NEAR) * scale);
    if (small) return small;
    const her = last.find(({ id }) => id === 'cat');
    if (her && onCat(her, x, y)) return her;
    return last.find(({ id, x: left, y: top, w, h, scale }) => BIG.test(id) && x >= left && x <= left + w * scale && y >= top && y <= top + h * scale) ?? null;
  };

  return { sprites, pixels, hit };
}
