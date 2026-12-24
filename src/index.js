import { nextDelay, step } from './game.js';
import { createScene } from './scene.js';
import { createState, LOUDNESS, writeSaved } from './state.js';
import { headAtPoint } from './touch.js';
import { menuOf, panelOf } from './menu.js';
import { NOTES } from './words.js';
import { FLOOR, readWorld } from './world.js';
import { IN_AIR } from './catalog.js';
import { onWindow } from './joints.js';

const VOICE = /^(meow|chirp|mrrp)/, VOICE_LOUD = 0.75, PURR_LOUD = 0.4, WHILE_TYPING = 0.4;
const VARIANTS = { munch: 3, crunch: 3, lap: 3, claw: 2, chirp: 2, mrrp: 2 }; // recorded several times, so that it never sounds like a loop

/** How loud she may be now: her voice and all other sounds have settings of their own, and while somebody types she is quieter. */
function loudness({ settings, cursor }, { away }) {
  const voice = settings.mute || settings.voice === 'off' ? 0 : VOICE_LOUD, other = settings.mute ? 0 : LOUDNESS[settings.fx], quiet = away < 4 && cursor.still > 6 ? WHILE_TYPING : 1;
  return { of: (name) => (VOICE.test(name) ? voice : other * quiet), purr: other * PURR_LOUD };
}

/** Notes somebody wrote, one per entry; empty lines and lines starting with # do not count. */
function readNotes(notes) {
  if (!Array.isArray(notes)) return [];
  return notes.filter((note) => typeof note === 'string').map((note) => note.trim().slice(0, 400)).filter((note) => note && !note.startsWith('#'));
}

/**
 * The one object a host talks to. The Mac app and the browser preview both use exactly this:
 *   const cat = Mikica.create({ world, saved, now, lang, seed, notes });
 *   const { sprites, sounds, purr, card, delay } = cat.tick(world, dt);
 */
export function create(options = {}) {
  const world = readWorld(options.world);
  const scene = createScene();
  const seed = Number.isFinite(options.seed) ? options.seed : 1;
  const lang = options.saved ? undefined : options.lang === 'sl' ? 'sl' : 'en';
  let state = createState({ seed, saved: options.saved, now: options.now, lang, world });
  let events = [];
  let own = readNotes(options.notes), heard = 0;
  const variant = (name) => (VARIANTS[name] ? `${name}${1 + (heard++ % VARIANTS[name])}` : name);
  const notesNow = () => (own.length ? own : NOTES[state.settings.lang]);

  return {
    tick(rawWorld, dt) {
      const time = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.5) : 0.033;
      const waiting = events;
      events = [];
      const seen = readWorld(rawWorld);
      state = step({ ...state, notes: notesNow() }, seen, waiting, time);
      const loud = loudness(state, seen), head = headAtPoint(state), sprites = scene.sprites(state);
      return {
        sprites,
        sounds: state.sounds.filter(({ name }) => loud.of(name) > 0).map(({ name, volume }) => ({ name: variant(name), volume: volume * loud.of(name) })),
        purr: state.cat.motion.startsWith('purr') || state.cat.motion === 'bellyRub' ? loud.purr : 0, // how loud she purrs now
        card: state.card ? { text: state.card.text, x: head.x, y: head.y - 24 * sprites[0].scale } : null,
        resting: state.cat.on === FLOOR && state.props.every(({ on, tie }) => on === null || on === FLOOR || (on === IN_AIR && !onWindow(tie))), // nothing depends on the windows
        cursor: state.stolen, // where she holds the cursor, or null
        delay: nextDelay(state),
      };
    },
    pixels: (art) => scene.pixels(art),
    /** Size of a picture for the panel: {w, h}; its dots come from pixels. */
    picture: (art) => scene.measure(art),
    /** Id and box of what can be touched at a point, or null. */
    hit(x, y) {
      const found = scene.hit(x, y);
      return found ? { id: found.id.split(':')[0], x: found.x, y: found.y, w: found.w * found.scale, h: found.h * found.scale } : null;
    },
    press(x, y) { events = [...events, { type: 'down', x, y, target: this.hit(x, y)?.id ?? null }]; },
    release() { events = [...events, { type: 'up' }]; },
    /** Pulls something out of the panel: it hangs on the cursor until release. */
    take(id, x, y) { events = [...events, { type: 'take', id: String(id), x, y }]; },
    choose(id) { events = [...events, { type: 'choose', id: String(id) }]; },
    menu: () => menuOf(state),
    panel: () => panelOf(state),
    notes: () => [...notesNow()],
    setNotes(notes) { own = readNotes(notes); },
    save: (now) => writeSaved(state, now),
    status: () => ({ doing: state.doing, step: state.plan[0]?.do ?? null, motion: state.cat.motion, x: state.cat.x, y: state.cat.y, on: state.cat.on, needs: { ...state.needs }, props: state.props.map(({ kind }) => kind), things: state.props.map(({ kind, x, y, on }) => ({ kind, x, y, on })) }),
  };
}
