// STARLIGHT DRIFT — a small seeded random number generator.
//
// Every sector, starfield and planet feature comes from one of these, so a
// seed always deals the same sector. Mulberry32: short, fast, deterministic.

/** A seeded RNG: call next() for a float in [0, 1), range() for a range. */
export function makeRng(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  function range(min, max) {
    return min + next() * (max - min);
  }
  function pick(list) {
    return list[Math.floor(next() * list.length)];
  }
  function int(min, max) {
    return Math.floor(range(min, max + 1));
  }
  return { next, range, pick, int };
}
