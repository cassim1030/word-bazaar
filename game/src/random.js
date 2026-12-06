// Seeded randomness. One tiny generator (mulberry32) drives the whole game:
// the same seed always deals the same racks, the same customers, the same
// day. Nothing in the game calls Math.random, so a day is replayable and a
// screenshot is reproducible.
export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number between `min` and `max`, both ends included. */
export function randInt(rng, min, max) {
  const span = max - min + 1;
  return min + Math.floor(rng() * span);
}

/** One item of `items`, each equally likely. */
export function pick(rng, items) {
  const at = Math.floor(rng() * items.length);
  return items[at];
}

/**
 * A weighted draw: `entries` is [[value, weight], ...]; a heavier weight
 * wins more often. Falls back to the last entry if rounding leaves a gap.
 */
export function pickWeighted(rng, entries) {
  let total = 0;
  for (const entry of entries) total += entry[1];
  let roll = rng() * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return entries[entries.length - 1][0];
}

/** A shuffled copy of `items` (Fisher-Yates); the original is untouched. */
export function shuffled(rng, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const held = out[i];
    out[i] = out[j];
    out[j] = held;
  }
  return out;
}

/**
 * The number of the day a date falls on: whole days since 1970-01-01 UTC.
 * One date, one number — so every player shares one seed per day.
 */
export function dayNumber(date = new Date()) {
  const startOfDay = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor(startOfDay / 86400000);
}
