import fs from 'node:fs';
import * as poses from '../src/poses.js';
import { CAT_H, CAT_W, createCatCanvas, drawCat } from '../src/drawcat.js';
import { pack } from '../src/raster.js';
import { sheet, toPng } from './png.mjs';

const names = process.argv[3]?.split(',') ?? ['STAND', 'SIT', 'LOAF', 'CURL', 'FLOP', 'CROUCH', 'BOW', 'LEAP', 'DROP', 'DANGLE', 'REAR', 'BELLY', 'EAT'];
const images = names.map((name) => Uint32Array.from(drawCat(createCatCanvas(), poses[name]).color));
const all = sheet(images, CAT_W, CAT_H, 5, pack(196, 208, 222));
fs.writeFileSync(process.argv[2], toPng(all.dots, all.w, all.h, 3));
