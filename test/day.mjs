import assert from 'node:assert/strict';
import { step } from '../src/game.js';
import { readWorld } from '../src/world.js';
import { createState } from '../src/state.js';
import { ACTS, EFFECTS } from '../src/acts.js';
import { MOVES } from '../src/moves.js';

const MENU = ['feed.fish', 'play.yarn', 'play.box', 'feed.kibble', 'play.catnip', 'play.butterfly', 'decor.parcel', 'place.tree', 'ask.zoomies', 'ask.gift', 'place.towel', 'decor.plant', 'place.cushion', 'decor.fishbowl', 'play.mouse', 'feed.water', 'clear.play', 'away.box', 'undo', 'size.large', 'size.small'];
const KINDS = new Set([...Object.keys(MOVES), ...Object.keys(ACTS)]);

/** Two hours of life with windows, toys, food and a user who comes and goes; checks every single step. */
export function liveTwoHours(seed) {
  const done = new Set(), motions = new Set();
  const desk = (minute, n) => readWorld({
    w: 1440, h: 900, floor: 830, top: 25, hour: 9 + n / 36000,
    windows: minute % 7 < 5 ? [{ id: 'w', x: 200 + (minute % 3) * 40, y: 380, w: 700, h: 300 }] : [],
    cursor: { x: 700 + (minute % 9) * 60, y: 500 }, away: minute % 12 === 11 ? 700 : minute % 2 ? 1 : 30,
  });
  let state = createState({ seed, world: desk(0, 0), notes: ['one'] });
  for (let n = 0; n < 2 * 3600 * 10; n++) {
    const events = n % 3000 === 1500 ? [{ type: 'choose', id: MENU[Math.floor(n / 3000) % MENU.length] }] : [];
    state = step(state, desk(Math.floor(n / 600), n), events, 0.1);
    assert.ok(Number.isFinite(state.cat.x + state.cat.y + state.pose.headX), `broken at ${n}`);
    assert.ok(state.plan.every((item) => KINDS.has(item.do) && (item.do !== 'effect' || EFFECTS[item.what])));
    assert.ok(state.props.length < 24 && state.bits.length <= 24);
    done.add(state.doing);
    motions.add(state.cat.motion);
  }
  return { done, motions };
}
