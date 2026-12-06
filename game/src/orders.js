// Customer orders: what a customer asks for, what it pays, and whether a
// word fills it. Every order is grown from a real word in the list, so an
// order always has an answer in principle — the question is whether the
// rack on the counter agrees.
import { CONFIG } from './config.js';
import { WORDS } from './words.js';
import { pick, pickWeighted, randInt } from './random.js';

/** The word list, uppercased and grouped by length once at boot. */
const BY_LENGTH = {};
for (const word of WORDS) {
  const upper = word.toUpperCase();
  if (!BY_LENGTH[upper.length]) BY_LENGTH[upper.length] = [];
  BY_LENGTH[upper.length].push(upper);
}

/** Turn the config's weight tables into [[value, weight], ...] picks. */
function weightedEntries(weights) {
  return Object.entries(weights).map(([key, weight]) => [key, weight]);
}

/**
 * Build one order. A length and a kind are drawn by weight, a word of that
 * length is sampled, and the constraint letter is taken from that word, so
 * the order is always fillable. `force` pins {length, kind} — the day opens
 * with an any-3 order so the first rack almost always has a sale.
 */
export function makeOrder(rng, id, force = null) {
  const length = force?.length ?? Number(pickWeighted(
    rng,
    weightedEntries(CONFIG.orderLengthWeights).map(([len, w]) => [Number(len), w]),
  ));
  const kind = force?.kind ?? pickWeighted(rng, weightedEntries(CONFIG.orderKindWeights));
  const sample = pick(rng, BY_LENGTH[length]);
  let letter = null;
  if (kind === 'starts') letter = sample[0];
  else if (kind === 'ends') letter = sample[sample.length - 1];
  else if (kind === 'contains') letter = sample[randInt(rng, 1, sample.length - 2)];
  const reward = CONFIG.orderBase[length] + CONFIG.orderTypeBonus[kind];
  return { id, length, kind, letter, reward, sample };
}

/** The order the way a customer would say it out loud. */
export function orderText(order) {
  const n = order.length;
  if (order.kind === 'starts') return `${n} letters · starts with ${order.letter}`;
  if (order.kind === 'ends') return `${n} letters · ends with ${order.letter}`;
  if (order.kind === 'contains') return `${n} letters · has a ${order.letter} inside`;
  return `any ${n}-letter word`;
}

/** True when `word` fills this order: the right length, and the letter rule. */
export function fillsOrder(word, order) {
  if (word.length !== order.length) return false;
  if (order.kind === 'starts') return word[0] === order.letter;
  if (order.kind === 'ends') return word[word.length - 1] === order.letter;
  if (order.kind === 'contains') return word.slice(1, -1).includes(order.letter);
  return true;
}

/** The first order in `orders` that `word` fills, or null when none fits. */
export function matchingOrder(word, orders) {
  for (const order of orders) {
    if (fillsOrder(word, order)) return order;
  }
  return null;
}
