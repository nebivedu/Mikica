import { clamp, clearCanvas, createCanvas, dotAt, drawLine, drawTriangle, drawTube, lerp, outline, putDot } from './raster.js';
import { COAT, furShader } from './fur.js';
import { EYE, eyeDots } from './eyes.js';

export const CAT_W = 124, CAT_H = 152, CAT_X = 62, CAT_GROUND = 80;
export const HEAD_RX = 13.5, HEAD_RY = 11.4;
const HEAD_UNIT = HEAD_RX / 0.84;
const PART = { tail: 1, farLeg: 2, body: 3, nearLeg: 4, ear: 5, inner: 6, head: 7, paw: 9, farPaw: 10 };
const SEAMED = new Set([PART.head, PART.nearLeg, PART.tail, PART.paw, PART.farPaw]);

export const createCatCanvas = () => createCanvas(CAT_W, CAT_H, CAT_X, CAT_GROUND);

/** Turns art points around the middle of her body, for tumbling and rolling. */
function turner(pose) {
  if (!pose.spin) return (x, y) => [x, y];
  const [mx, my] = [(pose.hipX + pose.chestX) / 2, (pose.hipY + pose.chestY) / 2];
  const [c, s] = [Math.cos(pose.spin), Math.sin(pose.spin)];
  return (x, y) => [mx + (x - mx) * c - (y - my) * s, my + (x - mx) * s + (y - my) * c];
}

/** Points along a curve through three places, thick to thin. */
function limb([ax, ay, ar], [bx, by, br], [cx, cy, cr], count = 9) {
  return Array.from({ length: count }, (_, n) => {
    const f = n / (count - 1);
    const [p, q] = f < 0.5 ? [[ax, ay, ar], [bx, by, br]] : [[bx, by, br], [cx, cy, cr]];
    const g = f < 0.5 ? f * 2 : f * 2 - 1;
    return { x: lerp(p[0], q[0], g), y: lerp(p[1], q[1], g), r: lerp(p[2], q[2], g) };
  });
}

/** Knee of a leg from its root to its foot; bend 1 points it forward, -1 back. */
function knee(ax, ay, bx, by, bone, bend) {
  const [dx, dy] = [bx - ax, by - ay];
  const span = Math.hypot(dx, dy) || 1;
  const out = Math.sqrt(Math.max(0, bone * bone - (span * span) / 4)) * bend;
  return [(ax + bx) / 2 - (dy / span) * out, (ay + by) / 2 + (dx / span) * out];
}

const KNEE_LOW = 3;
function drawLeg(canvas, place, floor, { root, foot, bend, thick, far, turn = 0 }) {
  const [ax, ay] = place(...root), [bx, by] = place(foot[0], foot[1] + 3);
  const [kx, bent] = knee(ax, ay, bx, by, 8.2, bend);
  const ky = Math.max(foot[1] > -1.5 && ay > 0 ? KNEE_LOW : floor + 1, bent); // standing on the floor, it cannot go through it
  const shadow = far ? 0.2 : 0.04;
  const part = far ? PART.farLeg : PART.nearLeg;
  drawTube(canvas, limb([ax, ay, thick], [kx, ky, thick * 0.78], [bx, by, 2.7]), part, furShader(shadow));
  drawPaw(canvas, bx + 1.1, by - 0.2, far, turn);
}

function drawPaw(canvas, x, y, far = false, turn = 0) {
  const paw = turn ? { x, y, r: 3, ry: 3.8 } : { x, y, r: 3.9, ry: 3.1 };
  drawTube(canvas, [paw], far ? PART.farPaw : PART.paw, furShader(far ? 0.12 : -0.2, COAT.paw));
  for (const dx of [-0.4, 1.8]) {
    for (const dy of [-2.4, -1.4]) putDot(canvas, x + dx, y + dy, COAT.toe);
  }
}

function drawTail(canvas, pose, place) {
  const side = 1 - pose.front; // seen from the front her tail points away from us
  const [x0, y0] = [pose.hipX - pose.hipR * 0.72 * side, pose.hipY + pose.hipR * 0.35];
  const count = 15, piece = pose.tailLength / count;
  const spheres = [];
  let [x, y, angle] = [x0, y0, Math.PI - pose.tail];
  for (let n = 0; n < count; n++) {
    const [px, py] = place(x, Math.max(pose.tailFloor, y));
    spheres.push({ x: px, y: py, r: lerp(2.9, 2.1, n / (count - 1)) });
    angle -= pose.tailCurl / count + pose.tailWave * Math.sin((n / count) * 5) * 0.18;
    x += Math.cos(angle) * piece * side;
    y = Math.max(pose.tailFloor, y + Math.sin(angle) * piece);
  }
  drawTube(canvas, spheres, PART.tail, furShader(pose.tailFront > 0.5 ? -0.13 : -0.02));
}

