/**
 * Dot canvas. Drawing writes into typed arrays in place (one small buffer per sprite, reused
 * every frame), so the garbage collector has nothing to do while Mikica moves.
 * Art coordinates: x to the right, y up, (0, 0) on the ground under her.
 */
export const SHADES = 24;
export const LIGHT = [-0.45, 0.6, 0.66].map((v) => v / Math.hypot(0.45, 0.6, 0.66));

export const pack = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
export const unpack = (c) => [c & 255, (c >> 8) & 255, (c >> 16) & 255];
export const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
export const lerp = (a, b, f) => a + (b - a) * f;
export const mixRgb = (a, b, f) => a.map((v, i) => lerp(v, b[i], f));
export const smooth = (f) => {
  const g = clamp(f, 0, 1);
  return g * g * (3 - 2 * g);
};

/** Evenly spaced shades between the given [r, g, b] stops, darkest first. */
export function rampOf(...stops) {
  return Uint32Array.from({ length: SHADES }, (_, n) => {
    const f = (n * (stops.length - 1)) / (SHADES - 1);
    const i = Math.min(Math.floor(f), stops.length - 2);
    return pack(...mixRgb(stops[i], stops[i + 1], f - i).map(Math.floor));
  });
}

export const shadeIndex = (tone) => clamp(Math.floor(tone * SHADES), 0, SHADES - 1);

export function createCanvas(w, h, originX, groundRow) {
  const size = w * h;
  return {
    w, h, originX, groundRow,
    color: new Uint32Array(size),
    part: new Uint8Array(size),
    depth: new Float32Array(size),
    nx: new Float32Array(size),
    ny: new Float32Array(size),
    along: new Float32Array(size),
    across: new Float32Array(size),
  };
}

export function clearCanvas(canvas) {
  canvas.color.fill(0);
  canvas.part.fill(0);
  canvas.depth.fill(0);
}

/** Index of the dot at art coordinates, or -1 outside the canvas. */
export function dotAt(canvas, x, y) {
  const col = Math.floor(canvas.originX + x);
  const row = Math.floor(canvas.groundRow - y);
  return col < 0 || row < 0 || col >= canvas.w || row >= canvas.h ? -1 : row * canvas.w + col;
}

export function putDot(canvas, x, y, color, part = 0) {
  const i = dotAt(canvas, x, y);
  if (i < 0) return;
  canvas.color[i] = color;
  if (part) canvas.part[i] = part;
}

/**
 * A soft tube made of spheres {x, y, r}: spine, legs, tail and head are all drawn with it.
 * shader(nx, ny, nz, along, across) returns a packed color.
 */
export function drawTube(canvas, spheres, part, shader) {
  const { w, h, originX, groundRow, depth } = canvas;
  let [left, right, top, bottom, walked] = [w, -1, h, -1, 0];
  spheres.forEach((ball, i) => {
    const next = spheres[Math.min(i + 1, spheres.length - 1)];
    const before = spheres[Math.max(0, i - 1)];
    const [dx, dy] = [next.x - before.x, next.y - before.y];
    const length = Math.hypot(dx, dy) || 1;
    const [tx, ty] = [dx / length, dy / length];
    const ry = ball.ry || ball.r;
    const [cx, cy] = [originX + ball.x, groundRow - ball.y];
    const x0 = Math.max(0, Math.floor(cx - ball.r)), x1 = Math.min(w - 1, Math.ceil(cx + ball.r));
    const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(h - 1, Math.ceil(cy + ry));
    for (let row = y0; row <= y1; row++) {
      const ny = (cy - row - 0.5) / ry;
      for (let col = x0; col <= x1; col++) {
        const nx = (col + 0.5 - cx) / ball.r;
        const d = nx * nx + ny * ny;
        if (d >= 1) continue;
        const z = 0.01 + ball.r * Math.sqrt(1 - d);
        const at = row * w + col;
        if (z <= depth[at]) continue;
        depth[at] = z;
        canvas.nx[at] = nx;
        canvas.ny[at] = ny;
        canvas.along[at] = walked + (nx * tx * ball.r + ny * ty * ry);
        canvas.across[at] = ny * tx * ry - nx * ty * ball.r;
      }
    }
    left = Math.min(left, x0); right = Math.max(right, x1);
    top = Math.min(top, y0); bottom = Math.max(bottom, y1);
    walked += Math.hypot(next.x - ball.x, next.y - ball.y);
  });
  for (let row = top; row <= bottom; row++) {
    for (let at = row * w + left; at <= row * w + right; at++) {
      if (depth[at] === 0) continue;
      const nx = canvas.nx[at], ny = canvas.ny[at];
      const color = shader(nx, ny, Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)), canvas.along[at], canvas.across[at]);
      if (color) {
        canvas.color[at] = color;
        canvas.part[at] = part;
      }
      depth[at] = 0;
    }
  }
}

/** Triangle with a depth from its edges (1/3 in the middle), used for the ears. */
export function drawTriangle(canvas, a, b, c, part, shader) {
  const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (Math.abs(det) < 1e-6) return;
  const [x0, x1] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0])].map(Math.floor);
  const [y0, y1] = [Math.min(a[1], b[1], c[1]), Math.max(a[1], b[1], c[1])].map(Math.floor);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const [px, py] = [x + 0.5 - c[0], y + 0.5 - c[1]];
      const p = ((b[1] - c[1]) * px + (c[0] - b[0]) * py) / det;
      const q = ((c[1] - a[1]) * px + (a[0] - c[0]) * py) / det;
      const inside = Math.min(p, q, 1 - p - q);
      if (inside >= 0) putDot(canvas, x + 0.5, y + 0.5, shader(inside, x, y), part);
    }
  }
}

export function drawLine(canvas, x0, y0, x1, y1, color, allowed = () => true) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let n = 0; n <= steps; n++) {
    const x = lerp(x0, x1, n / steps), y = lerp(y0, y1, n / steps);
    const at = dotAt(canvas, x, y);
    if (at >= 0 && allowed(canvas.part[at])) canvas.color[at] = color;
  }
}

/** Light rim around the fur, a seam between body parts, and a dark line outside, as in the bouquet. */
export function outline(canvas, { rim, seam, edge, seamed, rimmed }) {
  const { w, h, part, color } = canvas;
  const dark = [], lit = [], shades = [];
  const light = (c) => (c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255);
  const around = [-w, -1, 1, w], seamLight = light(seam);
  for (let row = 1; row < h - 1; row++) {
    for (let col = 1; col < w - 1; col++) {
      const at = row * w + col;
      const mine = part[at];
      if (!mine) continue;
      let shown = 0;
      for (let n = 0; n < 4; n++) {
        const near = at + around[n];
        if (!part[near]) {
          dark.push(near);
          if (rimmed(mine)) shown = rim;
        } else if (part[near] !== mine && !shown && seamed(mine, part[near]) && light(color[at]) < seamLight) {
          shown = seam;
        }
      }
      if (shown) {
        lit.push(at);
        shades.push(shown);
      }
    }
  }
  lit.forEach((at, n) => { color[at] = shades[n]; });
  for (const at of dark) if (!color[at]) color[at] = edge;
}
