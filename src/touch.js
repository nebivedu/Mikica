import { clamp } from './raster.js';
import { ALL, COURSE, highOf, IN_AIR, isFixed, lasts, offers, PIECES, PORTIONS, roomForKind, TOPS } from './catalog.js';
import { jointFor, jointNear, roomFor } from './joints.js';
import { addBit, addProp, bodyPoint, dropProp, need, propOf, say, setProp, SIZES, sizeOf, VOICES, withCat } from './state.js';
import { coursePlan, effect, FOOD, FIRST_COURSE, giftPlan, HELD, stay, stayIn, zoomies } from './plans.js';
import { bedOf, restPlan } from './ideas.js';
import { hearts, interrupt } from './acts.js';
import { bringBackLast, clearAway, takeAway } from './tidy.js';
import { letGoAt, MOUSE_FUEL } from './props.js';
import { besideHer } from './spots.js';
import { WORDS } from './words.js';
import { FLOOR } from './world.js';
import { LYING } from './motions.js';

const DRAG = 6;              // points the mouse moves before a click becomes a drag
const LIFT = 32;             // dots a lying cat has to be pulled up before she is picked up
const FASTEST = 1500;        // throwing speed limit
const ADVICE = 5;            // seconds the words on how to put something down stay
const SNAP = 14, SNAP_LOW = 40; // dots below an edge that still count as put down on it; more right below the menu bar
const BUSY = new Set(['held', 'fall', 'eat', 'treat', 'gift', 'pet', 'rub', 'crazy']);
const PURR_AS = { sleep: 'purrSleep', purrSleep: 'purrSleep', loaf: 'purrLoaf', perch: 'purrLoaf', flop: 'purrFlop', sploot: 'purrFlop', belly: 'purrFlop', box: 'purrBox', duck: 'purrBox', den: 'purrDen' };
const AFTER_PURR = new Set(['sleep', 'love', 'sit', 'box', 'duck', 'den']); // petted again in one of these, she starts purring again
const isLying = (state) => LYING.has(state.cat.motion) && state.cat.on !== null;

/** Cursor speed, how long it has been still, and drags that have begun. While she has the cursor, it is where she holds it. */
export function trackCursor(state, { world, dt }) {
  const { x, y } = state.stolen ?? world.cursor, before = state.cursor;
  const far = Math.hypot(x - before.x, y - before.y);
  const f = Math.min(1, dt * 14), step = Math.max(dt, 0.001);
  const cursor = {
    x, y, moved: far, still: far > 1.5 ? 0 : before.still + dt,
    vx: before.vx + ((x - before.x) / step - before.vx) * f, vy: before.vy + ((y - before.y) / step - before.vy) * f,
  };
  const clicked = world.pressed && !state.pressed, forgotten = !world.pressed && state.props.some((prop) => prop.held === 'drag' && prop.t > 0.3);
  const after = clicked ? letHeldGo(state, 'click') : forgotten ? letHeldGo(state, 'drag') : state;
  const seen = { ...after, cursor, pressed: world.pressed, tugged: state.stolen ? state.tugged + world.tug : 0 }, { grip } = state;
  if (!grip || grip.moved || Math.hypot(x - grip.x, y - grip.y) < DRAG) return seen;
  if (grip.what === 'cat' && (grip.rub || isLying(state))) {
    const up = grip.y - y;
    if (up < LIFT * sizeOf(state) || up < Math.abs(x - grip.x)) return { ...seen, grip: { ...grip, rub: true } }; // a hand on her belly, not under it
  }
  const prop = propOf(state, grip.what);
  const held = { ...seen, grip: { ...grip, rub: false, moved: true, ...(prop && grip.dx === undefined ? { dx: prop.x - grip.x, dy: prop.y - grip.y } : {}) } };
  return grip.what === 'cat' ? say(interrupt(held, 'held', []), 'lifted') : held;
}

/** What hangs on the cursor falls from it: after a drag when the button comes up, after a click with the next click. */
function letHeldGo(state, how) {
  const { cursor } = state, gently = (v) => clamp(v * 0.4, -400, 400), falling = state.props.filter((prop) => prop.held === how);
  const known = how === 'click' && falling.length ? { ...state, card: null, settings: { ...state.settings, drops: true } } : state;
  return falling.reduce((next, { id, kind }) => (kind === 'laser' ? dropProp(next, id)
    : setProp(next, id, { held: null, on: null, t: 0, interest: 1, vx: gently(cursor.vx), vy: gently(cursor.vy) })), known);
}

