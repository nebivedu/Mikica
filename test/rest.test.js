import test from 'node:test';
import assert from 'node:assert/strict';
import { nextDelay, step } from '../src/game.js';
import { desk, box, choose, live, placed } from './help.mjs';

const world = desk({ windows: [box({ y: 450 })], cursor: { x: 1300, y: 200 }, away: 30 });
const HOUR = 1500; // seconds, long enough for several ideas and naps
const isAsleep = ({ cat }) => cat.motion === 'sleep';
/** Shares of the time that she sleeps and that she is on the thing. */
function hourWith(kind, seed) {
  let [asleep, there, now, events] = [0, 0, placed({}, seed), choose(`place.${kind}`)];
  for (let time = 0, dt = 0; time < HOUR; time += dt) { // at the pace of the app: fewer pictures while she sleeps
    dt = nextDelay(now);
    now = step(now, world, events, dt);
    events = [];
    if (isAsleep(now)) asleep += dt;
    const thing = now.props.find((prop) => prop.kind === kind);
    if (thing && now.cat.on !== null && Math.abs(now.cat.x - thing.x) < 40) there += dt;
  }
  return { asleep: asleep / HOUR, there: there / HOUR };
}

for (const kind of ['towel', 'cushion']) {
  test(`with her ${kind} out she likes to be on it, but is awake most of the time`, () => {
    const hours = [1, 2, 3].map((seed) => hourWith(kind, seed)), mean = (of) => hours.reduce((sum, hour) => sum + hour[of], 0) / hours.length;
    assert.ok(mean('asleep') < 0.45, `asleep ${JSON.stringify(hours)}`);
    assert.ok(mean('there') > 0.12, `there ${JSON.stringify(hours)}`);
  });
}

test('rested she kneads and lies on her towel without falling asleep, tired she sleeps on it', () => {
  const run = (energy) => { let slept = 0; live({ ...placed({ x: 760 }), needs: { food: 0.9, energy, fun: 0.7, love: 0.7 } }, 150, { world, events: choose('place.towel'), each: (now) => { if (isAsleep(now) && now.doing === 'towel') slept++; } }); return slept / 30; };
  assert.ok(run(0.2) > 50, `tired she slept ${run(0.2)} s`);
  assert.ok(run(0.95) === 0, `rested she slept ${run(0.95)} s`);
});

test('asked to sleep she still goes to her towel and sleeps there', () => {
  const out = live(placed({ x: 760 }), 20, { world, events: choose('place.towel') });
  const asleep = live(out, 60, { world, events: choose('ask.sleep'), until: isAsleep }), towel = asleep.props.find(({ kind }) => kind === 'towel');
  assert.ok(Math.abs(asleep.cat.x - towel.x) < 30);
});
