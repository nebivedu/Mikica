import fs from 'node:fs';
import { create } from '../src/index.js';
import { pack } from '../src/raster.js';
import { sheet, toPng } from './png.mjs';

/** Snapshots of real moments: waits until she does the named thing, then draws all sprites around her. */
const [W, H] = [150, 90];
const world = { w: 1200, h: 700, floor: 640, top: 25, cursor: { x: 600, y: 560 }, away: 10, hour: 14, windows: [{ id: 'w', x: 250, y: 330, w: 640, h: 200 }] };
const wanted = [
  ['play.box', (s) => s.motion === 'box'], ['feed.churu', (s) => s.motion === 'lick'], ['feed.kibble', (s) => s.motion === 'eat'],
  ['play.yarn', (s) => s.motion === 'leap'], ['play.feather', (s) => s.motion === 'bat'], ['play.butterfly', (s) => s.motion === 'nose'],
  ['ask.gift', (s) => s.doing === 'gift' && s.motion === 'run' && s.x > 300 && s.x < 900], ['play.catnip', (s) => s.motion === 'kick'], ['ask.sleep', (s) => s.motion === 'sleep'],
  ['', (s) => s.motion === 'push'], ['', (s) => s.motion === 'perch'], ['', (s) => s.doing === 'loveYou'],
  ['place.towel', (s) => s.doing === 'towel' && s.motion === 'knead'], ['place.towel', (s) => s.doing === 'towel' && s.motion === 'sleep'], ['', (s) => s.motion === 'belly'], ['', (s) => s.motion === 'yawn'],
];
const images = wanted.map(([pick, ready], n) => {
  const cat = create({ world, seed: 40 + n });
  for (let i = 0; i < 90; i++) cat.tick(world, 1 / 30);
  let hand = world.cursor;
  if (pick === 'feed.churu') hand = { x: cat.status().x + 60, y: 640 - 50 };
  if (pick) cat.choose(pick);
  let frame, held = 0;
  for (let i = 0; i < 40000 && held < 28; i++) {
    if (pick === 'play.butterfly' && i % 2700 === 2699) cat.choose(pick);
    frame = cat.tick({ ...world, cursor: hand }, 1 / 30);
    held = ready(cat.status()) ? held + 1 : 0;
    if (cat.status().motion === 'leap' && held > 8) break;
  }
  const image = new Uint32Array(W * H), { x, y } = cat.status();
  if (!frame) return image;
  for (const sprite of [...frame.sprites].sort((a, b) => a.z - b.z)) {
    const bytes = cat.pixels(sprite.art), dots = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
    const [left, top] = [Math.round((sprite.x - x) / sprite.scale + W / 2), Math.round((sprite.y - y) / sprite.scale + H - 14)];
    dots.forEach((color, at) => {
      const [col, row] = [left + (at % sprite.w), top + Math.floor(at / sprite.w)];
      if (color && col >= 0 && row >= 0 && col < W && row < H) image[row * W + col] = color;
    });
  }
  return image;
});
const all = sheet(images, W, H, 4, pack(196, 208, 222));
fs.writeFileSync(process.argv[2], toPng(all.dots, all.w, all.h, 3));
