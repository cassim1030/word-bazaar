// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh market for a fixed stretch, steered by a simple
// autopilot — look for the best-paying word the rack can spell for an order,
// buy fresh letters when stuck — so the frame is what a real day looks like
// and the same seed always gives the same frame.
import { WORDS } from './words.js';
import { canSpell, letterCounts, wordValue } from './letters.js';
import { fillsOrder } from './orders.js';
import { SCREEN_OVER, SCREEN_PLAY } from './market.js';

// The autopilot steps the day in 30ths of a second, the way the frame loop
// does, and acts at a human pace: about one sale every few seconds, not one
// every blink — a day should read as a day a person could have played.
const STEP = 1 / 30;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;
const ACT_EVERY_PLAY = 2.5;
const ACT_EVERY_END = 4;

/** The word list, uppercased and grouped by length, for the solver. */
const BY_LENGTH = {};
for (const word of WORDS) {
  const upper = word.toUpperCase();
  if (!BY_LENGTH[upper.length]) BY_LENGTH[upper.length] = [];
  BY_LENGTH[upper.length].push(upper);
}

/**
 * The best word the rack can spell for any open order: the highest-value
 * one. When no order can be filled, the best word the rack can spell at
 * all — it still sells, at its letter value, so the stall is never stuck.
 * Returns {word, order} (order null for a market-price sale), or null when
 * the rack holds no word of 3 letters or more.
 */
export function findServe(market) {
  const rack = letterCounts(market.rack);
  let best = null;
  for (const order of market.orders) {
    const candidates = BY_LENGTH[order.length] ?? [];
    for (const word of candidates) {
      if (!fillsOrder(word, order)) continue;
      if (!canSpell(word, rack)) continue;
      const value = wordValue(word);
      if (best === null || value > best.value) best = { word, order, value };
    }
  }
  if (best !== null) return best;
  for (const word of WORDS) {
    const upper = word.toUpperCase();
    if (upper.length < 3) continue;
    if (!canSpell(upper, rack)) continue;
    const value = wordValue(upper);
    if (best === null || value > best.value) best = { word: upper, order: null, value };
  }
  return best;
}

/** Put `word` on the counter by tapping the rack tiles that hold its letters. */
export function spellWord(market, word) {
  market.clearWord();
  const used = new Set();
  for (const letter of word) {
    for (let i = 0; i < market.rack.length; i += 1) {
      if (used.has(i)) continue;
      if (market.rack[i] !== letter) continue;
      used.add(i);
      market.typed.push(i);
      break;
    }
  }
}

/** One autopilot decision: serve the best word, or buy fresh letters if stuck. */
function autopilot(market) {
  const serve = findServe(market);
  if (serve !== null) {
    spellWord(market, serve.word);
    market.serve();
    return;
  }
  if (market.coins >= 5) market.buyFreshRack();
}

/** Play the market forward `seconds` of game time, acting every `actEvery`. */
function simulate(market, seconds, actEvery) {
  let nextAct = 0;
  for (let t = 0; t < seconds && market.screen === SCREEN_PLAY; t += STEP) {
    market.tick(STEP);
    if (t >= nextAct) {
      autopilot(market);
      nextAct = t + actEvery;
    }
  }
}

/**
 * Set `market` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, market) {
  market.reset();
  if (name !== 'play' && name !== 'end') {
    return { screen: market.screen };
  }
  market.startDay();
  if (name === 'play') {
    simulate(market, PLAY_SECONDS, ACT_EVERY_PLAY);
    // Leave a word half-spelled on the counter so the frame shows the stall
    // mid-thought, not just after a sale.
    const serve = findServe(market);
    if (serve !== null) spellWord(market, serve.word.slice(0, 3));
    return { screen: SCREEN_PLAY };
  }
  simulate(market, END_LIMIT_SECONDS, ACT_EVERY_END);
  const screen = market.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY;
  return { screen };
}
