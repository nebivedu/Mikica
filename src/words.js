import { moodOf } from './needs.js';

const EN = {
  feed: 'Feed', fish: 'Fish', chicken: 'Chicken', shrimp: 'Shrimp', kibble: 'Kibble', churu: 'Churu (hold it near her)', water: 'Water',
  play: 'Play', yarn: 'Ball of yarn', mouse: 'Wind-up mouse', laser: 'Laser pointer', feather: 'Feather on a string', butterfly: 'Butterfly', box: 'Cardboard box', towel: 'Her pink towel', catnip: 'Catnip',
  ask: 'Ask Mikica', come: 'Come here', sit: 'Sit', sleep: 'Go to sleep', belly: 'Show me your belly', zoomies: 'Zoomies!', speak: 'Say something', gift: 'Bring me something',
  note: 'Read a note from Mikica', tidy: 'Tidy up the toys', size: 'Size', small: 'Small', medium: 'Medium', large: 'Large',
  voice: 'Meowing', off: 'Silent', quiet: 'Now and then', normal: 'Normal', chatty: 'Chatty', lang: 'Language',
  sounds: 'Add her real meows…', notes: 'Edit the notes…', hide: 'Hide Mikica', show: 'Show Mikica', login: 'Open at login', quit: 'Quit',
  food: 'Food', energy: 'Energy', fun: 'Fun', love: 'Love',
  mood: { hungry: 'Mikica is hungry', sleepy: 'Mikica is sleepy', bored: 'Mikica wants to play', loved: 'Mikica loves you', happy: 'Mikica is happy', asleep: 'Mikica is asleep' },
};

const SL = {
  feed: 'Nahrani', fish: 'Riba', chicken: 'Piščanec', shrimp: 'Kozica', kibble: 'Briketi', churu: 'Churu (drži ga blizu nje)', water: 'Voda',
  play: 'Igra', yarn: 'Klobčič', mouse: 'Miška na navijanje', laser: 'Laser', feather: 'Pero na vrvici', butterfly: 'Metulj', box: 'Kartonska škatla', towel: 'Njena roza brisača', catnip: 'Mačja meta',
  ask: 'Prosi Mikico', come: 'Pridi sem', sit: 'Sedi', sleep: 'Pojdi spat', belly: 'Pokaži trebušček', zoomies: 'Divjaj!', speak: 'Povej kaj', gift: 'Prinesi mi nekaj',
  note: 'Preberi Mikičin listek', tidy: 'Pospravi igrače', size: 'Velikost', small: 'Majhna', medium: 'Srednja', large: 'Velika',
  voice: 'Mijavkanje', off: 'Tiho', quiet: 'Tu in tam', normal: 'Običajno', chatty: 'Klepetavo', lang: 'Jezik',
  sounds: 'Dodaj njeno pravo mijavkanje …', notes: 'Uredi listke …', hide: 'Skrij Mikico', show: 'Pokaži Mikico', login: 'Odpri ob prijavi', quit: 'Zapri',
  food: 'Hrana', energy: 'Energija', fun: 'Zabava', love: 'Ljubezen',
  mood: { hungry: 'Mikica je lačna', sleepy: 'Mikica je zaspana', bored: 'Mikica bi se igrala', loved: 'Mikica te ima rada', happy: 'Mikica je zadovoljna', asleep: 'Mikica spi' },
};

export const WORDS = Object.freeze({ en: EN, sl: SL });

/** Notes she brings until somebody writes their own. */
export const NOTES = Object.freeze({
  en: [
    'Meow. That means hi.', 'I checked. You are my favourite human.', 'Drink some water. Then pet me.', 'I knocked something over. I am not sorry.',
    'You have been working for a while. Sit with me for a minute.', 'I brought you this. No, you cannot give it back.',
    'If I sit on your window, you have to stop working. Those are the rules.', 'Prrr. That is all.',
  ],
  sl: [
    'Mijav. To pomeni živjo.', 'Preverila sem. Ti si moj najljubši človek.', 'Spij malo vode. Potem me pobožaj.', 'Nekaj sem prevrnila. Ni mi žal.',
    'Že dolgo delaš. Posedi malo z mano.', 'To sem prinesla zate. Ne, vrniti ne moreš.',
    'Če sedim na tvojem oknu, moraš nehati delati. Takšna so pravila.', 'Prrr. To je vse.',
  ],
});

const bar = (share) => '●'.repeat(Math.round(share * 5)) + '○'.repeat(5 - Math.round(share * 5));
const LINE = { separator: true };

/** The whole menu as plain data; hosts only draw it. Items starting with app. are done by the host. */
export function menuOf(state) {
  const { needs, settings, props } = state, words = WORDS[settings.lang];
  const mood = state.cat.motion === 'sleep' ? 'asleep' : moodOf(needs);
  const group = (name, ids, checked = () => false) => ({ title: words[name], items: ids.map((id) => ({ id: `${name}.${id}`, title: words[id], checked: checked(id) })) });
  const out = (kind) => props.some((prop) => prop.kind === kind);
  return [
    { title: words.mood[mood], disabled: true },
    ...['food', 'energy', 'fun', 'love'].map((name) => ({ title: `${bar(needs[name])}  ${words[name]}`, disabled: true })),
    LINE,
    group('feed', ['fish', 'chicken', 'shrimp', 'kibble', 'churu', 'water']),
    group('play', ['yarn', 'mouse', 'laser', 'feather', 'butterfly', 'box', 'towel', 'catnip'], (id) => ['laser', 'feather', 'box', 'towel'].includes(id) && out(id)),
    group('ask', ['come', 'sit', 'sleep', 'belly', 'zoomies', 'speak', 'gift']),
    { id: 'note', title: words.note }, { id: 'tidy', title: words.tidy }, LINE,
    group('size', ['small', 'medium', 'large'], (id) => settings.size === id),
    group('voice', ['off', 'quiet', 'normal', 'chatty'], (id) => settings.voice === id),
    { title: words.lang, items: [['en', 'English'], ['sl', 'Slovenščina']].map(([id, title]) => ({ id: `lang.${id}`, title, checked: settings.lang === id })) },
    { id: 'app.sounds', title: words.sounds }, { id: 'app.notes', title: words.notes }, { id: 'app.login', title: words.login },
    { id: 'app.hide', title: words.hide, other: words.show }, LINE, { id: 'app.quit', title: words.quit },
  ];
}
