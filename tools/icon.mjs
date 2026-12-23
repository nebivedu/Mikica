import { CAT_W, createCatCanvas, drawCat } from '../src/drawcat.js';
import { SIT } from '../src/poses.js';
import { mixRgb, pack } from '../src/raster.js';
import { toPng } from './png.mjs';

const TOP = [255, 214, 196], BOTTOM = [122, 168, 170];
const GRID = 44;                  // dots across the rounded square
const FACE = { x: 45, y: 24 };    // corner of her portrait in the cat picture

/** App icon: her portrait on a rounded square, with the margin macOS icons have. */
function icon(size) {
  const cat = drawCat(createCatCanvas(), { ...SIT, yaw: 0, near: 0.7 }).color;
  const dots = new Uint32Array(size * size), margin = size * 0.098, side = size - 2 * margin, round = side * 0.225;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [px, py] = [x + 0.5 - margin, y + 0.5 - margin];
      if (px < 0 || py < 0 || px >= side || py >= side) continue;
      const [cx, cy] = [Math.max(round - px, px - (side - round), 0), Math.max(round - py, py - (side - round), 0)];
      if (Math.hypot(cx, cy) > round) continue;
      const [col, row] = [Math.floor((px / side) * GRID), Math.floor((py / side) * GRID)];
      dots[y * size + x] = cat[(FACE.y + row) * CAT_W + FACE.x + col] || pack(...mixRgb(TOP, BOTTOM, py / side).map(Math.round));
    }
  }
  return toPng(dots, size, size);
}

/** Files of an .iconset folder, as iconutil on the Mac expects them. */
export function buildIcons() {
  const sizes = new Map([16, 32, 64, 128, 256, 512, 1024].map((size) => [size, icon(size)]));
  return Object.fromEntries([16, 32, 128, 256, 512].flatMap((size) => [
    [`icon_${size}x${size}.png`, sizes.get(size)], [`icon_${size}x${size}@2x.png`, sizes.get(size * 2)],
  ]));
}
