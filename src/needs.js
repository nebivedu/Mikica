import { HOUR, need } from './state.js';

const LASTS = { food: 7 * HOUR, energy: 3.5 * HOUR, fun: 2.5 * HOUR, love: 10 * HOUR }; // from full to empty
const FULL_SLEEP = 0.5 * HOUR;
export const HUNGRY = 0.35, FULL = 0.94, TIRED = 0.25;
export const ENOUGH_MEALS = 3, DIGESTING = 240; // that many meals within so many seconds are enough for a full cat
const FLOORS = { food: 0.05, fun: 0.05, love: 0.3 }; // she may sulk, but nothing bad ever happens to her

export const isNight = (hour) => hour >= 22.5 || hour < 7;
export const NOBODY = 240; // seconds without the user after which she keeps quiet and rather sleeps
export const DROWSY = 0.45;
/** Somebody is writing: the keyboard is used, the mouse is not. */
export const isTyping = ({ cursor }, { away }) => away < 4 && cursor.still > 6;
/** Whether a soft place makes her fall asleep; otherwise she only rests there. */
export const isDrowsy = ({ needs }, { world }) => needs.energy < DROWSY || isNight(world.hour) || world.away > NOBODY;

/** Slow changes over time; food, energy, fun and love are shares from 0 to 1. */
export function passTime(state, dt) {
  const { needs } = state;
  const asleep = state.cat.motion === 'sleep' || state.cat.motion === 'purrSleep';
  const down = (name, slower = 1) => (needs[name] > FLOORS[name] ? -dt / LASTS[name] / slower : 0);
  return need(state, {
    food: down('food', asleep ? 2 : 1), fun: down('fun', asleep ? 4 : 1), love: down('love', asleep ? 4 : 1),
    energy: asleep ? dt / FULL_SLEEP : -dt / LASTS.energy,
  });
}

export function moodOf({ food, energy, fun, love }) {
  if (food < HUNGRY) return 'hungry';
  if (energy < TIRED) return 'sleepy';
  if (fun < 0.25) return 'bored';
  return love > 0.8 ? 'loved' : 'happy';
}
