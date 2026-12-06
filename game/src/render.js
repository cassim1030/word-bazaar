// Everything the player sees: the title screen, the market stall, the end of
// the day. One canvas, one logical size (1280x800), drawn fresh every frame.
// It also owns the hit zones: every clickable thing registers its rectangle
// here, and main.js asks "what is at this point?".
import { CONFIG } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './market.js';
import { orderText, fillsOrder } from './orders.js';
import { letterValue } from './letters.js';
import { dayNumber } from './random.js';
import { buildShareText } from './share.js';

const { width: W, height: H } = CONFIG;
const C = CONFIG.colors;
const FONT = 'Trebuchet MS, Verdana, sans-serif';

/** This frame's clickable zones: {id, x, y, w, h}. */
export let zones = [];

function register(id, x, y, w, h) {
  zones.push({ id, x, y, w, h });
}

/** The topmost zone holding (x, y), or null when the tap hit nothing. */
export function zoneAt(x, y) {
  for (let i = zones.length - 1; i >= 0; i -= 1) {
    const z = zones[i];
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) return z.id;
  }
  return null;
}

/** A rounded-rectangle path, ready to fill or stroke. */
function panel(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function label(ctx, str, x, y, size, color, align = 'left', weight = '400') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** The striped awning along the top of the stall. */
function awning(ctx) {
  const stripe = 64;
  for (let x = 0; x < W; x += stripe) {
    ctx.fillStyle = (x / stripe) % 2 === 0 ? C.awningA : C.awningB;
    ctx.fillRect(x, 0, stripe, 18);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, 18, W, 3);
}

/** A little gold coin with a ¢ stamped on it. */
function coin(ctx, x, y, r) {
  ctx.fillStyle = C.goldDeep;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(x, y, r - 3, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, '¢', x, y + 1, r + 4, '#8a5a00', 'center', '700');
}

function button(ctx, id, x, y, w, h, text, opts = {}) {
  const { fill = C.gold, ink = C.ink, size = 22, disabled = false, sub = null } = opts;
  ctx.globalAlpha = disabled ? 0.45 : 1;
  panel(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2 - (sub ? 10 : 0), size, ink, 'center', '700');
  if (sub) label(ctx, sub, x + w / 2, y + h / 2 + 16, 14, ink, 'center');
  ctx.globalAlpha = 1;
  if (!disabled) register(id, x, y, w, h);
}

/** One letter tile, with its point value tucked in the corner. */
function tile(ctx, x, y, size, letter, used = false, ghost = false) {
  ctx.globalAlpha = ghost ? 0.35 : used ? 0.4 : 1;
  panel(ctx, x, y, size, size, 10);
  ctx.fillStyle = C.tile;
  ctx.fill();
  ctx.strokeStyle = C.tileEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  label(ctx, letter, x + size / 2, y + size / 2 - 4, size * 0.52, C.ink, 'center', '700');
  label(ctx, String(letterValue(letter)), x + size - 10, y + size - 12, 15, C.inkSoft, 'right', '700');
  ctx.globalAlpha = 1;
}

/** An empty slot on the counter: a dashed outline where a letter will go. */
function emptySlot(ctx, x, y, size) {
  ctx.globalAlpha = 0.35;
  panel(ctx, x, y, size, size, 10);
  ctx.strokeStyle = '#7fa8a1';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

/** One customer's card: what they want, what it pays, and whether it fits. */
function orderCard(ctx, market, order, x, y, w, h) {
  const word = market.currentWord;
  const fits = word.length >= 3 && fillsOrder(word, order);
  const targeted = market.targetOrderId === order.id;
  panel(ctx, x, y, w, h, 14);
  ctx.fillStyle = fits ? '#e2f5e9' : targeted ? '#efe9ff' : C.card;
  ctx.fill();
  ctx.strokeStyle = fits ? C.green : targeted ? C.purple : C.cardEdge;
  ctx.lineWidth = targeted || fits ? 4 : 2;
  ctx.stroke();
  label(ctx, 'CUSTOMER WANTS', x + 18, y + 24, 14, C.inkSoft, 'left', '700');
  label(ctx, orderText(order), x + 18, y + 58, 23, C.ink, 'left', '700');
  label(ctx, 'pays', x + 18, y + 100, 15, C.inkSoft);
  coin(ctx, x + 62, y + 100, 12);
  label(ctx, String(order.reward), x + 80, y + 100, 22, C.ink, 'left', '700');
  const hint = fits ? '✓ your word fits!' : targeted ? 'aiming here' : 'tap to aim';
  label(ctx, hint, x + w - 18, y + 100, 15, fits ? C.green : C.inkSoft, 'right', '700');
  register(`order-${order.id}`, x, y, w, h);
}

/** A translucent rounded panel for the bottom band of the play screen. */
function band(ctx, x, y, w, h) {
  panel(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fill();
}

/** The strip across the top: name, day timer, coins, streak, mute. */
function drawTopBar(ctx, market) {
  awning(ctx);
  label(ctx, 'WORD BAZAAR', 28, 46, 30, C.cream, 'left', '800');
  label(ctx, 'a little shop that sells words', 268, 48, 15, '#9fc4bd', 'left', '400');
  const barX = 470;
  const barY = 34;
  const barW = 340;
  const barH = 20;
  const frac = Math.max(0, market.timeLeft / CONFIG.daySeconds);
  panel(ctx, barX, barY, barW, barH, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fill();
  panel(ctx, barX, barY, Math.max(20, barW * frac), barH, 10);
  ctx.fillStyle = market.timeLeft <= 10 ? C.red : C.gold;
  ctx.fill();
  const mm = Math.floor(market.timeLeft / 60);
  const ss = String(Math.floor(market.timeLeft % 60)).padStart(2, '0');
  label(ctx, `${mm}:${ss}`, barX + barW / 2, barY + barH / 2, 15, '#ffffff', 'center', '700');
  label(ctx, 'DAY ENDS', barX + barW + 12, barY + barH / 2, 13, '#9fc4bd', 'left', '700');
  coin(ctx, 950, 44, 15);
  label(ctx, String(market.coins), 972, 44, 26, C.gold, 'left', '800');
  const streakText = market.streak > 1
    ? `🔥 streak ${market.streak} · x${market.multiplier.toFixed(2).replace(/0$/, '')}`
    : 'no streak yet';
  label(ctx, streakText, 1050, 44, 16, '#ffd9a0', 'left', '700');
  button(ctx, 'mute', 1216, 28, 40, 32, '♪', { fill: '#1d5a55', ink: C.cream, size: 18 });
}

/** The playing screen: orders, the word on the counter, the rack, the shop. */
function drawPlay(ctx, market) {
  drawTopBar(ctx, market);
  // The three customers waiting at the counter.
  const cardW = 400;
  const cardH = 140;
  const gap = 16;
  market.orders.forEach((order, i) => {
    orderCard(ctx, market, order, 24 + i * (cardW + gap), 86, cardW, cardH);
  });
  // The word being spelled, letter by letter.
  label(ctx, 'YOUR WORD — tap tiles or type', 28, 258, 16, '#9fc4bd', 'left', '700');
  const wordSize = 72;
  const wordGap = 8;
  const word = market.currentWord;
  for (let i = 0; i < 7; i += 1) {
    const x = 24 + i * (wordSize + wordGap);
    if (i < word.length) {
      tile(ctx, x, 276, wordSize, word[i]);
    } else {
      emptySlot(ctx, x, 276, wordSize);
    }
  }
  button(ctx, 'serve', 620, 276, 240, 72, 'SERVE ✓', { fill: C.green, ink: '#ffffff', size: 26, disabled: word.length < 3 });
  button(ctx, 'clear', 876, 276, 130, 72, 'CLEAR', { fill: C.creamDim, size: 20 });
  label(ctx, 'Enter serves · Backspace takes a letter back · Esc clears', 620, 368, 14, '#9fc4bd', 'left');
  // The rack of seven tiles.
  label(ctx, 'YOUR RACK', 28, 410, 16, '#9fc4bd', 'left', '700');
  const rackSize = 88;
  const rackGap = 12;
  const rackW = 7 * rackSize + 6 * rackGap;
  const rackX = (W - rackW) / 2;
  market.rack.forEach((letter, i) => {
    const used = market.typed.includes(i);
    const x = rackX + i * (rackSize + rackGap);
    tile(ctx, x, 428, rackSize, letter, used);
    if (!used) register(`tile-${i}`, x, 428, rackSize, rackSize);
  });
  // What the stall has to say right now.
  if (market.message) {
    const color = market.messageKind === 'bad' ? '#ff9d8a' : market.messageKind === 'good' ? '#9fe8bd' : C.cream;
    label(ctx, market.message, W / 2, 548, 20, color, 'center', '700');
  }
  // Bottom band: the shop, the day so far, and what just sold.
  band(ctx, 24, 576, 396, 176);
  label(ctx, 'STALL SHOP', 44, 604, 16, C.gold, 'left', '700');
  const shop = CONFIG.shop;
  const shopRow = (id, y, name, price, afford) => {
    button(ctx, id, 44, y, 356, 44, name, {
      fill: afford ? C.shop : '#3a4a47',
      ink: afford ? C.ink : '#8aa39e',
      size: 17,
    });
    label(ctx, `${price}¢`, 44 + 356 - 16, y + 22, 17, afford ? C.goldDeep : '#8aa39e', 'right', '700');
  };
  shopRow('shop-fresh', 620, 'Fresh letters — new rack', shop.freshRack, market.coins >= shop.freshRack);
  shopRow('shop-customer', 672, 'New customer — swap an order', shop.newCustomer, market.coins >= shop.newCustomer);
  shopRow('shop-time', 724, `+${shop.extraTimeSeconds}s — stretch the day (${CONFIG.maxTimeBuys - market.timeBuys} left)`, shop.extraTime, market.coins >= shop.extraTime && market.timeBuys < CONFIG.maxTimeBuys);
  label(ctx, `DAY #${dayNumber()}`, 460, 604, 16, '#9fc4bd', 'left', '700');
  label(ctx, `orders served  ${market.served}`, 460, 640, 20, C.cream, 'left', '700');
  const best = market.bestWord ? `${market.bestWord}  (${market.bestWordValue} pts)` : '—';
  label(ctx, `best word  ${best}`, 460, 676, 20, C.cream, 'left', '700');
  label(ctx, `best streak  ${market.bestStreak}`, 460, 712, 20, C.cream, 'left', '700');
  label(ctx, 'One seed, one day: every player', 460, 742, 13, '#7fa8a1', 'left');
  label(ctx, 'gets the same racks and customers.', 460, 760, 13, '#7fa8a1', 'left');
  band(ctx, 860, 576, 396, 176);
  label(ctx, 'JUST SOLD', 880, 604, 16, C.gold, 'left', '700');
  if (market.sold.length === 0) {
    label(ctx, 'Nothing sold yet — the stall is waiting.', 880, 640, 16, '#9fc4bd', 'left');
  } else {
    market.sold.slice(0, 5).forEach((sale, i) => {
      label(ctx, sale.word, 880, 640 + i * 22, 17, C.cream, 'left', '700');
      label(ctx, `+${sale.coins}¢`, 1236, 640 + i * 22, 17, C.gold, 'right', '700');
    });
  }
  label(ctx, 'M mute · keyboard: type letters, Enter to serve', W / 2, 784, 13, '#7fa8a1', 'center');
}

/** The title screen: the stall's sign, the rules, and the two ways to play. */
function drawTitle(ctx, market) {
  ctx.fillStyle = C.bgDeep;
  ctx.fillRect(0, 0, W, H);
  awning(ctx);
  panel(ctx, 240, 70, 800, 660, 20);
  ctx.fillStyle = C.cream;
  ctx.fill();
  ctx.strokeStyle = C.tileEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  label(ctx, 'WORD BAZAAR', 640, 150, 72, C.ink, 'center', '800');
  label(ctx, 'A little shop that sells words.', 640, 200, 24, C.inkSoft, 'center', '400');
  const rules = [
    ['🛍️', 'Customers want words.', 'Each one asks for a word of a length, starting with or holding a letter.'],
    ['🔤', 'Spell it from your rack.', 'Tap the letter tiles or type. Any real word sells — one that fits an order pays much more.'],
    ['🪙', 'Sell words, earn coins.', 'Longer words and rare letters pay more. A streak multiplies the till.'],
    ['⏳', 'One day: 90 seconds.', 'Spend coins in the shop: fresh letters, a new customer, ten more seconds.'],
  ];
  rules.forEach(([icon, head, body], i) => {
    const y = 250 + i * 62;
    label(ctx, icon, 300, y, 30, C.ink, 'left');
    label(ctx, head, 350, y - 12, 21, C.ink, 'left', '700');
    label(ctx, body, 350, y + 14, 16, C.inkSoft, 'left');
  });
  label(ctx, `Today is day #${dayNumber()} — the same racks and customers for every player.`, 640, 516, 15, C.inkSoft, 'center');
  button(ctx, 'start-today', 340, 544, 600, 64, "▶  PLAY TODAY'S DAY", { fill: C.green, ink: '#ffffff', size: 26 });
  button(ctx, 'start-practice', 340, 622, 600, 48, 'Practice — a random day', { fill: C.creamDim, size: 18 });
  label(ctx, 'Keyboard + mouse · no install · no network · words: 4,500 common English words', 640, 700, 13, C.inkSoft, 'center');
  register('mute', 1216, 28, 40, 32);
}

/** The end of the day: the till, the stats, and the share card. */
function drawOver(ctx, market) {
  drawPlay(ctx, market);
  ctx.fillStyle = 'rgba(10, 30, 28, 0.82)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 300, 96, 680, 612, 20);
  ctx.fillStyle = C.cream;
  ctx.fill();
  ctx.strokeStyle = C.tileEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  label(ctx, 'THE DAY IS DONE', 640, 156, 40, C.ink, 'center', '800');
  label(ctx, 'The stall shuts its shutters. Count the till:', 640, 196, 18, C.inkSoft, 'center');
  coin(ctx, 560, 252, 26);
  label(ctx, String(market.coins), 596, 252, 52, C.goldDeep, 'left', '800');
  label(ctx, 'coins earned', 596, 290, 16, C.inkSoft, 'left');
  const stats = [
    ['Orders served', String(market.served)],
    ['Best word', market.bestWord ? `${market.bestWord} (${market.bestWordValue} pts)` : '—'],
    ['Best streak', String(market.bestStreak)],
    ['Day', `#${dayNumber()}`],
  ];
  stats.forEach(([name, value], i) => {
    const y = 336 + i * 36;
    label(ctx, name, 380, y, 19, C.inkSoft, 'left');
    label(ctx, value, 900, y, 19, C.ink, 'right', '700');
  });
  // The share card, word for word what COPY puts on the clipboard.
  const lines = buildShareText(market).split('\n');
  panel(ctx, 360, 492, 560, 96, 12);
  ctx.fillStyle = '#f3e7c8';
  ctx.fill();
  lines.forEach((line, i) => {
    label(ctx, line, 640, 512 + i * 22, 16, C.ink, 'center', i === 0 ? '700' : '400');
  });
  button(ctx, 'copy', 360, 604, 270, 52, '⧉  COPY RESULTS', { fill: C.purple, ink: '#ffffff', size: 19 });
  button(ctx, 'again', 650, 604, 270, 52, '↻  NEW DAY', { fill: C.green, ink: '#ffffff', size: 19 });
  if (market.copied) label(ctx, '✓ copied to clipboard', 495, 676, 15, C.green, 'center', '700');
  label(ctx, 'Share your till — can a friend beat your stall?', 640, 684, 15, C.inkSoft, 'center');
}

/** Draw the whole game for this frame. */
export function draw(ctx, market, muted) {
  zones = [];
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  if (market.screen === SCREEN_TITLE) drawTitle(ctx, market);
  else if (market.screen === SCREEN_OVER) drawOver(ctx, market);
  else drawPlay(ctx, market);
  if (muted) label(ctx, 'muted', 1216, 70, 12, '#9fc4bd', 'center');
}
