import { headAt } from './drawcat.js';
import { roomOver, placeBubble } from './bubble.js';
import { isTyping, NOBODY } from './needs.js';
import { FOOD } from './plans.js';
import { createDice } from './rng.js';
import { SAYS } from './says.js';
import { bodyPoint, propOf, sizeOf } from './state.js';

/** How much she talks: how long she waits between two bubbles about the same thing, and how often she says something at all. */
const TALKATIVE = Object.freeze({ off: null, quiet: { wait: 2.6, often: 0.5 }, normal: { wait: 1, often: 1 }, chatty: { wait: 0.6, often: 1.6 } });
/** Seconds from one bubble about a thing to the next, and how likely one is. Everything else she says every time. */
const RHYTHM = Object.freeze({
  purr: [3.2, 6.5], belly: [2.8, 5.5], kick: [1.5, 3], munch: [2.4, 4], crunch: [2.4, 4], slurp: [2.4, 4.5], churu: [2.4, 4.5], snore: [9, 24], yawn: [6, 9], knead: [6, 12, 0.6], chirp: [2.4, 4], claw: [3, 6, 0.8],
  wash: [18, 45, 0.35], love: [10, 20, 0.5], box: [14, 40, 0.6], caught: [4, 9, 0.7], puzzled: [6, 12, 0.8], greet: [2, 4], steal: [2, 3.5], oof: [8, 20, 0.6], zoom: [3, 6], wild: [4, 7], food: [2, 4], news: [2, 4], sneeze: [2, 4],
});
/** What a movement makes her say while it lasts. */
const WHILE = Object.freeze({
  sleep: 'snore', yawn: 'yawn', knead: 'knead', chatter: 'chirp', kick: 'kick', bellyRub: 'belly', claw: 'claw', drink: 'slurp', lick: 'churu', love: 'love', box: 'box', duck: 'box',
  groom: 'wash', groomChest: 'wash', groomSide: 'wash', groomLeg: 'wash',
});
const FIRST = 0.4, FIRST_SNORE = 3; // seconds into a movement before she says something about it
const BREATHER = 0.7;               // seconds without a bubble before she says something just by herself
const IN = 0.12, OUT = 0.25;        // seconds in which a bubble comes and goes
const LEASH = 2.5;                  // dots she may move under a bubble before it follows, so that it does not tremble
const OVER_HEAD = 20;               // dots from the middle of her head to above her ears
const FINEST = 1.5;                 // points; smaller dots nobody can read

/** Seconds a line stays: long enough to read it. */
const lastsFor = (text) => Math.min(2.8, 1.5 + 0.08 * text.length);
/** How big the dots of a bubble are; she can be smaller, her words cannot. */
export const bubbleDot = (state) => Math.max(FINEST, sizeOf(state));

/** Above her ears, also when she climbs and her body is turned. */
function overHead(state) {
  const { pose } = state, [hx, hy] = headAt(pose), [mx, my] = [(pose.hipX + pose.chestX) / 2, (pose.hipY + pose.chestY) / 2];
  const [c, s] = [Math.cos(pose.spin), Math.sin(pose.spin)];
  return bodyPoint(state, mx + (hx - mx) * c - (hy - my) * s, my + (hx - mx) * s + (hy - my) * c + OVER_HEAD);
}

function goalOfBubble(state, under) {
  const head = overHead(state);
  return under ? { x: head.x, y: state.cat.y + 5 * sizeOf(state) } : head;
}

/** Keeps the bubble at her head without following every breath. */
function carried(state) {
  const { bubble } = state, goal = goalOfBubble(state, bubble.under), far = Math.hypot(goal.x - bubble.x, goal.y - bubble.y), slack = LEASH * sizeOf(state);
  if (far <= slack) return state;
  const f = 1 - slack / far;
  return { ...state, bubble: { ...bubble, x: bubble.x + (goal.x - bubble.x) * f, y: bubble.y + (goal.y - bubble.y) * f } };
}

