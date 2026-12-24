import assert from 'node:assert/strict';
import { create } from '../src/index.js';
import { createDice } from '../src/rng.js';

const PICKS = ['feed.fish', 'feed.chicken', 'feed.shrimp', 'feed.kibble', 'feed.churu', 'feed.water', 'play.yarn', 'play.mouse', 'play.laser', 'play.feather', 'play.butterfly', 'play.box', 'place.towel', 'play.catnip', 'place.cushion', 'place.tree', 'place.post', 'place.tower', 'place.house', 'place.steps', 'climb.shelf', 'climb.bridge', 'climb.scratcher', 'climb.hammock', 'climb.shelf', 'place.tunnel', 'place.hoop', 'ask.course', 'decor.plant', 'decor.fishbowl', 'decor.books', 'decor.parcel', 'clear.decor', 'clear.all', 'clear.climb', 'undo', 'away.shelf', 'away.towel', 'away.house', 'away.scratcher', 'away.feather', 'met', 'grab',
  'ask.come', 'ask.sit', 'ask.sleep', 'ask.belly', 'ask.zoomies', 'ask.speak', 'ask.gift', 'note', 'clear.feed', 'undo', 'size.small', 'size.medium', 'size.large', 'voice.off', 'voice.chatty', 'lang.sl', 'lang.en'];

/** Everything at once and at random: clicks, drags, menus, windows that come and go, screens that change, uneven time. */
export function chaos(seed, moments) {
  const dice = createDice(seed);
  let world = { w: 1440, h: 900, floor: 830, top: 25, cursor: { x: 700, y: 500 }, away: 1, hour: 12, windows: [] };
  let cat = create({ world, seed }), lost = 0, pressed = false;
  for (let n = 0; n < moments; n++) {
    if (dice.chance(0.004)) world = { ...world, ...dice.pick([{ w: 1440, h: 900, floor: 830 }, { w: 1024, h: 640, floor: 640 }, { w: 2560, h: 1440, floor: 1370 }]) };
    if (dice.chance(0.01)) world = { ...world, windows: Array.from({ length: Math.floor(dice.between(0, 4)) }, (_, id) => ({ id, x: dice.between(-200, 1200), y: dice.between(0, 800), w: dice.between(50, 1400), h: dice.between(40, 700) })) };
    if (dice.chance(0.004)) { const away = dice.between(0, 4); world = { ...world, windows: world.windows.map((box) => (Math.abs(box.id - away) < 0.7 ? { ...box, x: 14, y: dice.between(100, 800), w: 104, h: 90 } : box)) }; } // into the Dock, or aside in Stage Manager
    if (dice.chance(0.3)) {
      const { x, y } = cat.status();
      const aim = dice.chance(0.5) ? { x: x + dice.between(-40, 40), y: y - dice.between(0, 80) } : { x: dice.between(0, world.w), y: dice.between(0, world.h) };
      world = { ...world, cursor: aim, away: 0 };
    }
    if (dice.chance(0.03)) { if (pressed) cat.release(); else cat.press(world.cursor.x, world.cursor.y); pressed = !pressed; }
    if (dice.chance(0.006)) cat.choose(dice.pick(PICKS));
    if (!pressed && dice.chance(0.003)) { cat.take(dice.pick(PICKS), world.cursor.x, world.cursor.y); pressed = true; }
    world = { ...world, pressed, tug: dice.chance(0.1) ? dice.between(0, 300) : 0 };
    if (dice.chance(0.0005)) cat = create({ world, seed: n, saved: cat.save(n), now: n + dice.between(0, 1e6) });
    if (dice.chance(0.002)) world = { ...world, away: dice.between(0, 2000), hour: dice.between(0, 24) };
    const frame = cat.tick(world, dice.chance(0.02) ? 0.5 : dice.between(0.01, 0.25));
    const { x, y } = cat.status();
    assert.ok(frame.delay > 0 && frame.delay <= 0.5);
    for (const sprite of frame.sprites) {
      if (!Number.isFinite(sprite.x + sprite.y + sprite.opacity) || !cat.pixels(sprite.art)) assert.fail(`${seed}/${n}: ${JSON.stringify(sprite)}`);
    }
    if (frame.cursor && !Number.isFinite(frame.cursor.x + frame.cursor.y)) assert.fail(`${seed}/${n}: the cursor is nowhere`);
    if (frame.sprites.length >= 110) assert.fail(`${seed}/${n}: ${frame.sprites.length} sprites`);
    lost = x < -20 || x > world.w + 20 || y > world.floor + 5 ? lost + 1 : 0;
    if (lost >= 600) assert.fail(`${seed}/${n}: she is lost at ${Math.round(x)}, ${Math.round(y)} doing ${cat.status().doing}`);
  }
}