/** Words on how to put it down, for somebody who has never done it. */
const withAdvice = (state) => (state.settings.drops ? state : { ...state, card: { text: WORDS[state.settings.lang].putDown, until: state.clock + ADVICE } });

/** The edge she is held to, even if the hand is a little too low; right below the menu bar it can hardly be high enough. */
function edgeUnder(state, surfaces) {
  const { x, y } = state.cat, off = (s) => Math.abs(y - s.y), size = sizeOf(state);
  const [near] = surfaces.filter((s) => s.id !== FLOOR && x >= s.x0 && x <= s.x1 && off(s) < (s.low ? SNAP_LOW : SNAP) * size).sort((a, b) => off(a) - off(b));
  return near && y > near.y ? near : undefined;
}

function letGo(state, tools) {
  const { grip, cursor } = state, free = { ...state, grip: null };
  const speed = { vx: clamp(cursor.vx, -FASTEST, FASTEST), vy: clamp(cursor.vy, -FASTEST, FASTEST) };
  if (grip.what !== 'cat') return putThing(free, propOf(state, grip.what), grip, speed, tools);
  const after = tools.dice.pick([[stay('shake', 0.9), stay('groom', 4.4)], [stay('sit', 2, { face: 'cursor' }), effect('meow'), stay('meow', 0.9)], [stay('bow', 2.9)]]);
  const edge = Math.hypot(speed.vx, speed.vy) < 420 && edgeUnder(state, tools.surfaces);
  return interrupt(withCat(free, { ...speed, ...(edge ? { vx: 0, vy: 0, y: edge.y - 1 } : {}), on: null, aim: null, motion: 'drop', motionT: 0 }), 'fall', [{ do: 'air' }, stay('land', 0.38), ...after]);
}

/** Lets a thing go: it flies as fast as the hand was, or settles on the edge it was put on, even if that was a little too low. */
function putThing(state, prop, grip, speed, { surfaces, world }) {
  if (!prop) return state;
  if (isFixed(prop.kind)) return hangPiece(state, prop, letGoAt(state, prop, grip, state.props.filter((other) => other !== prop), world));
  const size = sizeOf(state), thrown = lasts(prop.kind) ? 0 : 1; // furniture stays where it is put, toys fly
  const calm = !thrown || Math.hypot(speed.vx, speed.vy) < 420;
  const edge = calm && surfaces.find((s) => !s.sunk && s.thing !== prop.id && prop.y > s.y && prop.y - s.y < SNAP * size && prop.x >= s.x0 && prop.x <= s.x1);
  const flight = edge ? { vx: 0, vy: 0, y: edge.y - 1 } : { vx: speed.vx * thrown, vy: speed.vy * thrown };
  return setProp(state, prop.id, { ...flight, on: null, interest: 1, ...(prop.kind === 'mouse' ? { fuel: MOUSE_FUEL } : {}) });
}

/** Hangs a piece up: with a click where it joins something, or just in the air. */
function hangPiece(state, prop, joint) {
  const hung = setProp(state, prop.id, { on: IN_AIR, vx: 0, vy: 0, tie: null, high: undefined, shown: undefined, ...(joint ?? {}) }), size = sizeOf(state);
  if (!joint?.tie || joint.tie.how === 'face') return hung;
  const { w, level } = PIECES[prop.kind], h = highOf({ kind: prop.kind, high: joint.high }), side = joint.tie.how === 'side' ? -joint.tie.side : joint.tie.how === 'end' ? -joint.tie.side : 0;
  const [x, y] = [joint.x + side * (w / 2) * size, joint.y - (side && level ? Math.min(h, 12) / 2 : h) * size];
  return [-1, 0, 1].reduce((next, n) => addBit(next, 'spark', x + n * 6 * size, y - Math.abs(n) * 3 * size, { vx: n * 10, vy: -14 * size, life: 0.6 }), hung);
}

