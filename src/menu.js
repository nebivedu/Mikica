import { CATALOG } from './catalog.js';
import { moodOf } from './needs.js';
import { HELD } from './plans.js';
import { binOf, countOf } from './tidy.js';
import { WORDS } from './words.js';

const NAME = 'Mikica';
const NEEDS = ['food', 'energy', 'fun', 'love'];
const TOGGLES = ['box', 'towel'];
const LINE = { separator: true };
const LANGUAGES = [['en', 'English'], ['sl', 'Slovenščina']];

const moodNow = ({ cat, needs, clock, stuffedUntil }) => (cat.motion === 'sleep' || cat.motion === 'purrSleep' ? 'asleep' : clock < stuffedUntil ? 'stuffed' : moodOf(needs));
const itemsOf = (state, group) => CATALOG[group].map((name) => ({
  id: `${group}.${name}`, title: WORDS[state.settings.lang][name], checked: TOGGLES.includes(name) && state.props.some((prop) => prop.kind === name),
}));
const choices = (state, name, all) => all.map((id) => ({ id: `${name}.${id}`, title: WORDS[state.settings.lang][id], checked: state.settings[name] === id }));

const settingsOf = (state) => [
  { name: 'size', items: choices(state, 'size', ['small', 'medium', 'large']) },
  { name: 'voice', items: choices(state, 'voice', ['off', 'quiet', 'normal', 'chatty']) },
  { name: 'fx', items: choices(state, 'fx', ['none', 'soft', 'full']) },
  { name: 'lang', items: LANGUAGES.map(([id, title]) => ({ id: `lang.${id}`, title, checked: state.settings.lang === id })) },
];

const HEARTS = 5, LOW = 0.35;
/** A share as five hearts, the last of them perhaps only half full. */
const heartsOf = (share) => {
  const halves = Math.max(1, Math.round(share * HEARTS * 2));
  return Array.from({ length: HEARTS }, (_, n) => (halves >= n * 2 + 2 ? 'heartFull' : halves === n * 2 + 1 ? 'heartHalf' : 'heartEmpty'));
};
const bar = (share) => '♥'.repeat(Math.max(1, Math.round(share * HEARTS))).padEnd(HEARTS, '♡');
const muteOf = ({ settings }) => ({ id: 'mute', title: WORDS[settings.lang][settings.mute ? 'unmute' : 'mute'], checked: settings.mute, art: settings.mute ? 'soundOff' : 'soundOn' });

/** The whole menu as plain data; hosts only draw it. Items starting with app. are done by the host. */
export function menuOf(state) {
  const { needs, settings } = state, words = WORDS[settings.lang];
  const group = (name, more = []) => ({ title: words[name], items: [...itemsOf(state, name), ...more] });
  return [
    { title: `${NAME} ${words.mood[moodNow(state)]}`, disabled: true },
    ...NEEDS.map((name) => ({ title: `${bar(needs[name])}  ${words[name]}`, disabled: true })),
    LINE,
    group('feed'), group('play'), group('place'), group('climb'), group('decor'), group('ask', [{ id: 'note', title: words.note }]),
    { id: 'clear.all', title: words.clearAll }, ...(binOf(state) ? [{ id: 'undo', title: words.undo }] : []), LINE,
    { id: 'mute', title: words.mute, checked: settings.mute },
    ...settingsOf(state).map(({ name, items }) => ({ title: words[name], items })),
    { id: 'grab', title: words.grab, checked: settings.grab },
    { id: 'app.sounds', title: words.sounds }, { id: 'app.notes', title: words.notes }, { id: 'app.login', title: words.login },
    { id: 'app.hide', title: words.hide, other: words.show }, LINE, { id: 'app.quit', title: words.quit },
  ];
}

/** Pictures in the panel; whatever is not listed is drawn under its own name. */
const PICTURES = {
  yarn: 'yarn0', butterfly: 'butterflyA', box: 'boxFront', towel: 'towelBack', fishbowl: 'fishbowl1',
  tunnel: 'tunnel', course: 'pose:leap', come: 'pose:greet', sit: 'pose:front', sleep: 'pose:sleep', belly: 'pose:belly', zoomies: 'pose:run', speak: 'pose:meow', gift: 'rose',
};
const FACES = { hungry: 'pose:beg', sleepy: 'pose:yawn', bored: 'pose:sit', loved: 'pose:purrSit', happy: 'pose:front', asleep: 'pose:sleep', stuffed: 'pose:loaf' };

/** Who she is and how to play with her, until somebody has read it. */
const welcomeOf = ({ settings }, { hello }) => (settings.met ? null : {
  title: hello.title, show: { id: 'app.panel', title: hello.show }, later: { id: 'met', title: hello.later },
  lines: [{ art: 'pose:purrSit', text: hello.pet }, { art: 'pose:dangle', text: hello.carry }, { art: 'fish', text: hello.care }, { art: 'pose:sleep', text: hello.busy }],
});

/** What was put away last, as long as it can be brought back. */
function undoOf(state, words) {
  const bin = binOf(state);
  return bin && { id: 'undo', title: words.undo, all: bin.what === 'all', text: { all: words.allGone, page: words.pageGone }[bin.what] ?? words.gone(words[bin.what] ?? '') };
}

/** One page of pictures. Everything that is out has a number and can be put away. */
function pageOf(state, name) {
  const words = WORDS[state.settings.lang], asks = name === 'ask';
  const items = itemsOf(state, name).map((item) => {
    const kind = item.id.split('.')[1], count = asks ? 0 : countOf(state, kind);
    return { ...item, art: PICTURES[kind] ?? kind, drag: !asks, hand: HELD.includes(kind), count, away: count ? { id: `away.${kind}`, title: words.away(item.title) } : null };
  });
  const note = { id: 'note', title: words.note, checked: false, art: 'note', drag: false, hand: false, count: 0, away: null };
  return {
    id: name, title: words[name], hint: asks ? '' : words[`${name}Hint`] ?? words.hint, items: asks ? [...items, note] : items,
    clear: items.some(({ count }) => count) ? { id: `clear.${name}`, title: words.clearPage } : null,
  };
}

/** The same as pictures on a panel: how she is, a page of things for every group, and the settings. */
export function panelOf(state) {
  const { settings, needs } = state, words = WORDS[settings.lang], mood = moodNow(state), undo = undoOf(state, words);
  return {
    name: NAME, mood: words.mood[mood], face: FACES[mood], mute: muteOf(state), hide: { id: 'app.hide', title: words.hide, other: words.show }, undo, welcome: welcomeOf(state, words),
    needs: NEEDS.map((id) => { const hearts = heartsOf(needs[id]); return { id, title: words[id], hearts, low: needs[id] < LOW, text: `${words[id]}: ${hearts.reduce((sum, art) => sum + { heartFull: 1, heartHalf: 0.5, heartEmpty: 0 }[art], 0)} ${words.of} ${HEARTS}` }; }),
    tabs: Object.keys(CATALOG).map((name) => pageOf(state, name)),
    settings: {
      title: words.settings, rows: settingsOf(state).map(({ name, items }) => ({ title: words[name], items })),
      switches: [{ id: 'grab', title: words.grab, checked: settings.grab }, { id: 'app.login', title: words.login }],
      actions: [
        undo?.all ? undo : { id: 'clear.all', title: words.clearAll }, { id: 'app.notes', title: words.notes }, { id: 'app.sounds', title: words.sounds }, { id: 'app.quit', title: words.quit },
      ],
    },
  };
}
