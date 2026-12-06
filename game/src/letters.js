// The letter tiles: the bag they are drawn from, and what each letter is
// worth once it is sold as part of a word. A rack is just seven tiles from
// the bag; the bag refills itself when it runs dry.
import { CONFIG } from './config.js';
import { shuffled } from './random.js';

/** A fresh, shuffled bag: each letter as many times as the config holds. */
export function newBag(rng) {
  const tiles = [];
  for (const letter of Object.keys(CONFIG.bagCounts)) {
    const count = CONFIG.bagCounts[letter];
    for (let i = 0; i < count; i += 1) tiles.push(letter);
  }
  return shuffled(rng, tiles);
}

/**
 * Draw `n` tiles off the top of `bag`, reshuffling a fresh bag when it runs
 * out. Returns the drawn tiles and the bag that is left.
 */
export function drawTiles(rng, bag, n) {
  const drawn = [];
  let rest = bag;
  while (drawn.length < n) {
    if (rest.length === 0) rest = newBag(rng);
    drawn.push(rest.pop());
  }
  return { drawn, bag: rest };
}

/** What one letter is worth, by the config's Scrabble-like table. */
export function letterValue(letter) {
  const value = CONFIG.letterPoints[letter];
  return value === undefined ? 1 : value;
}

/** What a whole word is worth: its letters added up. */
export function wordValue(word) {
  let total = 0;
  for (let i = 0; i < word.length; i += 1) total += letterValue(word[i]);
  return total;
}

/** How many of each letter a word or a rack holds, as {A: 2, ...}. */
export function letterCounts(letters) {
  const counts = {};
  for (const letter of letters) {
    counts[letter] = (counts[letter] ?? 0) + 1;
  }
  return counts;
}

/** True when the letters in `rackCounts` can spell `word`. */
export function canSpell(word, rackCounts) {
  const need = letterCounts(word);
  for (const letter of Object.keys(need)) {
    if ((rackCounts[letter] ?? 0) < need[letter]) return false;
  }
  return true;
}