function tapCat(state, tools) {
  const { dice } = tools, taps = [...state.taps, state.clock].filter((at) => state.clock - at < 2.5);
  const tapped = { ...state, taps };
  if (state.cat.on === null || state.doing === 'crazy') return tapped;
  if (taps.length >= 6) { // enough is enough
    const away = state.cat.x - state.cat.facing * 130 * sizeOf(state);
    return interrupt(say({ ...tapped, taps: [] }, 'offended'), 'offended', [stay('swipe', 0.5), { do: 'go', x: away, pace: 'trot' }, stay('tailFlick', 3), stay('groom', 5)]);
  }
  if (state.cat.motion === 'sleep') return interrupt(say(tapped, 'woken'), 'wake', [stay('yawn', 2), stay('sit', 5, { face: 'cursor' })]);
  if (taps.length >= 2 && state.clock - taps.at(-2) < 0.45) {
    return interrupt(say(tapped, 'greet'), 'hop', [{ do: 'leap', x: state.cat.x, to: state.cat.on, rise: 40 }, stay('land', 0.36), stay('front', 2)]);
  }
  return interrupt(tapped, 'hello', dice.pick([
    [effect('say', { topic: 'greet' }), stay('beg', 3, { face: 'cursor' })],
    [effect('meow'), stay('meow', 0.9, { face: 'cursor' }), stay('sit', 2, { face: 'cursor' })],
    [stay('love', 2.6, { face: 'cursor' }), effect('hearts', { count: 1 })],
    [stay('rub', 2.6), effect('hearts', { count: 1 })],
    [effect('say', { topic: 'puzzled' }), stay('tilt', 3.5)],
  ]));
}

function tapProp(state, prop, { dice }) {
  const size = sizeOf(state), away = Math.sign(prop.x - state.cursor.x) || 1;
  if (prop.kind === 'note') return openNote(dropProp(state, prop.id), dice);
  if (prop.kind === 'rose' || prop.kind === 'leaf') return hearts(dropProp(need(state, { love: 0.03 }), prop.id), dice, 4);
  if (prop.kind === 'yarn') return setProp(state, prop.id, { vx: away * 190 * size, vy: -120 * size, on: null, interest: 1 });
  if (prop.kind === 'mouse') return setProp(state, prop.id, { fuel: MOUSE_FUEL, heading: away, interest: 1 });
  if (isFixed(prop.kind) || (['inBox', 'den'].includes(state.plan[0]?.do) && state.plan[0].id === prop.id)) return state; // not while she is in it
  if (lasts(prop.kind) || FOOD[prop.kind]) return setProp(state, prop.id, { vy: -70 * size, on: null }); // a little hop
  return state;
}

export function openNote(state, dice) {
  const { notes } = state;
  if (!notes.length) return state;
  const text = notes[state.notesRead % notes.length];
  return hearts({ ...state, notesRead: state.notesRead + 1, card: { text, until: state.clock + 14 } }, dice, 2);
}

const STROKE = 26, TOUCH_TIME = 0.14; // dots and seconds of moving over her that count as petting, not as passing by

/** Being stroked: the cursor moves over her, or a hand held down rubs her belly while she lies. */
export function feelStrokes(state, tools) {
  const { dt, dice } = tools, size = sizeOf(state), { cat, cursor, grip } = state;
  if (state.stolen) return state;
  if (state.props.some((prop) => prop.held)) return { ...state, stroke: 0, strokedFor: 0 }; // a full hand plays, it does not pet
  if (grip?.rub) return rubBelly(state, tools);
  const over = Math.abs(cursor.x - cat.x - cat.facing * 4 * size) < 32 * size && cursor.y < cat.y && cursor.y > cat.y - 52 * size;
  const stroke = Math.min(400, state.stroke * Math.exp(-1.5 * dt) + (over && !grip ? Math.min(cursor.moved, 90) : 0));
  const strokedFor = over && !grip ? state.strokedFor + (cursor.moved > 0.4 ? dt : 0) : 0, felt = { ...state, stroke, strokedFor };
  if (stroke < STROKE * size || strokedFor < TOUCH_TIME || cat.on === null) return felt;
  const again = state.doing === 'pet' && (AFTER_PURR.has(cat.motion) || (cat.low && !cat.motion.startsWith('purr')));
  if (state.doing === 'pet' && !again) return enjoy({ ...felt, petUntil: state.clock + 1.3 }, dt, dice);
  if (BUSY.has(state.doing) && !again) return felt;
  const motion = PURR_AS[cat.motion] ?? 'purrSit';
  const den = motion === 'purrDen' && propOf(state, cat.inside);
  if (den) return withCat(interrupt({ ...felt, petUntil: state.clock + 1.3, petted: 0 }, 'pet', [{ do: 'purr', motion }, ...stayIn(state, den)]), { inside: den.id });
  const after = { purrSleep: [stay('sleep', 200)], purrBox: [stay('box', 12)] }[motion] ?? [stay('love', 2.4, { face: 'cursor' }), stay('sit', 3)];
  return interrupt({ ...felt, petUntil: state.clock + 1.3, petted: 0 }, 'pet', [{ do: 'purr', motion }, ...after]);
}

