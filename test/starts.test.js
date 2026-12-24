import test from 'node:test';
import assert from 'node:assert/strict';
import { FAST, LIVELY, nextDelay, step } from '../src/game.js';
import { MOVES } from '../src/moves.js';
import { stay } from '../src/plans.js';
import { addProp, setProp } from '../src/state.js';
import { box, choose, desk, doing, live, placed } from './help.mjs';

const JOINTS = ['headX', 'headY', 'nfX', 'nfY', 'ffX', 'ffY', 'nhX', 'nhY', 'fhX', 'fhY'];
const farthest = (a, b) => Math.max(...JOINTS.map((key) => Math.abs(a.pose[key] - b.pose[key])));
/** Lives with the pauses the app really makes between two pictures. */
function atItsPace(state, seconds, world, each) {
  let now = state;
  for (let t = 0; t < seconds;) { const dt = nextDelay(now), next = step(now, world, [], dt); each(next, now, dt); now = next; t += dt; }
  return now;
}

test('after a long pause every movement begins at its first picture', () => {
  for (const motion of ['yawn', 'bow', 'stretch', 'roll', 'scratch', 'shake', 'flop', 'front', 'belly', 'kick', 'groomLeg']) {
    const asleep = live(doing(placed({ motion: 'sleep' }), stay('sleep', 60)), 3), woken = step({ ...asleep, plan: [stay(motion, 4)], stepT: 0 }, desk(), [], 0.25);
    assert.equal(woken.cat.motion, motion);
    assert.ok(woken.cat.motionT <= LIVELY + 1e-9, `${motion} begins at ${woken.cat.motionT} s`);
    assert.ok(farthest(woken, asleep) < 8, `${motion}: something jumps ${farthest(woken, asleep).toFixed(1)} dots`);
  }
});

test('the first pictures of a movement follow each other quickly, also when it begins slowly', () => {
  const world = desk({ cursor: { x: 1300, y: 200 } }), resting = live(doing(placed({ motion: 'loaf' }), stay('loaf', 60)), 5, { world });
  assert.ok(nextDelay(resting) > 0.08, 'she rests, so there is time');
  const begun = step({ ...resting, plan: [stay('yawn', 2)], stepT: 0 }, world, [], 0.12);
  assert.ok(nextDelay(begun) <= LIVELY + 1e-9);
});

test('at the pace of the app nothing about her jumps when she starts something new', () => {
  const world = desk({ windows: [box()] });
  for (const seed of [1, 2]) {
    let [changes, jumps] = [0, 0];
    atItsPace(placed({}, seed), 500, world, (next, now) => {
      if (next.cat.motion === now.cat.motion || next.cat.motion === 'hang' || now.cat.motion === 'hang' || next.cat.on === null || now.cat.wall) return; // on an edge she is counted from the edge
      changes++;
      if (farthest(next, now) > 6) jumps++;
    });
    assert.ok(changes > 25 && jumps <= changes * 0.02, `${jumps} of ${changes} jump`);
  }
});

test('turning around is always seen, never done in one picture', () => {
  const sitting = live(doing(placed({ facing: -1 }), stay('sit', 60)), 3), turned = step({ ...sitting, plan: [stay('sit', 60, { face: 'cursor' })] }, desk({ cursor: { x: 1200, y: 300 } }), [], 0.125);
  assert.ok(turned.cat.facing === 1 && turned.turn < 0, `she is already at ${turned.turn}`);
});

test('she sleeps on calmly while a butterfly is about, and what hangs still from the cursor costs nothing', () => {
  const world = desk({ cursor: { x: 1300, y: 200 } }), asleep = live(doing(placed({ motion: 'sleep' }), stay('sleep', 600)), 4, { world });
  const visited = live(addProp(asleep, 'butterfly', 400, 400), 3, { world });
  assert.ok(nextDelay(visited) >= 1 / 21, `the next picture comes after ${nextDelay(visited)}`);
  const lit = live(doing(live(placed(), 0.1, { world, events: choose('play.laser') }), stay('loaf', 60)), 4, { world });
  assert.ok(nextDelay(lit) >= LIVELY - 1e-9, `with a laser that rests: ${nextDelay(lit)}`);
  const falling = setProp(addProp(asleep, 'yarn', 400, 400), 'yarn-0', { on: null });
  assert.equal(nextDelay({ ...falling, props: falling.props.map((prop) => ({ ...prop, on: null, vy: 300 })) }), FAST);
  assert.ok(MOVES.stay);
});
