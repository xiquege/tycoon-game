// Seeded random numbers (mulberry32). Screenshot scenes and tests replay
// exactly off a fixed seed; live play seeds from the clock instead.

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export class RNG {
  constructor(seed) {
    this.next = mulberry32(seed);
  }
  /** A float in [0, 1). */
  float() { return this.next(); }
  /** A float in [min, max). */
  range(min, max) { return min + this.next() * (max - min); }
  /** An integer in [min, max], both ends included. */
  int(min, max) { return Math.floor(this.range(min, max + 1)); }
  /** One element of a list, chosen uniformly. */
  pick(list) { return list[this.int(0, list.length - 1)]; }
  /** True with probability p. */
  chance(p) { return this.next() < p; }
}