const ENOUGH = [stay('belly', 2.5), stay('roll', 2.5), stay('flop', 4)];

/** She rolls onto her back for it. After a while she may hug the hand and kick, as cats do. */
function rubBelly(state, { dt, dice }) {
  const size = sizeOf(state), { cat, cursor } = state;
  if (cat.on === null) return state;
  const over = Math.abs(cursor.x - cat.x) < 44 * size && Math.abs(cursor.y - cat.y + 14 * size) < 40 * size;
  const felt = over && cursor.still < 0.5 ? { ...state, petUntil: state.clock + 1.2 } : state;
  if (state.doing !== 'rub') return interrupt({ ...felt, petUntil: state.clock + 1.2, petted: 0, stroke: 0 }, 'rub', [{ do: 'purr', motion: 'bellyRub' }, ...ENOUGH]);
  if (state.clock > felt.petUntil) return felt;
  const petted = state.petted + dt;
  const warm = need({ ...felt, petted }, { love: dt * 0.018, fun: dt * 0.006 }), loved = dice.chance(dt * 1.2) ? hearts(warm, dice, 1) : warm;
  if (cat.motion !== 'bellyRub' && cat.motion !== 'kick') return { ...loved, plan: [{ do: 'purr', motion: 'bellyRub' }, ...ENOUGH], stepT: 0, memo: null }; // still at it
  if (cat.motion === 'bellyRub' && petted > 5 && dice.chance(dt * 0.22)) return { ...loved, petted: 1, plan: [stay('kick', 1.5), { do: 'purr', motion: 'bellyRub' }, ...ENOUGH], stepT: 0 };
  return loved;
}

function enjoy(state, dt, dice) {
  const petted = state.petted + dt;
  const warm = need({ ...state, petted }, { love: dt * 0.012, fun: dt * 0.004 });
  const loved = dice.chance(dt * 1.5) ? hearts(warm, dice, 1) : warm;
  if (state.stepT === 0 || state.plan[0]?.do !== 'purr') return loved;
  if (petted > 7 && ['purrSit', 'purrLoaf'].includes(state.cat.motion) && dice.chance(dt * 0.16)) {
    return { ...loved, plan: [{ do: 'purr', motion: 'purrFlop' }, stay('roll', 2.5), stay('belly', 4), stay('flop', 4)], stepT: 0 };
  }
  if (petted > 16 && state.cat.motion === 'purrFlop' && dice.chance(dt * 0.12)) {
    return { ...loved, stroke: 0, petted: 0, plan: [stay('kick', 1.6), stay('belly', 3), stay('love', 2.4)], stepT: 0 };
  }
  return loved;
}

/** Menu choices: feed.*, play.*, place.*, climb.*, decor.*, ask.*, away.*, clear.*, undo, size.*, voice.*, lang.*, grab, met, note. */
function choose(state, id, tools) {
  const { dice } = tools, [group, name] = String(id).split('.');
  const set = (changes) => ({ ...state, settings: { ...state.settings, ...changes } });
  if (group === 'ask' && offers(group, name)) return ask(state, id, tools);
  if (group === 'feed' && offers(group, name) && FOOD[name]) return serve(state, name, tools);
  if (group === 'climb' && offers(group, name)) return hangSomewhere(noticing(state), name, tools);
  if (offers(group, name)) return offer(noticing(state), name, HELD.includes(name) || name === 'butterfly' ? atCursor(state, tools) : besideHer(state, tools, name));
  if (group === 'away') return takeAway(state, name);
  if (group === 'clear') return clearAway(state, name);
  if (group === 'undo') return bringBackLast(state);
  if (group === 'size' && Object.hasOwn(SIZES, name)) return set({ size: name });
  if (group === 'voice' && Object.hasOwn(VOICES, name)) return { ...set({ voice: name }), nextMeow: state.clock + (VOICES[name]?.[0] ?? 0) };
  if (group === 'lang' && ['en', 'sl'].includes(name)) return set({ lang: name });
  if (group === 'grab') return set({ grab: !state.settings.grab });
  if (group === 'met') return set({ met: true });
  if (group === 'note') return openNote(state, dice);
  return state;
}