/** What she is doing right now makes her say something, even if nobody asked. */
function hum(state) {
  const { cat, plan, memo } = state, { motion } = cat;
  if (cat.motionT < (motion === 'sleep' ? FIRST_SNORE : FIRST)) return undefined;
  if (motion.startsWith('purr')) return 'purr';
  if (motion === 'climb') return memo?.clawed > 0 ? 'claw' : undefined;
  if (motion !== 'eat') return WHILE[motion];
  const { kind } = propOf(state, plan[0]?.id) ?? {};
  return kind === 'churu' ? 'churu' : FOOD[kind]?.says;
}

function speak(state, topic, { world, dice }) {
  const { look, [state.settings.lang]: lines } = SAYS[topic], last = state.said[topic];
  const text = dice.pick(lines.filter((line) => line !== last)), dot = bubbleDot(state), { clock } = state;
  const under = goalOfBubble(state, false).y - roomOver({ text, look }, dot) < world.top;
  const bubble = { topic, text, look, under, ...goalOfBubble(state, under), since: clock, until: clock + lastsFor(text) };
  return { ...state, bubble, said: { ...state.said, [topic]: text } };
}

/** Whether she feels like saying it; either way she thinks about something else for a while. */
function mayBe(state, topic, { dice }) {
  const { wait, often } = TALKATIVE[state.settings.voice], [low, high, chance = 1] = RHYTHM[topic] ?? [0, 0];
  const next = { ...state, hush: { ...state.hush, [topic]: state.clock + dice.between(low, high) * wait } };
  return [next, dice.chance(Math.min(1, chance * often))];
}

/** What she was asked to say or what just happened comes first, then what she does. */
function talked(before, tools) {
  const { world } = tools, { cat, wish } = before;
  const state = before.wish ? { ...before, wish: null } : before;
  if (state.card || cat.x < 0 || cat.x > world.w || cat.y < world.top) return state.bubble ? { ...state, bubble: null } : state;
  const shown = state.bubble && state.clock < state.bubble.until ? carried(state) : state.bubble ? { ...state, bubble: null, spokeAt: state.clock } : state;
  if (wish?.asked) return speak(shown, wish.topic, tools);
  if (!TALKATIVE[state.settings.voice] || isTyping(state, world) || world.away > NOBODY) return shown;
  const topic = wish?.topic ?? (shown.bubble || state.clock - state.spokeAt < BREATHER ? undefined : hum(state));
  if (!topic || state.clock < (state.hush[topic] ?? 0)) return shown;
  const [next, says] = mayBe(shown, topic, tools);
  return says ? speak(next, topic, tools) : next;
}

/** Her speech bubble at this moment, and where on the screen it is. */
export function talk(before, { world }) {
  const tools = { world, dice: createDice(before.seed + before.count + 1) }; // dice of its own: how much she talks does not change what she does
  const state = talked(before, tools), { bubble } = state;
  return bubble ? { ...state, bubble: { ...bubble, ...placeBubble(bubble, world, bubbleDot(state)) } } : state;
}

/** Corners of her bubble and how much of it is to be seen, or null. */
export function bubbleNow(state) {
  const { bubble, clock } = state;
  if (!bubble) return null;
  const f = Math.min(1, (clock - bubble.since) / IN), dot = bubbleDot(state), rise = (bubble.under ? -3 : 3) * dot * (1 - f), up = ({ x, y }) => ({ x, y: y + rise });
  return { ...bubble, dot, opacity: Math.max(0, Math.min(f, (bubble.until - clock) / OUT)), box: up(bubble.box), tail: up(bubble.tail) };
}

/** Seconds until her bubble looks different: at once while it comes or goes, else not before it goes. */
export function bubbleRests({ bubble, clock }) {
  if (!bubble) return Infinity;
  return clock - bubble.since < IN ? 0 : Math.max(0, bubble.until - OUT - clock);
}
