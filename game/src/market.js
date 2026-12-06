// The market itself: the day, the rack, the coins, the streak, the shop.
// Pure state and rules — it knows nothing about the screen. The renderer
// reads this; input writes to it through these methods.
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
    for (let i = 1; i < CONFIG.orderSlots; i += 1) this.orders.push(this.newOrder());
    this.bag = [];
    const { drawn, bag } = drawTiles(this.rng, this.bag, CONFIG.rackSize);
    this.rack = drawn;
    this.bag = bag;
  }

  newOrder(force = null) {
    const order = makeOrder(this.rng, this.nextOrderId, force);
    this.nextOrderId += 1;
    return order;
  }

  /** The word spelled so far, as a string. */
  get currentWord() {
    return this.typed.map((i) => this.rack[i]).join('');
  }

  /** The rack letters not yet used by the typed word. */
  get rackCounts() {
    const used = new Set(this.typed);
    const counts = {};
    this.rack.forEach((letter, i) => {
      if (!used.has(i)) counts[letter] = (counts[letter] ?? 0) + 1;
    });
    return counts;
  }

  /** The streak multiplier right now. */
  get multiplier() {
    return Math.min(1 + CONFIG.streakStep * Math.max(0, this.streak), CONFIG.streakCap);
  }

  startDay() {
    this.reset();
    this.screen = SCREEN_PLAY;
    this.say('Serve the customers before the day ends!', 'good');
  }

  /** One frame of the day clock. */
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
    if (at >= 0) this.typed.splice(at, 1);
    else if (this.typed.length < 7) this.typed.push(index);
  }

  /** Type a letter from the keyboard: use the first free tile holding it. */
  typeLetter(letter) {
    if (this.screen !== SCREEN_PLAY) return;
    const used = new Set(this.typed);
    for (let i = 0; i < this.rack.length; i += 1) {
      if (!used.has(i) && this.rack[i] === letter) {
        this.typed.push(i);
        return;
      }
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

  /** Serve the typed word. Returns 'sold' (filled an order) | 'sold-market'
   *  (a real word no order wanted: it sells at its letter value, no bonus) |
   *  'not-a-word' | 'too-short'. A real word always sells, so the stall is
   *  never stuck; the orders are where the money is. */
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
    const order = this.targetedOrder()
      ?? matchingOrder(word, this.orders);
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
      this.say(`SOLD! ${word} — ${earned} coins${this.streak > 1 ? ` · streak x${this.multiplier.toFixed(2).replace(/0$/, '')}` : ''}`, 'good');
    } else {
      this.say(`Sold at market price — no order wanted ${word} (${earned} coins). Aim for an order card next time!`, 'good');
    }
    // Refill the rack with the tiles the word used, then replace the order.
    const used = this.typed.length;
    const { drawn, bag } = drawTiles(this.rng, this.bag, used);
    this.bag = bag;
    const kept = this.rack.filter((_, i) => !this.typed.includes(i));
    this.rack = kept.concat(drawn);
    this.typed = [];
    if (order) {
      this.orders = this.orders.filter((o) => o.id !== order.id);
      this.orders.push(this.newOrder());
    }
    this.targetOrderId = null;
    return result;
  }

  targetedOrder() {
    if (this.targetOrderId === null) return null;
    const order = this.orders.find((o) => o.id === this.targetOrderId);
    if (!order) return null;
    return matchingOrder(this.currentWord, [order]) ? order : null;
  }

  breakStreak() {
    this.streak = 0;
  }

  /** Shop: throw the rack away and draw a fresh one. */
  buyFreshRack() {
    if (this.screen !== SCREEN_PLAY) return false;
    if (this.coins < CONFIG.shop.freshRack) {
      this.say(`Fresh letters cost ${CONFIG.shop.freshRack} coins — you have ${this.coins}.`, 'bad');
      return false;
    }
    this.coins -= CONFIG.shop.freshRack;
    const { drawn, bag } = drawTiles(this.rng, this.bag, CONFIG.rackSize);
    this.rack = drawn;
    this.bag = bag;
    this.typed = [];
    this.say('Fresh letters on the rack!', 'good');
    return true;
  }

  /** Shop: send one customer away and welcome a new one. */
  buyNewCustomer() {
    if (this.screen !== SCREEN_PLAY) return false;
    if (this.coins < CONFIG.shop.newCustomer) {
      this.say(`A new customer costs ${CONFIG.shop.newCustomer} coins — you have ${this.coins}.`, 'bad');
      return false;
    }
    this.coins -= CONFIG.shop.newCustomer;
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
    if (this.coins < CONFIG.shop.extraTime) {
      this.say(`Ten more seconds cost ${CONFIG.shop.extraTime} coins — you have ${this.coins}.`, 'bad');
      return false;
    }
    this.coins -= CONFIG.shop.extraTime;
    this.timeBuys += 1;
    this.timeLeft += CONFIG.shop.extraTimeSeconds;
    this.say(`+${CONFIG.shop.extraTimeSeconds} seconds! The day stretches a little.`, 'good');
    return true;
  }
}