/** What she is asked for. In the air it waits until she has landed; from the side of a window she jumps off for it. */
function ask(state, id, tools) {
  const { cat, grip, cursor } = state, name = id.split('.')[1], from = state.asked?.id === id ? state.asked.from : { x: cursor.x, y: cursor.y };
  if (grip) return state;
  if (cat.on === null) {
    const waits = { ...state, asked: { id, from } };
    return cat.wall ? interrupt(waits, 'fall', [{ do: 'air' }, stay('land', 0.36)]) : waits;
  }
  const free = { ...state, asked: null };
  return name === 'course' ? askCourse(free, tools) : interrupt(free, name, ASK[name](free, tools, from));
}

/** She looks up from whatever she is doing. */
function noticing(state) {
  if (['held', 'fall', 'crazy'].includes(state.doing) || state.cat.on === null) return state;
  const drowsy = state.cat.motion === 'sleep';
  return interrupt(state, 'notice', [stay(drowsy ? 'yawn' : 'sit', drowsy ? 1.6 : 0.3)]);
}

function atCursor(state, { world }) {
  const size = sizeOf(state);
  return { x: clamp(state.cursor.x, 40 * size, world.w - 40 * size), y: clamp(state.cursor.y, world.top + 30, world.floor - 60 * size) };
}

/** A piece from the panel finds its own place: it goes on with the row, hangs beside the nearest window, or stays in the air next to her. */
function hangSomewhere(state, kind, tools) {
  const size = sizeOf(state), { x, y } = besideHer(state, tools), beside = kind === 'scratcher' ? { x, y: tools.world.floor - 2 } : { x, y: y + 42 * size };
  const given = offer(state, kind, beside), piece = given.props.at(-1), others = given.props.slice(0, -1);
  return hangPiece(given, piece, jointNear(kind, state.cat.x, others, tools.world, size) ?? besideOthers(piece, beside, others, tools.world, size));
}

function besideOthers(piece, at, others, world, size) {
  const place = roomFor(piece, at, others, world, size);
  return jointFor(piece, place, others, world, size) ?? { ...place, tie: null };
}


/** Food from the menu: what she has begun or refused is full and fresh again, otherwise there is one more portion. */
function serve(state, kind, tools) {
  const size = sizeOf(state), same = state.props.filter((prop) => prop.kind === kind), { dice } = tools;
  const begun = same.find((prop) => !prop.hidden && (prop.left < 1 || prop.refused)) ?? (same.length >= PORTIONS ? same[0] : null);
  if (begun) {
    const full = say(setProp(state, begun.id, { left: 1, t: 0, refused: undefined, interest: 1 }), 'food');
    return [-9, 0, 9].reduce((next, dx) => addBit(next, 'spark', begun.x + dx * size, begun.y - dice.between(10, 18) * size, { vy: -16 * size, life: 0.7 }), full);
  }
  const { x, y } = besideHer(state, tools), aside = same.length * 30 * size * (x > state.cat.x ? 1 : -1), { w } = tools.world;
  const free = x + aside > 20 * size && x + aside < w - 20 * size ? x + aside : x - aside;
  return say(addProp(state.doing === 'eat' ? state : noticing(state), kind, free, y), 'food'); // who is eating may go on
}

/** Runs over everything that stands around. When there is nothing yet, a first course appears. */
function askCourse(state, tools) {
  const some = state.props.some((prop) => COURSE.includes(prop.kind) && (offers('place', prop.kind) || isFixed(prop.kind))), size = sizeOf(state), { world } = tools;
  const ready = some ? state : FIRST_COURSE.reduce((next, [kind, across, up]) => addProp(next, kind, across * world.w, world.floor - up * size, isFixed(kind) ? { on: IN_AIR } : {}), state);
  return interrupt(ready, 'course', [stay('front', some ? 0.4 : 1.2), ...coursePlan(ready)]);
}

const MANY = (kind) => Object.hasOwn(TOPS, kind); // these can be had several times

/** The oldest one makes room for a new one, but not while something hangs on it. */
const oldest = (some, props) => (some.find((prop) => !props.some((other) => other.tie?.to === prop.id)) ?? some[0]).id;