function drawBody(canvas, pose, place) {
  const [hx, hy] = headAt(pose);
  const middle = [(pose.hipX + pose.chestX) / 2, (pose.hipY + pose.chestY) / 2 + pose.arch, pose.midR];
  const back = limb([pose.hipX, pose.hipY, pose.hipR], middle, [pose.chestX, pose.chestY, pose.chestR], 15);
  const neck = [0.2, 0.4, 0.55].map((f) => ({
    x: lerp(pose.chestX, hx, f), y: lerp(pose.chestY, hy, f), r: lerp(pose.chestR, 7, f),
  }));
  const spheres = [...back, ...neck].map((ball) => {
    const [x, y] = place(ball.x, ball.y);
    return { ...ball, x, y };
  });
  const breathing = spheres.map((ball) => ({ ...ball, r: ball.r + 0.35 * pose.breath }));
  drawTube(canvas, breathing, PART.body, furShader());
}

/** The few white hairs on her chest: W is white, o a single hair with black ones around it. */
const TUFT = [
  '..oo...',
  '.oWWWo.',
  'oWWWWo.',
  '.WWWWW.',
  '.oWWoWo',
  'o.oW.o.',
  '...o..o',
];

/** Drawn only where nothing covers her body. */
function drawTuft(canvas, pose, place) {
  const [px, py] = place(pose.chestX + pose.chestR * pose.patchX, pose.chestY + pose.patchY);
  TUFT.forEach((row, n) => [...row].forEach((hair, x) => {
    const at = dotAt(canvas, px + x - 3, py + 3 - n);
    if (hair !== '.' && at >= 0 && canvas.part[at] === PART.body) canvas.color[at] = COAT.tuft[hair];
  }));
}

export function headAt(pose) {
  return [pose.chestX + pose.headX, pose.chestY + pose.headY];
}

/** Functions that place points of the head and of the face on the canvas. */
function headFrame(pose, place) {
  const [hx, hy] = place(...headAt(pose));
  const roll = pose.roll + pose.spin;
  const [cr, sr, cy, sy] = [Math.cos(roll), Math.sin(roll), Math.cos(pose.yaw), Math.sin(pose.yaw)];
  const onHead = (x, y) => [hx + x * cr - y * sr, hy + x * sr + y * cr];
  const onFace = (x, y) => {
    const v = y + pose.nod;
    const z = Math.sqrt(Math.max(0, 1 - x * x - v * v));
    return onHead((x * cy + z * sy) * HEAD_RX, v * HEAD_RY);
  };
  return { hx, hy, roll, cr, sr, cy, sy, onHead, onFace };
}

function drawEars(canvas, pose, frame) {
  for (const side of [-1, 1]) {
    const back = pose.ears, twitch = side > 0 ? pose.twitchR : pose.twitchL;
    const middle = side * 0.5 * frame.cy + 0.12 * frame.sy;
    const tip = [middle + side * (0.24 + 0.34 * back) + twitch, 1.3 - 0.52 * back];
    const corners = [[middle - side * 0.32, 0.5], [middle + side * 0.29, 0.22], tip]
      .map(([x, y]) => frame.onHead(x * HEAD_UNIT, y * HEAD_UNIT));
    const fur = furShader(-0.06);
    drawTriangle(canvas, ...corners, PART.ear, () => fur(side * 0.5, 0.5, 0.7, 6, side * 3));
    drawTriangle(canvas, ...corners, PART.ear, (inside) => (inside > 0.12 ? COAT.innerEar : 0) || fur(side * 0.5, 0.5, 0.7, 6, side * 3));
  }
}

function drawHead(canvas, pose, frame) {
  const fur = furShader();
  const face = 0.8 * frame.sy;
  const [r, ry] = [Math.hypot(HEAD_RX * frame.cr, HEAD_RY * frame.sr), Math.hypot(HEAD_RX * frame.sr, HEAD_RY * frame.cr)]; // it is a little wider than high, also when it is turned
  drawTube(canvas, [{ x: frame.hx, y: frame.hy, r, ry }], PART.head, (nx, ny, nz) => {
    const [x, y] = [nx * frame.cr + ny * frame.sr, ny * frame.cr - nx * frame.sr];
    const around = Math.atan2(y + 0.25, x - face);
    return fur(nx, ny, nz, 16 * Math.hypot(nx, ny), 0.55 * 16 * around);
  });
}

