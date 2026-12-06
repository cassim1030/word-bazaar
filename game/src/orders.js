// Customer orders: what a customer wants, what it pays, and whether a word
// fills it. Every order is built from a real word in the list, so an order is
// always answerable in principle — the question is whether your rack agrees.
import { CONFIG } from './config.js';
import { WORDS } from './words.js';
import { pick, pickWeighted, randInt } from './random.js';

/** Words of one length, grouped once at boot for order sampling. */
const BY_LENGTH = {};
for (const word of WORDS) {
  const upper = word.toUpperCase();
  (BY_LENGTH[upper.length] ??= []).push(upper);
}

/**
 * Make one order: pick a length, pick a word of that length, then pick a
 * constraint that word satisfies. `force` pins {length, kind} — the day opens
 * with an any-3 order so the first rack almost always has a sale.
 */
export function makeOrder(rng, id, force = null) {
  const length = force?.length ?? pickWeighted(
    rng,
    Object.entries(CONFIG.orderLengthWeights).map(([len, w]) => [Number(len), w]),
  );
  const kind = force?.kind ?? pickWeighted(
    rng,
    Object.entries(CONFIG.orderKindWeights).map(([k, w]) => [k, w]),
  );
  const sample = pick(rng, BY_LENGTH[length]);
  let letter = null;
  if (kind === 'starts') letter = sample[0];
  else if (kind === 'ends') letter = sample[sample.length - 1];
  else if (kind === 'contains') letter = sample[randInt(rng, 1, sample.length - 2)];
  const reward = CONFIG.orderBase[length] + CONFIG.orderTypeBonus[kind];
  return { id, length, kind, letter, reward, sample };
}

/** The order as a customer would say it. */
export function orderText(order) {
  const n = order.length;
  if (order.kind === 'starts') return `${n} letters · starts with ${order.letter}`;
  if (order.kind === 'ends') return `${n} letters · ends with ${order.letter}`;
  if (order.kind === 'contains') return `${n} letters · has a ${order.letter} inside`;
  return `any ${n}-letter word`;
}

/** True when `word` fills this order (length, and the letter rule). */
export function fillsOrder(word, order) {
  if (word.length !== order.length) return false;
  if (order.kind === 'starts') return word[0] === order.letter;
  if (order.kind === 'ends') return word[word.length - 1] === order.letter;
  if (order.kind === 'contains') return word.slice(1, -1).includes(order.letter);
  return true;
}

/** The first order in `orders` that `word` fills, or null. */
export function matchingOrder(word, orders) {
  for (const order of orders) {
    if (fillsOrder(word, order)) return order;
  }
  return null;
}
