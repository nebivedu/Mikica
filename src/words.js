const EN = {
  feed: 'Feed', fish: 'Fish', chicken: 'Chicken', shrimp: 'Shrimp', kibble: 'Kibble', churu: 'Churu', water: 'Water',
  play: 'Play', yarn: 'Yarn', mouse: 'Toy mouse', laser: 'Laser', feather: 'Feather', butterfly: 'Butterfly', box: 'Box', catnip: 'Catnip',
  place: 'Her place', towel: 'Pink towel', cushion: 'Cushion', tree: 'Cat tree',
  decor: 'Decorate', plant: 'Flower pot', fishbowl: 'Goldfish', books: 'Books', parcel: 'Parcel', clear: 'Put her things away',
  ask: 'Ask her', come: 'Come here', sit: 'Sit', sleep: 'Sleep', belly: 'Show belly', zoomies: 'Zoomies!', speak: 'Meow', gift: 'Bring a gift',
  note: 'Read a note from Mikica', tidy: 'Tidy up the toys', size: 'Size', small: 'Small', medium: 'Medium', large: 'Large',
  voice: 'Meowing', off: 'Silent', quiet: 'Now and then', normal: 'Normal', chatty: 'Chatty', lang: 'Language',
  sounds: 'Add her real meows…', notes: 'Edit the notes…', hide: 'Hide Mikica', show: 'Show Mikica', login: 'Open at login', quit: 'Quit',
  settings: 'Settings', grab: 'May catch the cursor', hint: 'Click to give it to her, or drag it out, also onto a window',
  food: 'Food', energy: 'Energy', fun: 'Fun', love: 'Love',
  mood: { hungry: 'Mikica is hungry', sleepy: 'Mikica is sleepy', bored: 'Mikica wants to play', loved: 'Mikica loves you', happy: 'Mikica is happy', asleep: 'Mikica is asleep' },
};

const SL = {
  feed: 'Nahrani', fish: 'Riba', chicken: 'Piščanec', shrimp: 'Kozica', kibble: 'Briketi', churu: 'Churu', water: 'Voda',
  play: 'Igra', yarn: 'Klobčič', mouse: 'Miška', laser: 'Laser', feather: 'Pero', butterfly: 'Metulj', box: 'Škatla', catnip: 'Mačja meta',
  place: 'Njen kotiček', towel: 'Roza brisača', cushion: 'Blazina', tree: 'Mačje drevo',
  decor: 'Okrasi', plant: 'Lonček z rožami', fishbowl: 'Zlata ribica', books: 'Knjige', parcel: 'Paket', clear: 'Pospravi njene stvari',
  ask: 'Prosi jo', come: 'Pridi sem', sit: 'Sedi', sleep: 'Spat', belly: 'Trebušček', zoomies: 'Divjaj!', speak: 'Mijav', gift: 'Prinesi darilo',
  note: 'Preberi Mikičin listek', tidy: 'Pospravi igrače', size: 'Velikost', small: 'Majhna', medium: 'Srednja', large: 'Velika',
  voice: 'Mijavkanje', off: 'Tiho', quiet: 'Tu in tam', normal: 'Običajno', chatty: 'Klepetavo', lang: 'Jezik',
  sounds: 'Dodaj njeno pravo mijavkanje …', notes: 'Uredi listke …', hide: 'Skrij Mikico', show: 'Pokaži Mikico', login: 'Odpri ob prijavi', quit: 'Zapri',
  settings: 'Nastavitve', grab: 'Sme ujeti kazalec', hint: 'Klikni in ji daj, ali povleci ven, tudi na okno',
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