/** One toy of a kind at a time; choosing something held by the cursor again puts it away. */
function offer(state, kind, { x, y }, taken = false) {
  const same = state.props.filter((prop) => prop.kind === kind);
  if (MANY(kind)) {
    const all = state.props.filter((prop) => lasts(prop.kind)), full = same.length >= roomForKind(kind) ? same : all.length >= ALL ? all : null;
    const tooMany = full && oldest(full, state.props);
    return say(addProp(dropProp(state, tooMany), kind, x, y, { fresh: true, ...(isFixed(kind) ? { on: IN_AIR } : {}) }), 'news');
  }
  if (FOOD[kind]) return say(addProp({ ...state, props: state.props.filter((prop) => prop.kind !== kind || prop.left === 1).filter((prop, _, all) => prop.kind !== kind || all.filter((p) => p.kind === kind).indexOf(prop) < PORTIONS - 1) }, kind, x, y), 'food');
  const others = { ...state, props: state.props.filter((prop) => prop.kind !== kind && !(HELD.includes(kind) && HELD.includes(prop.kind))) };
  if (same.some((prop) => prop.held || kind === 'box' || kind === 'towel') && !taken) return { ...others, card: same.some((prop) => prop.held) ? null : state.card };
  const extra = HELD.includes(kind) ? { held: taken ? 'drag' : 'click' } : kind === 'mouse' ? { fuel: MOUSE_FUEL, heading: x > state.cat.x ? 1 : -1 } : kind === 'towel' ? { fresh: true } : {};
  const given = say(addProp(others, kind, x, y, extra), kind === 'churu' ? 'food' : 'news');
  return extra.held === 'click' ? withAdvice(given) : given;
}

/** Pulled out of the panel: it is in the hand at once and falls where it is let go. */
function take(state, { id, x, y }, tools) {
  const [group, name] = String(id).split('.');
  if (group === 'ask' || !offers(group, name)) return state;
  if (name === 'butterfly') return choose(state, id, tools);
  if (HELD.includes(name)) return offer(noticing(state), name, { x, y }, true);
  const given = offer(noticing(state), name, { x, y }, true), dy = (PIECES[name]?.h / 2 || 8) * sizeOf(state);
  return { ...given, grip: { what: given.props.at(-1).id, x, y, dx: 0, dy, moved: true } };
}

const ASK = {
  come: (state, tools, from) => [{ do: 'come', from }],
  sit: () => [stay('sit', 6, { face: 'cursor' }), stay('front', 19)],
  sleep: (state, tools) => [...(bedOf(state, tools) ? [stay('yawn', 2)] : []), ...restPlan(state, tools, 900)],
  belly: () => [stay('flop', 1), stay('roll', 1.6), stay('belly', 9), stay('flop', 3)],
  zoomies: (state, tools) => zoomies(state, tools, 6),
  speak: () => [effect('meow', { asked: true }), stay('meow', 0.9, { face: 'cursor' }), stay('sit', 2, { face: 'cursor' })],
  gift: (state, tools) => giftPlan(state, tools.dice.pick(['note', 'note', 'rose']), tools),
};

export function handle(before, event, tools) {
  const state = event.type === 'down' ? letHeldGo(before, 'click') : before; // also when the button was up again before the next picture
  if (event.type === 'choose') return choose(state, event.id, tools);
  if (event.type === 'take') return take(state, event, tools);
  if (event.type === 'down' && state.stolen) return { ...state, stolen: null, plan: state.plan.slice(1), stepT: 0, memo: null }; // a click gets the cursor back
  if (event.type === 'down') return state.card && !event.target ? { ...state, card: null } : { ...state, grip: event.target ? { what: event.target, x: event.x, y: event.y, moved: false } : null };
  if (event.type === 'up' && state.props.some((prop) => prop.held === 'drag')) return letHeldGo({ ...state, grip: null }, 'drag');
  if (event.type !== 'up' || !state.grip) return state;
  if (state.grip.moved) return letGo(state, tools);
  const { what, rub } = state.grip, free = { ...state, grip: null }, prop = propOf(state, what);
  if (rub) return free;
  if (what === 'cat') return tapCat(free, tools);
  return prop ? tapProp(free, prop, tools) : free;
}

export const headAtPoint = (state) => bodyPoint(state, 10, 29);
