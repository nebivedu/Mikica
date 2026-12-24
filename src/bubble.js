import { clamp, pack } from './raster.js';
import { measureText, TEXT_HEIGHT, writeText } from './letters.js';

const OUTLINE = pack(62, 38, 58), HEART_RED = pack(226, 74, 92);
/** round for talking, a cloud for what she does without thinking, spikes for shouting. before and above are the dots around her words. */
const LOOKS = Object.freeze({
  say: { fill: pack(255, 253, 249), shade: pack(233, 221, 230), ink: pack(62, 32, 54), before: 7, above: 5, below: 3 },
  soft: { fill: pack(255, 240, 246), shade: pack(243, 214, 227), ink: pack(150, 74, 112), before: 8, above: 6, below: 4 },
  shout: { fill: pack(255, 238, 158), shade: pack(247, 206, 106), ink: pack(186, 32, 60), before: 10, above: 9, below: 7 },
});
const SPIKE = 5, CORNER = 6, PUFF = 5; // dots

const sizeFor = (text, look) => ({ w: measureText(text) + 2 * LOOKS[look].before, h: TEXT_HEIGHT + LOOKS[look].above + LOOKS[look].below });

/** For each look: does a dot belong to the bubble? One dot all around it stays free for its outline. */
const SHAPES = {
  say: ({ w, h }) => (x, y) => {
    const dx = Math.max(1 + CORNER - x, x - (w - 2 - CORNER), 0), dy = Math.max(1 + CORNER - y, y - (h - 2 - CORNER), 0);
    return x > 0 && y > 0 && x < w - 1 && y < h - 1 && Math.hypot(dx, dy) <= CORNER + 0.3;
  },
  soft: ({ w, h }) => {
    const [x0, x1, y0, y1] = [1 + PUFF, w - 2 - PUFF, 1 + PUFF, h - 2 - PUFF], count = Math.max(1, Math.round((x1 - x0) / 7));
    const puffs = Array.from({ length: count + 1 }, (_, n) => x0 + ((x1 - x0) * n) / count).flatMap((x) => [[x, y0], [x, y1]]).concat([[x0, h / 2], [x1, h / 2]]);
    return (x, y) => (x >= x0 && x <= x1 && y >= y0 - 3 && y <= y1 + 3) || puffs.some(([px, py]) => Math.hypot(x - px, y - py) <= PUFF + 0.2);
  },
  shout: ({ w, h }) => {
    const [low, right, bottom] = [1 + SPIKE, w - 2 - SPIKE, h - 2 - SPIKE];
    const spikes = (at, long) => { const count = Math.max(2, Math.round(long / 8)), f = ((at * count) / long) % 1; return SPIKE * (1 - Math.abs(2 * f - 1)); };
    return (x, y) => {
      const [dx, dy] = [Math.max(low - x, x - right, 0), Math.max(low - y, y - bottom, 0)];
      return !(dx && dy) && dx <= (dx ? spikes(y - low, bottom - low + 1) : 0) && dy <= (dy ? spikes(x - low, right - low + 1) : 0);
    };
  },
};

/** A bubble with words in it as a picture {w, h, dots}. */
export function bubbleArt(text, look) {
  const { w, h } = sizeFor(text, look), { fill, shade, ink, before, above } = LOOKS[look], inside = SHAPES[look]({ w, h });
  const dots = Uint32Array.from({ length: w * h }, (_, at) => {
    const [x, y] = [at % w, Math.floor(at / w)];
    if (inside(x, y)) return inside(x, y + 2) ? fill : shade;
    return inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1) ? OUTLINE : 0;
  });
  writeText(text, (x, y, letter) => { dots[(above + y) * w + before + x] = letter === '♥' ? HEART_RED : ink; });
  return { w, h, dots };
}

/** What points from the bubble to her; over is how many of its rows lie on the bubble. */
const TAILS = {
  say: { over: 1, rows: ['kfffffk', '.kfffk.', '.kffk..', '..kfk..', '..kk...'] },
  soft: { over: -1, rows: ['.kkk.', 'kfffk', 'kfffk', '.kkk.', '.....', '..kk.', '..kk.'] },
  shout: { over: SPIKE + 1, rows: ['.fffffff.', '.kfffffk.', '.kfffffk.', '..kfffk..', '..kfffk..', '..kffk...', '...kfk...', '...kfk...', '...kk....'] },
};
export function bubbleTail(look, under) {
  const rows = under ? TAILS[look].rows.toReversed() : TAILS[look].rows, w = rows[0].length;
  return { w, h: rows.length, dots: Uint32Array.from(rows.join(''), (letter) => ({ k: OUTLINE, f: LOOKS[look].fill })[letter] ?? 0) };
}

const FROM_SIDE = 3; // points a bubble keeps from the sides of the screen
/** How much room a bubble needs above the place it points to, in points. */
export const roomOver = ({ text, look }, dot) => (sizeFor(text, look).h + TAILS[look].rows.length - TAILS[look].over) * dot + FROM_SIDE;

/** Corners of the bubble and of its tail, which points to {x, y} from above or, when there is no room, from below. Never below the floor. */
export function placeBubble({ text, look, x, y, under }, world, dot) {
  const { w, h } = sizeFor(text, look), { rows, over } = TAILS[look], [wide, high] = [rows[0].length, rows.length - over];
  const left = clamp(x - (w * dot) / 2, FROM_SIDE, Math.max(FROM_SIDE, world.w - w * dot - FROM_SIDE));
  const top = Math.max(world.top + FROM_SIDE, Math.min(world.floor - h * dot, under ? y + high * dot : y - (high + h) * dot)), edge = (look === 'shout' ? CORNER + 2 : CORNER) * dot;
  return {
    box: { x: left, y: top },
    tail: { x: clamp(x - (wide * dot) / 2, left + edge, left + (w - wide) * dot - edge), y: under ? top - high * dot : top + (h - over) * dot },
  };
}
