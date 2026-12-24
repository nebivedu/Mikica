import test from 'node:test';
import assert from 'node:assert/strict';
import { choose, desk, FLOOR_Y, live, placed } from './help.mjs';

const hand = (above, wave = 25) => (now, n) => desk({ away: 0, cursor: { x: 700 + wave * Math.sin(n / 23), y: FLOOR_Y - above } });
const play = (seed, above, seconds, each) => live(placed({ x: 500 }, seed), seconds, { world: hand(above), events: choose('play.feather'), each });
const PAW = { x: 15 * 1.5, y: 0 };

test('she catches a feather that is held high, and hangs from it for a moment', () => {
  for (const above of [150, 220, 300]) {
    let [leaps, hangs, longest, hung, before] = [0, 0, 0, 0, null];
    for (const seed of [1, 2, 3, 4]) {
      play(seed, above, 40, (now) => {
        if (now.cat.on === null && before?.cat.on) leaps++;
        if (now.cat.clasp && !before?.cat.clasp) { hangs++; hung = 0; }
        if (now.cat.clasp) { hung += 1 / 30; longest = Math.max(longest, hung); }
        before = now;
      });
    }
    assert.ok(leaps >= 8 && hangs >= leaps * 0.5, `${above} points up: ${hangs} of ${leaps}`);
    assert.ok(longest > 0.5 && longest < 2.5, `she hung for ${longest} s`);
  }
});

test('while she hangs from it her paws are at the feather, and then she lands and is proud', () => {
  let [off, fun] = [0, 0], landed = false;
  const end = play(2, 220, 30, (now) => {
    const feather = now.props[0];
    if (now.cat.clasp) { off = Math.max(off, Math.abs(feather.x - now.cat.x - now.cat.facing * PAW.x), Math.abs(feather.y - now.cat.y)); fun = Math.max(fun, now.needs.fun); }
    if (fun && now.cat.on === 'floor') landed = true;
  });
  assert.ok(landed && off < 9, `her paws are up to ${off.toFixed(1)} points away`);
  assert.ok(end.needs.fun > 0.6);
});

test('nothing about her jumps when she grabs it or lets go', () => {
  let before = null, worst = 0;
  const middle = (now) => ({ x: now.cat.x + now.pose.chestX * 1.5 * now.cat.facing, y: now.cat.y - now.pose.chestY * 1.5 });
  play(3, 220, 40, (now) => {
    if (before && Boolean(now.cat.clasp) !== Boolean(before.cat.clasp)) worst = Math.max(worst, Math.hypot(middle(now).x - middle(before).x, middle(now).y - middle(before).y));
    before = now;
  });
  assert.ok(worst > 0 && worst < 40, `her chest moves ${worst.toFixed(1)} points in one picture`);
});

test('she lets go when it is pulled away, put away or she is picked up', () => {
  const caught = live(placed({ x: 500 }, 2), 40, { world: hand(220), events: choose('play.feather'), until: (now) => now.cat.clasp });
  const pulled = live(caught, 0.5, { world: (now, n) => desk({ away: 0, cursor: { x: 700 + n * 90, y: 400 } }) });
  assert.equal(pulled.cat.clasp, null);
  const gone = live(caught, 2, { world: desk(), events: choose('play.feather') });
  assert.deepEqual([gone.cat.clasp, gone.cat.on, gone.props.length], [null, 'floor', 0]);
});

test('far above her reach she only begs for it', () => {
  const leaps = []; play(1, 560, 20, (now) => { if (now.cat.on === null) leaps.push(now); });
  assert.equal(leaps.length, 0);
});

test('she lets go of a feather that is carried off the screen', () => {
  const world = (x) => desk({ away: 0, cursor: { x, y: FLOOR_Y - 220 } }), caught = live(placed({ x: 1200 }, 2), 40, { world: () => world(1350), events: choose('play.feather'), until: (now) => now.cat.clasp });
  let [x, far] = [1350, 0];
  live(caught, 3, { world: () => world(x = Math.min(1900, x + 14)), each: (now) => { far = Math.max(far, now.cat.x); } });
  assert.ok(far <= 1440, `she was at ${far}`);
});