/**
 * Collects dots around a middle point and stamps them turned by the head's roll. Small tilts stay
 * level, so the face keeps its crisp dots; large ones look every dot up backwards and leave no holes.
 */
function stamp(canvas, frame, cx, cy, reach, paint) {
  const tilted = Math.abs(frame.roll) > TILTED;
  const dots = new Map();
  paint((x, y, color) => dots.set(y * 64 + x, color));
  if (!tilted) {
    for (const [key, color] of dots) {
      const x = ((key + 32) & 63) - 32;
      putDot(canvas, Math.round(cx) + x + 0.01, Math.round(cy) + (key - x) / 64 + 0.01, color);
    }
    return;
  }
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) {
      const sx = Math.round(x * frame.cr + y * frame.sr), sy = Math.round(y * frame.cr - x * frame.sr);
      const color = dots.get(sy * 64 + sx);
      if (color) putDot(canvas, Math.round(cx) + x + 0.01, Math.round(cy) + y + 0.01, color);
    }
  }
}

const TILTED = 0.45;
const CLOSED = {
  asleep: [[-4, 1], [-3, 0], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, 0], [3, 1]],
  joy: [[-4, -1], [-3, 0], [-2, 1], [-1, 2], [0, 2], [1, 1], [2, 0], [3, -1]],
};

function drawEyes(canvas, pose, frame) {
  const level = frame.onFace(0, 0.14);
  const apart = Math.max(EYE / 2 + 1, Math.round(0.43 * HEAD_RX * frame.cy));
  const room = Math.max(1, Math.floor(HEAD_RX) - apart - EYE / 2 - 1);
  const tilted = Math.abs(frame.roll) > TILTED;
  const [c, s] = tilted ? [frame.cr, frame.sr] : [1, 0];
  const along = (level[0] - frame.hx) * c + (level[1] - frame.hy) * s, back = tilted ? clamp(along, -room, room) - along : 0; // both eyes stay inside her head
  const middle = tilted ? level[0] + back * c : clamp(level[0], frame.hx - room, frame.hx + room);
  for (const side of [-1, 1]) {
    const [ex, ey] = [middle + side * apart * c, level[1] + (back + side * apart) * s];
    const shut = side > 0 ? Math.max(pose.lid, pose.wink) : pose.lid;
    if (tilted && (pose.joy > 0.5 || shut >= 0.95)) drawLidLine(canvas, pose.joy > 0.5 ? CLOSED.joy : CLOSED.asleep, [ex, ey], [c, s]);
    else stamp(canvas, frame, ex, ey, 7, (put) => drawEye(put, pose, side, shut));
  }
  return middle;
}

/** A closed eye on a turned head: one smooth line, because turned dots would make a zigzag. */
function drawLidLine(canvas, dots, [ex, ey], [c, s]) {
  const line = dots.map(([x, y]) => [ex + (x + 0.5) * c - y * s, ey + (x + 0.5) * s + y * c]), inHead = (part) => part === PART.head;
  line.slice(1).forEach(([x, y], n) => drawLine(canvas, ...line[n], x, y, COAT.lid, inHead));
}

function drawEye(put, pose, side, shut) {
  if (pose.joy > 0.5 || shut >= 0.95) {
    for (const [x, y] of pose.joy > 0.5 ? CLOSED.joy : CLOSED.asleep) {
      put(x, y, COAT.lid);
      if (pose.joy > 0.5) put(x, y - 1, COAT.lid);
    }
    return;
  }
  const look = { gazeX: pose.gazeX - side * pose.cross, gazeY: pose.gazeY, near: pose.near, lid: shut };
  for (const [x, y, color] of eyeDots(look)) put(x - EYE / 2, y - EYE / 2, color);
}

function drawMuzzle(canvas, pose, frame, middle) {
  const spot = frame.onFace(0, -0.24);
  const nx = Math.abs(frame.roll) > TILTED ? spot[0] : middle;
  stamp(canvas, frame, nx, spot[1], 11, (put) => drawNoseAndMouth(put, pose));
}

function drawNoseAndMouth(put, pose) {
  if (pose.mouth > 0.12) drawOpenMouth(put, pose.mouth);
  for (let drop = 0; drop <= 2; drop++) {
    for (let x = drop - 2; x <= 2 - drop; x++) put(x, -drop, drop === 2 ? COAT.noseShade : COAT.nose);
  }
  if (pose.mouth <= 0.12) {
    for (const side of [-1, 1]) {
      for (const [x, y] of [[0, 3], [1, 4], [2, 4], [3, 3]]) put(side * x, -y, COAT.mouth);
    }
  }
  if (pose.tongue > 0.3) {
    const long = Math.round(1 + 2 * pose.tongue);
    for (let y = 0; y < long; y++) for (const x of [-1, 0, 1]) put(x, -5 - y, COAT.tongue);
  }
}

