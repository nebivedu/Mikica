import zlib from 'node:zlib';

const chunk = (type, data) => {
  const head = Buffer.alloc(4), tail = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]);
  head.writeUInt32BE(data.length);
  tail.writeUInt32BE(zlib.crc32(body));
  return Buffer.concat([head, body, tail]);
};

/** RGBA bytes (Uint32 dots, 0 is transparent) to a PNG file, each dot enlarged scale times. */
export function toPng(dots, w, h, scale = 1) {
  const [W, H] = [w * scale, h * scale];
  const raw = Buffer.alloc(H * (W * 4 + 1));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const color = dots[Math.floor(y / scale) * w + Math.floor(x / scale)];
      raw.writeUInt32LE(color, y * (W * 4 + 1) + 1 + x * 4);
    }
  }
  const info = Buffer.alloc(13);
  info.writeUInt32BE(W, 0);
  info.writeUInt32BE(H, 4);
  info.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', info), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

/** Puts dot images side by side on a plain background. */
export function sheet(images, w, h, columns, background) {
  const rows = Math.ceil(images.length / columns);
  const all = new Uint32Array(columns * w * rows * h).fill(background);
  images.forEach((image, n) => {
    const [cx, cy] = [(n % columns) * w, Math.floor(n / columns) * h];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const color = image[y * w + x];
        if (color) all[(cy + y) * columns * w + cx + x] = color;
      }
    }
  });
  return { dots: all, w: columns * w, h: rows * h };
}
