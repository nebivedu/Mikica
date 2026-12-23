import { nextDelay, step } from './game.js';
import { createScene } from './scene.js';
import { createState, writeSaved } from './state.js';
import { headAtPoint } from './touch.js';
import { menuOf, panelOf } from './menu.js';
import { NOTES } from './words.js';
import { FLOOR, readWorld } from './world.js';

const LOUDNESS = { off: 0, quiet: 0.45, normal: 0.7, chatty: 0.8 };

/** Notes somebody wrote, one per entry; empty lines and lines starting with # do not count. */
function readNotes(notes) {
  if (!Array.isArray(notes)) return [];
  return notes.filter((note) => typeof note === 'string').map((note) => note.trim().slice(0, 400)).filter((note) => note && !note.startsWith('#'));
}

/**
 * The one object a host talks to. The Mac app and the browser preview both use exactly this:
 *   const cat = Mikica.create({ world, saved, now, lang, seed, notes });
 *   const { sprites, sounds, purring, card, delay } = cat.tick(world, dt);
 */
export function create(options = {}) {
  const world = readWorld(options.world);
  const scene = createScene();
  const seed = Number.isFinite(options.seed) ? options.seed : 1;
  const lang = options.saved ? undefined : options.lang === 'sl' ? 'sl' : 'en';
  let state = createState({ seed, saved: options.saved, now: options.now, lang, world });
  let events = [];
  let own = readNotes(options.notes);
  const notesNow = () => (own.length ? own : NOTES[state.settings.lang]);

  return {
    tick(rawWorld, dt) {
      const time = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.5) : 0.033;
      const waiting = events;
      events = [];
      state = step({ ...state, notes: notesNow() }, readWorld(rawWorld), waiting, time);
      const loud = LOUDNESS[state.settings.voice], head = headAtPoint(state), sprites = scene.sprites(state);
      return {
        sprites,
        sounds: loud ? state.sounds.map(({ name, volume }) => ({ name, volume: volume * loud })) : [],
        purring: loud > 0 && (state.cat.motion.startsWith('purr') || state.cat.motion === 'bellyRub'),
        card: state.card ? { text: state.card.text, x: head.x, y: head.y - 24 * sprites[0].scale } : null,
        resting: state.cat.on === FLOOR && state.props.every((prop) => prop.on === null || prop.on === FLOOR), // nothing depends on the windows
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
    status: () => ({ doing: state.doing, motion: state.cat.motion, x: state.cat.x, y: state.cat.y, on: state.cat.on, needs: { ...state.needs }, props: state.props.map(({ kind }) => kind), things: state.props.map(({ kind, x, y, on }) => ({ kind, x, y, on })) }),
  };
}
