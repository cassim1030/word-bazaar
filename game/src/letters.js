// The tile bag and letter values: what a rack is drawn from, and what each
// letter is worth when it is sold as part of a word.
import { CONFIG } from './config.js';
import { shuffled } from './random.js';

/** A fresh bag: every letter as many times as the config holds, shuffled. */
export function newBag(rng) {
  const tiles = [];
  for (const [letter, count] of Object.entries(CONFIG.bagCounts)) {
    for (let i = 0; i < count; i += 1) tiles.push(letter);
  }
  return shuffled(rng, tiles);
}

/** Draw `n` tiles from `bag` (refilling and reshuffling it when it runs out). */
export function drawTiles(rng, bag, n) {
  const drawn = [];
  let current = bag;
  while (drawn.length < n) {
    if (current.length === 0) current = newBag(rng);
    drawn.push(current.pop());
  }
  return { drawn, bag: current };
}

/** The point value of one letter. */
export function letterValue(letter) {
  return CONFIG.letterPoints[letter] ?? 1;
}

/** The point value of a whole word: the sum of its letters. */
export function wordValue(word) {
  let total = 0;
  for (const letter of word) total += letterValue(letter);
  return total;
}

/** Letter counts of a word or a rack, as {A: 2, ...}. */
export function letterCounts(letters) {
  const counts = {};
  for (const letter of letters) counts[letter] = (counts[letter] ?? 0) + 1;
  return counts;
}

/** True when `word` can be spelled from the letters in `rackCounts`. */
export function canSpell(word, rackCounts) {
  const need = letterCounts(word);
  for (const [letter, count] of Object.entries(need)) {
    if ((rackCounts[letter] ?? 0) < count) return false;
  }
  return true;
}
