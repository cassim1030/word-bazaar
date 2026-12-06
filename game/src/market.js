// The market itself: the day, the rack, the coins, the streak, the shop.
// Pure state and rules — it knows nothing about the screen. The renderer
// reads this; input writes to it through these methods. Nothing in here
// draws, listens, or talks to the network.
import { CONFIG } from './config.js';
import { WORD_SET } from './words.js';
import { drawTiles, letterCounts, canSpell, wordValue } from './letters.js';
import { makeOrder, matchingOrder } from './orders.js';
import { makeRng } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export class Market {
  constructor(seed) {
    this.seed = seed;
    this.rng = makeRng(seed);
    this.screen = SCREEN_TITLE;
    this.reset();
  }

  reset() {
    this.rng = makeRng(this.seed);
    this.timeLeft = CONFIG.daySeconds;
    this.coins = 5; // opening till: one fresh rack, if the first rack is stuck
    this.streak = 0;
    this.bestStreak = 0;
    this.served = 0;
    this.bestWord = null;
    this.bestWordValue = 0;
    this.timeBuys = 0;
    this.sold = []; // newest first: {word, coins}
    this.message = '';
    this.messageKind = '';
    this.copied = false;
    this.typed = []; // rack indexes, in the order tapped
    this.targetOrderId = null;
    this.orders = [];
    this.nextOrderId = 1;
    // The day opens with an any-3 order, so the first rack almost always has a sale.
    this.orders.push(this.newOrder({ length: 3, kind: 'any' }));
    for (let i = 1; i < CONFIG.orderSlots; i += 1) {
      this.orders.push(this.newOrder());
    }
    this.bag = [];
    const firstDraw = drawTiles(this.rng, this.bag, CONFIG.rackSize);
    this.rack = firstDraw.drawn;
    this.bag = firstDraw.bag;
  }

  newOrder(force = null) {
    const order = makeOrder(this.rng, this.nextOrderId, force);
    this.nextOrderId += 1;
    return order;
  }

  /** The word spelled so far, as a string. */
  get currentWord() {
    return this.typed.map((index) => this.rack[index]).join('');
  }

  /** The rack letters not yet used by the typed word, as counts. */
  get rackCounts() {
    const used = new Set(this.typed);
    const counts = {};
    this.rack.forEach((letter, index) => {
      if (used.has(index)) return;
      counts[letter] = (counts[letter] ?? 0) + 1;
    });
    return counts;
  }

  /** The streak multiplier right now: +25% a serve, capped at x2. */
  get multiplier() {
    const steps = Math.max(0, this.streak);
    return Math.min(1 + CONFIG.streakStep * steps, CONFIG.streakCap);
  }

  startDay() {
    this.reset();
    this.screen = SCREEN_PLAY;
    this.say('Serve the customers before the day ends!', 'good');
  }

  /** One frame of the day clock; the day ends when it runs out. */
  tick(dt) {
    if (this.screen !== SCREEN_PLAY) return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.screen = SCREEN_OVER;
    }
  }

  say(text, kind = '') {
    this.message = text;
    this.messageKind = kind;
  }

  /** Tap a rack tile: add its letter to the word, or take it back off. */
  tapTile(index) {
    if (this.screen !== SCREEN_PLAY) return;
    const at = this.typed.indexOf(index);
    if (at >= 0) {
      this.typed.splice(at, 1);
      return;
    }
    if (this.typed.length < 7) this.typed.push(index);
  }

  /** Type a letter from the keyboard: use the first free tile holding it. */
  typeLetter(letter) {
    if (this.screen !== SCREEN_PLAY) return;
    const used = new Set(this.typed);
    for (let i = 0; i < this.rack.length; i += 1) {
      if (used.has(i)) continue;
      if (this.rack[i] !== letter) continue;
      this.typed.push(i);
      return;
    }
  }

  backspace() {
    this.typed.pop();
  }

  clearWord() {
    this.typed = [];
  }

  /** Tap an order card to aim at it (or tap again to release the aim). */
  tapOrder(id) {
    if (this.screen !== SCREEN_PLAY) return;
    this.targetOrderId = this.targetOrderId === id ? null : id;
  }

  /** The aimed-at order, when the typed word actually fills it. */
  targetedOrder() {
    if (this.targetOrderId === null) return null;
    const order = this.orders.find((o) => o.id === this.targetOrderId);
    if (!order) return null;
    return matchingOrder(this.currentWord, [order]) ? order : null;
  }

  breakStreak() {
    this.streak = 0;
  }

  /**
   * Serve the typed word. Returns 'sold' (filled an order) | 'sold-market'
   * (a real word no order wanted: it sells at its letter value, no bonus) |
   * 'not-a-word' | 'too-short' | 'idle'. A real word always sells, so the
   * stall is never stuck; the orders are where the money is.
   */
  serve() {
    if (this.screen !== SCREEN_PLAY) return 'idle';
    const word = this.currentWord;
    if (word.length < 3) {
      this.say('Spell at least 3 letters, then SERVE.', 'bad');
      return 'too-short';
    }
    if (!canSpell(word, letterCounts(this.rack))) {
      this.say('Those letters are not on your rack.', 'bad');
      return 'not-a-word';
    }
    if (!WORD_SET.has(word.toLowerCase())) {
      this.breakStreak();
      this.say(`${word} is not a word I know — try another.`, 'bad');
      return 'not-a-word';
    }
    const value = wordValue(word);
    const order = this.targetedOrder() ?? matchingOrder(word, this.orders);
    let earned;
    let result;
    if (order) {
      earned = Math.max(1, Math.round((value + order.reward) * this.multiplier));
      result = 'sold';
    } else {
      earned = value;
      result = 'sold-market';
    }
    this.coins += earned;
    this.streak += 1;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    this.served += 1;
    if (value > this.bestWordValue) {
      this.bestWordValue = value;
      this.bestWord = word;
    }
    this.sold.unshift({ word, coins: earned });
    if (this.sold.length > 8) this.sold.pop();
    if (order) {
      const streakNote = this.streak > 1
        ? ` · streak x${this.multiplier.toFixed(2).replace(/0$/, '')}`
        : '';
      this.say(`SOLD! ${word} — ${earned} coins${streakNote}`, 'good');
    } else {
      this.say(`Sold at market price — no order wanted ${word} (${earned} coins). Aim for an order card next time!`, 'good');
    }
    // Refill the rack with the tiles the word used, then replace the order.
    // Count the used tiles first: the refill runs before typed is cleared.
    const usedTiles = this.typed.length;
    const refill = drawTiles(this.rng, this.bag, usedTiles);
    this.bag = refill.bag;
    const kept = this.rack.filter((_, i) => !this.typed.includes(i));
    this.rack = kept.concat(refill.drawn);
    this.typed = [];
    if (order) {
      this.orders = this.orders.filter((o) => o.id !== order.id);
      this.orders.push(this.newOrder());
    }
    this.targetOrderId = null;
    return result;
  }

  /** Shop: throw the rack away and draw a fresh one. */
  buyFreshRack() {
    if (this.screen !== SCREEN_PLAY) return false;
    const price = CONFIG.shop.freshRack;
    if (this.coins < price) {
      this.say(`Fresh letters cost ${price} coins — you have ${this.coins}.`, 'bad');
      return false;
    }
    this.coins -= price;
    const fresh = drawTiles(this.rng, this.bag, CONFIG.rackSize);
    this.rack = fresh.drawn;
    this.bag = fresh.bag;
    this.typed = [];
    this.say('Fresh letters on the rack!', 'good');
    return true;
  }

  /** Shop: send one customer away and welcome a new one. */
  buyNewCustomer() {
    if (this.screen !== SCREEN_PLAY) return false;
    const price = CONFIG.shop.newCustomer;
    if (this.coins < price) {
      this.say(`A new customer costs ${price} coins — you have ${this.coins}.`, 'bad');
      return false;
    }
    this.coins -= price;
    const target = this.targetOrderId !== null
      ? this.orders.find((o) => o.id === this.targetOrderId)
      : this.orders[0];
    this.orders = this.orders.filter((o) => o !== target);
    this.orders.push(this.newOrder());
    this.targetOrderId = null;
    this.say('A new customer wanders in!', 'good');
    return true;
  }

  /** Shop: buy ten more seconds on the day. */
  buyExtraTime() {
    if (this.screen !== SCREEN_PLAY) return false;
    if (this.timeBuys >= CONFIG.maxTimeBuys) {
      this.say('The day can only stretch twice — make it count.', 'bad');
      return false;
    }
    const price = CONFIG.shop.extraTime;
    if (this.coins < price) {
      this.say(`Ten more seconds cost ${price} coins — you have ${this.coins}.`, 'bad');
      return false;
    }
    this.coins -= price;
    this.timeBuys += 1;
    this.timeLeft += CONFIG.shop.extraTimeSeconds;
    this.say(`+${CONFIG.shop.extraTimeSeconds} seconds! The day stretches a little.`, 'good');
    return true;
  }
}
