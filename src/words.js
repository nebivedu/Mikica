const EN = {
  feed: 'Feed', fish: 'Fish', chicken: 'Chicken', shrimp: 'Shrimp', kibble: 'Kibble', churu: 'Churu', water: 'Water',
  play: 'Play', yarn: 'Yarn', mouse: 'Toy mouse', laser: 'Laser', feather: 'Feather', butterfly: 'Butterfly', box: 'Box', catnip: 'Catnip',
  place: 'Her place', towel: 'Pink towel', cushion: 'Cushion', tree: 'Cat tree', post: 'Scratch post', tower: 'Tall tree', house: 'Cat house',
  steps: 'Steps', tunnel: 'Tunnel', hoop: 'Hoop', course: 'Run the course',
  climb: 'On windows', scratcher: 'Scratcher', shelf: 'Shelf', bridge: 'Bridge', hammock: 'Hammock',
  climbHint: 'Drag these onto a window or each other. She climbs them.',
  decor: 'Decorate', plant: 'Flower pot', fishbowl: 'Goldfish', books: 'Books', parcel: 'Parcel',
  away: (what) => `Put one away: ${what}`, gone: (what) => `${what} put away`, allGone: 'Everything put away', pageGone: 'Put away', undo: 'Undo', putDown: 'Click anywhere to put it down.', clearPage: 'Put these away', clearAll: 'Put everything away',
  ask: 'Ask her', come: 'Come here', sit: 'Sit', sleep: 'Sleep', belly: 'Show belly', zoomies: 'Zoomies!', speak: 'Meow', gift: 'Bring a gift',
  note: 'Read a note', size: 'Size', small: 'Small', medium: 'Medium', large: 'Large',
  voice: 'Meows', off: 'Never', quiet: 'Rarely', normal: 'Normal', chatty: 'Chatty',
  fx: 'Other sounds', none: 'Off', soft: 'Soft', full: 'Normal', mute: 'Mute Mikica', unmute: 'Turn her sound on', of: 'of', lang: 'Language',
  sounds: 'Add her real meows…', notes: 'Edit the notes…', hide: 'Hide for now', show: 'Show Mikica', login: 'Start when the Mac starts', quit: 'Quit Mikica',
  settings: 'Settings', grab: 'She may grab the mouse pointer', hint: 'Click to give it to her, or drag it to where you want it.',
  placeHint: 'Click to put it next to her, or drag it onto a window.', decorHint: 'Click to put it next to her, or drag it onto a window.',
  food: 'Food', energy: 'Energy', fun: 'Fun', love: 'Love',
  mood: { hungry: 'is hungry', sleepy: 'is sleepy', bored: 'wants to play', loved: 'loves you', happy: 'is happy', asleep: 'is asleep', stuffed: 'is full' },
  hello: { title: "Hi, I'm Mikica. I live here now.", pet: 'Move the mouse over me to pet me.', carry: 'Press on me, hold, and carry me around.', care: 'My food, toys and beds are behind the little cat up there.', busy: 'Busy? Click the little cat, then “Hide for now”.', show: 'Show me', later: 'Later' },
};

const SL = {
  feed: 'Nahrani', fish: 'Riba', chicken: 'Piščanec', shrimp: 'Kozica', kibble: 'Briketi', churu: 'Churu', water: 'Voda',
  play: 'Igra', yarn: 'Klobčič', mouse: 'Miška', laser: 'Laser', feather: 'Pero', butterfly: 'Metulj', box: 'Škatla', catnip: 'Mačja meta',
  place: 'Njen kotiček', towel: 'Roza brisača', cushion: 'Blazina', tree: 'Mačje drevo', post: 'Praskalnik', tower: 'Visoko drevo', house: 'Mačja hiška',
  steps: 'Stopnice', tunnel: 'Tunel', hoop: 'Obroč', course: 'Teci po poligonu',
  climb: 'Na okna', scratcher: 'Praskalo', shelf: 'Polica', bridge: 'Most', hammock: 'Viseča mreža',
  climbHint: 'Povleci jih k oknu ali eno k drugi. Po njih bo plezala.',
  decor: 'Okrasi', plant: 'Lonček z rožami', fishbowl: 'Zlata ribica', books: 'Knjige', parcel: 'Paket',
  away: (what) => `Pospravi eno: ${what}`, gone: (what) => `Pospravljeno: ${what}`, allGone: 'Vse pospravljeno', pageGone: 'Pospravljeno', undo: 'Vrni', putDown: 'Klikni kamorkoli in odložiš.', clearPage: 'Pospravi to', clearAll: 'Pospravi vse',
  ask: 'Prosi jo', come: 'Pridi sem', sit: 'Sedi', sleep: 'Spat', belly: 'Trebušček', zoomies: 'Divjaj!', speak: 'Mijav', gift: 'Prinesi darilo',
  note: 'Preberi listek', size: 'Velikost', small: 'Majhna', medium: 'Srednja', large: 'Velika',
  voice: 'Mijavkanje', off: 'Nikoli', quiet: 'Redko', normal: 'Običajno', chatty: 'Pogosto',
  fx: 'Drugi zvoki', none: 'Brez', soft: 'Tiho', full: 'Običajno', mute: 'Utišaj Mikico', unmute: 'Vklopi njen zvok', of: 'od', lang: 'Jezik',
  sounds: 'Dodaj njeno pravo mijavkanje …', notes: 'Uredi listke …', hide: 'Skrij za zdaj', show: 'Pokaži Mikico', login: 'Zaženi ob zagonu Maca', quit: 'Zapri Mikico',
  settings: 'Nastavitve', grab: 'Sme zgrabiti kazalec miške', hint: 'Klikni in ji daj ali povleci, kamor želiš.',
  placeHint: 'Klikni, da pride zraven nje, ali povleci na okno.', decorHint: 'Klikni, da pride zraven nje, ali povleci na okno.',
  food: 'Hrana', energy: 'Energija', fun: 'Zabava', love: 'Ljubezen',
  mood: { hungry: 'je lačna', sleepy: 'je zaspana', bored: 'bi se igrala', loved: 'te ima rada', happy: 'je zadovoljna', asleep: 'spi', stuffed: 'je sita' },
  hello: { title: 'Živjo, jaz sem Mikica. Zdaj živim tukaj.', pet: 'Premakni miško čez mene in me pobožaj.', carry: 'Pritisni name, drži in me nosi naokoli.', care: 'Hrana, igrače in postelje so za malo mačko tam zgoraj.', busy: 'Delaš? Klikni malo mačko, nato »Skrij za zdaj«.', show: 'Pokaži mi', later: 'Kasneje' },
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
