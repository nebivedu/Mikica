/**
 * The clips of the demo. Each is a short script for the real engine, so what they show is what she does on the desktop.
 *   do     [seconds, 'choose' | 'take', id]          what is picked in the panel; take keeps it on the cursor
 *   cursor [seconds, x, y] or [seconds, 'her' | kind of thing, dx, dy]   the hand moves smoothly from one to the next
 *   hold   [from, to]   the mouse button is down       rub [from, to]   the hand strokes to and fro
 *   shows  what has to happen, checked by test/demo.test.js
 */
const FULL = { food: 0.6, energy: 0.8, fun: 0.6, love: 0.7 };
const HUNGRY_CAT = { ...FULL, food: 0.3 };
const notes = { title: 'Notes' }, mail = { title: 'Mail' }, photos = { title: 'Photos' };

export const GROUPS = [
  { id: 'touch', title: 'Touching her', scenes: [
    { id: 'pet', title: 'Petting', text: 'Move the cursor over her. No click needed.', seconds: 7, cursor: [[0, 60, 60], [1.2, 'her', 10, 34], [5.6, 'her', 10, 34], [7, 400, 70]], rub: [1.2, 5.6], shows: ['purrSit'] },
    { id: 'belly', title: 'Belly rubs', text: 'When she lies down, hold the mouse on her and rub.', seconds: 8.5, do: [[-1, 'choose', 'ask.belly']], cursor: [[0, 60, 60], [2.6, 'her', 0, 14], [7, 'her', 0, 14], [8.5, 80, 90]], hold: [2.8, 7], rub: [2.8, 7], shows: ['bellyRub'] },
    { id: 'lift', title: 'Picking her up', text: 'Drag her anywhere and let go. She lands on her feet.', seconds: 6.5, cursor: [[0, 60, 60], [1.2, 'her', 0, 24], [1.5, 'her', 0, 24], [2.6, 210, 110], [3.4, 120, 90], [4.2, 150, 100], [6.5, 260, 60]], hold: [1.4, 4.2], shows: ['dangle', 'land'] },
    { id: 'poke', title: 'Poking her too much', text: 'Click her again and again and she walks off, offended.', seconds: 8, cursor: [[0, 200, 60], [1, 334, 262], [3.8, 334, 262], [5, 90, 80]], clicks: [1.2, 1.67, 2.14, 2.61, 3.08, 3.55], shows: ['offended'] },
  ] },
  { id: 'feed', title: 'Feeding her', scenes: [
    { id: 'fish', title: 'Fish, chicken and shrimp', text: 'Every press puts down a fresh one.', seconds: 11, needs: HUNGRY_CAT, do: [[0.4, 'choose', 'feed.fish'], [0.9, 'choose', 'feed.chicken'], [1.4, 'choose', 'feed.shrimp']], shows: ['eat'] },
    { id: 'kibble', title: 'Kibble', text: 'A bowl she empties bite by bite.', seconds: 9, needs: HUNGRY_CAT, do: [[0.4, 'choose', 'feed.kibble']], shows: ['eat'] },
    { id: 'water', title: 'Water', text: 'She laps it up with her tongue.', seconds: 8, needs: HUNGRY_CAT, do: [[0.4, 'choose', 'feed.water']], shows: ['drink'] },
    { id: 'churu', title: 'Churu from your hand', text: 'Hold the tube near her and she licks it.', seconds: 9, needs: HUNGRY_CAT, cursor: [[0, 160, 90], [1.6, 150, 246], [7.5, 146, 246], [9, 90, 120]], do: [[0.2, 'choose', 'feed.churu']], shows: ['lick'] },
    { id: 'drop', title: 'Churu put down', text: 'Drag it out and let go: it stays there and your cursor is free.', seconds: 9, needs: HUNGRY_CAT, cursor: [[0, 380, 40], [1.4, 170, 230], [1.8, 170, 230], [3.4, 60, 60]], do: [[0.1, 'take', 'feed.churu']], hold: [0, 1.6], shows: ['lick'] },
  ] },
  { id: 'play', title: 'Playing', scenes: [
    { id: 'yarn', title: 'Yarn', text: 'She chases it and bats it away.', seconds: 9, do: [[0.4, 'choose', 'play.yarn']], shows: ['swipe'] },
    { id: 'mouse', title: 'Wind-up mouse', text: 'It runs, she stalks and pounces.', seconds: 6, do: [[0.4, 'choose', 'play.mouse']], shows: ['swipe'] },
    { id: 'laser', title: 'Laser', text: 'The dot follows your cursor, and so does she.', seconds: 9, cursor: [[0, 240, 250], [1.5, 120, 270], [2.6, 380, 272], [3.6, 90, 270], [5, 400, 272], [6.4, 160, 268], [9, 330, 272]], do: [[0.2, 'choose', 'play.laser']], shows: ['run'] },
    { id: 'feather', title: 'Feather', text: 'Wave it above her and she jumps for it.', seconds: 9, cursor: [[0, 240, 120], [1.5, 200, 190], [2.3, 280, 180], [3.1, 190, 185], [3.9, 280, 176], [4.7, 200, 190], [5.5, 280, 184], [6.5, 210, 178], [9, 260, 186]], do: [[0.2, 'choose', 'play.feather']], shows: ['bat'] },
    { id: 'butterfly', title: 'Butterfly', text: 'It flutters through and she leaps after it.', seconds: 10, do: [[0.2, 'choose', 'play.butterfly']], shows: ['leap'] },
    { id: 'box', title: 'Cardboard box', text: 'If it fits, she sits.', seconds: 11, do: [[0.4, 'choose', 'play.box']], shows: ['box'] },
    { id: 'catnip', title: 'Catnip', text: 'She goes crazy, climbs windows and steals your cursor for a few seconds.', seconds: 22, lead: 12, wide: 960, high: 420, whole: true, windows: [{ id: 'a', x: 130, y: 220, w: 250, h: 150, ...notes }, { id: 'b', x: 560, y: 165, w: 270, h: 160, ...mail }], cursor: [[0, 470, 120], [22, 470, 200]], do: [[-7.6, 'choose', 'play.catnip']], shows: ['stolen'] },
  ] },
  { id: 'place', title: 'Her place', scenes: [
    { id: 'towel', title: 'Pink towel', text: 'She kneads it, turns around and curls up.', seconds: 14, needs: { ...FULL, energy: 0.3 }, do: [[0.4, 'choose', 'place.towel']], shows: ['knead', 'sleep'] },
    { id: 'cushion', title: 'Cushion', text: 'Another soft place for a nap.', seconds: 13, needs: { ...FULL, energy: 0.3 }, do: [[0.4, 'choose', 'place.cushion']], shows: ['knead'] },
    { id: 'tree', title: 'Cat tree', text: 'To sharpen her claws on or to sleep up high.', seconds: 9, seed: 8, high: 330, do: [[0.4, 'choose', 'place.tree']], shows: ['claw'] },
    { id: 'post', title: 'Scratching post', text: 'Claws out, full stretch.', seconds: 9, do: [[0.4, 'choose', 'place.post']], shows: ['claw'] },
    { id: 'house', title: 'Cat house', text: 'A round door to look out of.', seconds: 11, high: 330, do: [[0.4, 'choose', 'place.house']], shows: ['den'] },
    { id: 'tunnel', title: 'Tunnel', text: 'In on one side, a peek through the hole, out on the other.', seconds: 11, do: [[0.4, 'choose', 'place.tunnel']], shows: ['den'] },
    { id: 'hoop', title: 'Hoop', text: 'She jumps right through it.', seconds: 8, do: [[0.4, 'choose', 'place.hoop']], shows: ['leap'] },
    { id: 'tower', title: 'Tall cat tree', text: 'Up the levels one by one.', seconds: 12, high: 380, do: [[0.4, 'choose', 'place.tower']], shows: ['leap'] },
    { id: 'course', title: 'Your own course', text: 'Put pieces anywhere, also in the air, then ask her to run it.', seconds: 20, wide: 960, high: 420, things: [['tunnel', 110, 404], ['steps', 270, 404], ['shelf', 390, 300], ['bridge', 545, 236], ['tower', 740, 404], ['hoop', 880, 404]], do: [[0.3, 'choose', 'ask.course']], shows: ['leap', 'run'] },
  ] },
  { id: 'climb', title: 'Climbing', scenes: [
    { id: 'scratcher', title: 'Window scratcher', text: 'Hang it on the side of a window. She claws it, then climbs up.', seconds: 15, high: 380, windows: [{ id: 'a', x: 290, y: 130, w: 280, h: 200, ...notes }], cursor: [[0, 520, 60], [1.6, 268, 285], [2, 268, 285], [3.2, 80, 60]], do: [[0.1, 'take', 'climb.scratcher']], hold: [0, 1.8], shows: ['claw', 'climb', 'on:a'] },
    { id: 'shelves', title: 'Shelves that connect', text: 'They click onto a window and onto each other. She walks along the row.', seconds: 17, wide: 720, high: 380, windows: [{ id: 'a', x: 430, y: 190, w: 260, h: 130, ...mail }], cursor: [[0, 700, 40], [1.2, 398, 196], [1.6, 398, 196], [2.4, 700, 40], [3.6, 312, 200], [4, 312, 200], [4.8, 700, 40], [6, 186, 188], [6.4, 186, 188], [7.6, 600, 140], [17, 600, 140]], do: [[0.1, 'take', 'climb.shelf'], [2.5, 'take', 'climb.shelf'], [4.9, 'take', 'climb.bridge'], [11.3, 'choose', 'ask.come']], hold: [[0, 1.5], [2.45, 3.9], [4.85, 6.3]], shows: ['things:3', 'cross', 'on:a'] },
    { id: 'route', title: 'A way up', text: 'Scratchers also hang under shelves, so you can build her a path to the top.', seconds: 15, wide: 720, high: 440, windows: [{ id: 'a', x: 400, y: 110, w: 280, h: 170, ...photos }], things: [['scratcher', 247, 334], ['shelf', 280, 208], ['shelf', 358, 128]], cursor: [[0, 540, 80], [15, 540, 80]], do: [[0.4, 'choose', 'ask.come']], shows: ['climb', 'on:a'] },
    { id: 'hammock', title: 'Hammock', text: 'A soft place high up on the side of a window.', seconds: 14, high: 330, needs: { ...FULL, energy: 0.3 }, windows: [{ id: 'a', x: 40, y: 150, w: 230, h: 130, ...notes }], cursor: [[0, 480, 40], [1.4, 322, 222], [1.8, 322, 222], [3, 480, 60]], do: [[0.1, 'take', 'climb.hammock'], [3.4, 'choose', 'ask.sleep']], hold: [0, 1.6], shows: ['knead', 'sleep'] },
  ] },
  { id: 'windows', title: 'Windows', scenes: [
    { id: 'jump', title: 'Jumping on windows', text: 'Ask her to come and she jumps up to you.', seconds: 9, high: 330, windows: [{ id: 'a', x: 70, y: 165, w: 230, h: 120, ...notes }], cursor: [[0, 180, 120], [9, 180, 120]], do: [[0.5, 'choose', 'ask.come']], shows: ['on:a'] },
    { id: 'ride', title: 'Riding along', text: 'Move or resize the window and she stays on top.', seconds: 11, high: 330, windows: [{ id: 'a', x: 60, y: 165, w: 230, h: 120, ...notes }], onto: 'a', slide: { id: 'a', path: [[0.8, {}], [2.4, { x: 130 }], [3.2, { x: 130 }], [4.8, { x: 20 }], [5.6, { x: 20 }], [7, { x: 20, w: 190, y: -40, h: 40 }], [7.8, { x: 20, w: 190, y: -40, h: 40 }], [9.8, { x: 20, w: -90 }]] }, shows: ['on:a'] },
    { id: 'stack', title: 'Stacking', text: 'Put things on a window, and more on top of those.', seconds: 13, high: 330, windows: [{ id: 'a', x: 120, y: 200, w: 260, h: 100, ...mail }], cursor: [[0, 440, 50], [1.2, 190, 170], [1.6, 190, 170], [2.4, 440, 50], [3.4, 190, 120], [3.8, 190, 120], [4.6, 440, 50], [5.6, 290, 160], [6, 290, 160], [7, 440, 60]], do: [[0.1, 'take', 'decor.parcel'], [2.5, 'take', 'decor.books'], [4.7, 'take', 'decor.plant']], hold: [[0, 1.5], [2.45, 3.7], [4.65, 5.9]], shows: ['things:4'], things: [['fishbowl', 340, 200]] },
    { id: 'push', title: 'Pushing things off', text: 'She finds a cup, looks at you, and over it goes.', seconds: 14, seed: 436, high: 330, windows: [{ id: 'a', x: 110, y: 170, w: 260, h: 110, ...photos }], onto: 'a', shows: ['push'] },
  ] },
  { id: 'ask', title: 'Asking her', scenes: [
    { id: 'come', title: 'Come here and sit', text: 'Call her, then point: she runs to where your cursor is and sits down.', seconds: 9, cursor: [[0, 390, 60], [0.8, 390, 60], [1.6, 110, 190], [9, 110, 190]], do: [[0.5, 'choose', 'ask.come'], [5, 'choose', 'ask.sit']], shows: ['come', 'sit'] },
    { id: 'speak', title: 'Meow', text: 'She answers in a speech bubble.', seconds: 5, cursor: [[0, 140, 120], [5, 140, 120]], do: [[0.8, 'choose', 'ask.speak'], [2.8, 'choose', 'ask.speak']], shows: ['meow'] },
    { id: 'zoomies', title: 'Zoomies', text: 'Flat out, for no reason at all.', seconds: 8, high: 400, do: [[0.4, 'choose', 'ask.zoomies']], shows: ['run'] },
    { id: 'note', title: 'Reading a note', text: 'Your own words, whenever she wants to read one.', seconds: 6, do: [[0.6, 'choose', 'note']], shows: ['card'] },
    { id: 'gift', title: 'Bringing a gift', text: 'She leaves and comes back with a note or a rose.', seconds: 16.5, do: [[0.4, 'choose', 'ask.gift']], cursor: [[0, 200, 90], [11.4, 200, 90], [12.4, 'note', 0, 6], [13.2, 'note', 0, 6], [14, 120, 60]], clicks: [12.7], shows: ['card'] },
    { id: 'sleep', title: 'Sleep', text: 'A yawn, a little kneading and she is gone.', seconds: 11, needs: { ...FULL, energy: 0.3 }, do: [[0.4, 'choose', 'ask.sleep']], shows: ['sleep'] },
  ] },
];
export const SCENES = GROUPS.flatMap(({ scenes }) => scenes);