function drawOpenMouth(put, open) {
  const [wide, tall] = [1.6 + 2 * open, 1 + 6.5 * open];
  for (let y = 0; y <= tall; y++) {
    const half = wide * Math.sqrt(Math.max(0, 1 - ((y - tall * 0.45) / (tall * 0.62)) ** 2));
    for (let x = -Math.round(half); x <= Math.round(half); x++) {
      put(x, -3 - y, y > tall * 0.55 && Math.abs(x) < half - 0.4 ? COAT.tongue : COAT.mouthInside);
    }
  }
  if (open > 0.4) for (const x of [-2, 2]) put(x, -4, COAT.fang);
}

function drawWhiskers(canvas, pose, frame) {
  const outside = (part) => part === 0, floor = pose.tailFloor > 0 ? 1 : -Infinity;
  for (const side of [-1, 1]) {
    for (const n of [0, 1]) {
      const droop = 0.12 * side * (n ? -1 : 1) + pose.whiskers * side;
      const from = frame.onHead(side * HEAD_RX * 0.98, -2 - 3.4 * n + pose.nod * 6);
      const to = frame.onHead(side * (HEAD_RX + 9.5), -1.5 - 5 * n + pose.nod * 6 + side * droop * 8);
      if (from[1] <= floor) continue;
      const f = to[1] < floor ? (from[1] - floor) / (from[1] - to[1]) : 1; // whiskers end at the floor
      drawLine(canvas, ...from, lerp(from[0], to[0], f), lerp(from[1], to[1], f), COAT.whisker, outside);
    }
  }
}

function legsOf(pose) {
  const front = [pose.chestX - 0.5, pose.chestY - 2.5], hind = [pose.hipX + 0.5, pose.hipY - 1];
  return {
    farHind: { root: [hind[0] + 2.5, hind[1]], foot: [pose.fhX, pose.fhY], bend: 1, thick: 4.6, far: true, show: pose.hindLegs },
    farFront: { root: [front[0] + 2.5, front[1]], foot: [pose.ffX, pose.ffY], bend: -1, thick: 3.6, far: true, show: pose.frontLegs },
    nearHind: { root: hind, foot: [pose.nhX, pose.nhY], bend: 1, thick: 5.6, far: false, show: pose.hindLegs },
    nearFront: { root: front, foot: [pose.nfX, pose.nfY], bend: -1, thick: 3.9, far: false, show: pose.frontLegs },
  };
}

/** Draws Mikica in the given pose, facing right. */
export function drawCat(canvas, pose) {
  clearCanvas(canvas);
  const place = turner(pose);
  const legs = legsOf(pose);
  const leg = (name) => legs[name].show > 0.5 && drawLeg(canvas, place, pose.tailFloor, legs[name]);
  if (pose.tailFront <= 0.5) drawTail(canvas, pose, place);
  leg('farHind');
  leg('farFront');
  drawBody(canvas, pose, place);
  drawTuft(canvas, pose, place);
  // pawsUp 1 brings the front paw before her face, 2 the hind one.
  const [frontUp, hindUp] = [pose.pawsUp > 0.5 && pose.pawsUp < 1.5, pose.pawsUp >= 1.5];
  if (!hindUp) leg('nearHind');
  if (!frontUp) leg('nearFront');
  if (pose.tailFront > 0.5) drawTail(canvas, pose, place);
  const frame = headFrame(pose, place);
  drawEars(canvas, pose, frame);
  drawHead(canvas, pose, frame);
  if (hindUp) leg('nearHind');
  if (frontUp) leg('nearFront');
  for (const [show, x] of [[pose.peekL, pose.peekX - 5], [pose.peekR, pose.peekX + 4]]) {
    if (show > 0.5) drawPaw(canvas, ...place(x, 3));
  }
  outline(canvas, {
    rim: COAT.rim, seam: COAT.seam, edge: COAT.edge,
    seamed: (mine) => SEAMED.has(mine),
    rimmed: () => true,
  });
  const middle = drawEyes(canvas, pose, frame);
  drawMuzzle(canvas, pose, frame, middle);
  drawWhiskers(canvas, pose, frame);
  return canvas;
}
