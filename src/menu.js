import { CATALOG } from './catalog.js';
import { moodOf } from './needs.js';
import { WORDS } from './words.js';

const NEEDS = ['food', 'energy', 'fun', 'love'];
const TOGGLES = ['laser', 'feather', 'box', 'towel'];
const LINE = { separator: true };
const LANGUAGES = [['en', 'English'], ['sl', 'Slovenščina']];

const moodNow = ({ cat, needs }) => (cat.motion === 'sleep' || cat.motion === 'purrSleep' ? 'asleep' : moodOf(needs));
const itemsOf = (state, group) => CATALOG[group].map((name) => ({
  id: `${group}.${name}`, title: WORDS[state.settings.lang][name], checked: TOGGLES.includes(name) && state.props.some((prop) => prop.kind === name),
}));
const choices = (state, name, all) => all.map((id) => ({ id: `${name}.${id}`, title: WORDS[state.settings.lang][id], checked: state.settings[name] === id }));

const settingsOf = (state) => [
  { name: 'size', items: choices(state, 'size', ['small', 'medium', 'large']) },
  { name: 'voice', items: choices(state, 'voice', ['off', 'quiet', 'normal', 'chatty']) },
  { name: 'lang', items: LANGUAGES.map(([id, title]) => ({ id: `lang.${id}`, title, checked: state.settings.lang === id })) },
];

const bar = (share) => '●'.repeat(Math.round(share * 5)) + '○'.repeat(5 - Math.round(share * 5));

/** The whole menu as plain data; hosts only draw it. Items starting with app. are done by the host. */
export function menuOf(state) {
  const { needs, settings } = state, words = WORDS[settings.lang];
  const group = (name, more = []) => ({ title: words[name], items: [...itemsOf(state, name), ...more] });
  return [
    { title: words.mood[moodNow(state)], disabled: true },
    ...NEEDS.map((name) => ({ title: `${bar(needs[name])}  ${words[name]}`, disabled: true })),
    LINE,
    group('feed'), group('play'), group('place'), group('decor', [LINE, { id: 'decor.clear', title: words.clear }]), group('ask'),
    { id: 'note', title: words.note }, { id: 'tidy', title: words.tidy }, LINE,
    ...settingsOf(state).map(({ name, items }) => ({ title: words[name], items })),
    { id: 'grab', title: words.grab, checked: settings.grab },
    { id: 'app.sounds', title: words.sounds }, { id: 'app.notes', title: words.notes }, { id: 'app.login', title: words.login },
    { id: 'app.hide', title: words.hide, other: words.show }, LINE, { id: 'app.quit', title: words.quit },
  ];
}

/** Pictures in the panel; whatever is not listed is drawn under its own name. */
const PICTURES = {
  yarn: 'yarn0', butterfly: 'butterflyA', box: 'boxFront', towel: 'towelBack', fishbowl: 'fishbowl1',
  come: 'pose:greet', sit: 'pose:front', sleep: 'pose:sleep', belly: 'pose:belly', zoomies: 'pose:run', speak: 'pose:meow', gift: 'note',
};
const FACES = { hungry: 'pose:beg', sleepy: 'pose:yawn', bored: 'pose:sit', loved: 'pose:purrSit', happy: 'pose:front', asleep: 'pose:sleep' };

/** The same as pictures on a panel: how she is, a page of things for every group, and the settings. */
export function panelOf(state) {
  const { settings, needs } = state, words = WORDS[settings.lang], mood = moodNow(state);
  const tab = (name) => ({
    id: name, title: words[name], hint: name === 'ask' ? '' : words.hint,
    items: itemsOf(state, name).map((item) => { const kind = item.id.split('.')[1]; return { ...item, art: PICTURES[kind] ?? kind, drag: name !== 'ask' }; }),
  });
  return {
    name: 'Mikica', mood: words.mood[mood], face: FACES[mood], needs: NEEDS.map((id) => ({ id, title: words[id], value: needs[id] })),
    tabs: Object.keys(CATALOG).map(tab),
    settings: {
      title: words.settings, rows: settingsOf(state).map(({ name, items }) => ({ title: words[name], items })),
      switches: [{ id: 'grab', title: words.grab, checked: settings.grab }, { id: 'app.login', title: words.login }],
      actions: [
        { id: 'note', title: words.note }, { id: 'tidy', title: words.tidy }, { id: 'decor.clear', title: words.clear },
        { id: 'app.sounds', title: words.sounds }, { id: 'app.notes', title: words.notes }, { id: 'app.hide', title: words.hide, other: words.show }, { id: 'app.quit', title: words.quit },
      ],
    },
  };
}
