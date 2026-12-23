import fs from 'node:fs';
import { ART } from '../src/art.js';
import { pack } from '../src/raster.js';
import { sheet, toPng } from './png.mjs';

const [w, h] = [50, 26];
const images = Object.values(ART).map((picture) => {
  const cell = new Uint32Array(w * h);
  picture.dots.forEach((color, at) => { cell[(1 + Math.floor(at / picture.w)) * w + 1 + (at % picture.w)] = color; });
  return cell;
});
const all = sheet(images, w, h, 8, pack(196, 208, 222));
fs.writeFileSync(process.argv[2], toPng(all.dots, all.w, all.h, 4));
