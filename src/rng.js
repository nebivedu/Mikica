/** Always the same number from 0 to 1 for the same k, but without any pattern from one k to the next. */
export const scatter = (k) => { const v = Math.sin(k * 127.1) * 43758.5453; return v - Math.floor(v); };

/** Seeded dice (mulberry32): the same seed always gives the same day in Mikica's life, so tests can replay it. */
export function createDice(seed) {
  let now = seed >>> 0;
  const roll = () => {
    now = (now + 0x6d2b79f5) >>> 0;
    let t = now;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (low, high) => low + (high - low) * roll();
  return {
    roll, between,
    seed: () => now,
    chance: (share) => roll() < share,
    pick: (list) => list[Math.min(list.length - 1, Math.floor(roll() * list.length))],
    /** One of [{weight}], likelier the heavier it is; undefined when nothing has weight. */
    weighted: (list) => {
      const total = list.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
      if (total <= 0) return undefined;
      let left = roll() * total;
      return list.find((item) => item.weight > 0 && (left -= item.weight) <= 0) ?? list.findLast((item) => item.weight > 0);
    },
  };
}
