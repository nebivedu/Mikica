import fs from 'node:fs';
import { MOTIONS, poseOf } from '../src/motions.js';
import { CAT_H, CAT_W, createCatCanvas, drawCat } from '../src/drawcat.js';
import { pack } from '../src/raster.js';
import { sheet, toPng } from './png.mjs';

/** One row of frames per motion: node tools/motionsheet.mjs out.png walk,run,groom [seconds between frames] */
const names = process.argv[3]?.split(',') ?? Object.keys(MOTIONS);
const gap = Number(process.argv[4] ?? 0.3), columns = 8;
const context = (n) => ({ phase: n / 8, swing: 0.3 * Math.sin(n), reach: n % 2 });
const images = names.flatMap((name) => Array.from({ length: columns }, (_, n) =>
  Uint32Array.from(drawCat(createCatCanvas(), poseOf(name, 0.1 + n * gap, 1 + n * gap, context(n), null)).color)));
const all = sheet(images, CAT_W, CAT_H, columns, pack(196, 208, 222));
fs.writeFileSync(process.argv[2], toPng(all.dots, all.w, all.h, 2));
