// Boot and the frame loop. ?seed=N fixes the day. ?shot=start|play|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { CONFIG } from './config.js';
import { Market, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './market.js';
import { draw, zoneAt } from './render.js';
import { ACTION, wireInput } from './input.js';
import { sfx, toggleMute, isMuted } from './sound.js';
import { stageShot } from './shots.js';
import { dayNumber } from './random.js';
import { buildShareText } from './share.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

// The day's seed: ?seed=N when given, otherwise today's date.
const seedParam = Number(params.get('seed'));
const seed = Number.isInteger(seedParam) ? seedParam : dayNumber();
let market = new Market(seed);
let lastStatus = '';

const shot = params.get('shot');
if (shot) runShot(shot);

// Fit the 1280x800 board into the window, keeping its shape.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / CONFIG.width, window.innerHeight / CONFIG.height);
  canvas.style.width = `${Math.floor(CONFIG.width * scale)}px`;
  canvas.style.height = `${Math.floor(CONFIG.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

/** Keep the screen-reader status line in step with the game. */
function announce() {
  let text;
  if (market.screen === SCREEN_TITLE) {
    text = 'Word Bazaar. A little shop that sells words. Press Enter to play today\'s day.';
  } else if (market.screen === SCREEN_OVER) {
    text = `The day is done. You earned ${market.coins} coins and served ${market.served} orders.`;
  } else {
    text = `${market.message} Coins ${market.coins}. ${Math.ceil(market.timeLeft)} seconds left.`;
  }
  if (text !== lastStatus) {
    statusEl.textContent = text;
    lastStatus = text;
  }
}

/** Start a fresh day: today's date for the daily game, random for practice. */
function freshDay(daily) {
  market = daily ? new Market(dayNumber()) : new Market(Date.now() % 2147483647);
  market.startDay();
  sfx.click();
}

/** A shop purchase: a coin sound when it goes through, an error when not. */
function shopBuy(ok) {
  if (ok) sfx.coin();
  else sfx.error();
}

function onAction(action, arg) {
  if (action === ACTION.MUTE) {
    toggleMute();
    return;
  }
  if (market.screen === SCREEN_TITLE) {
    if (action === ACTION.START_TODAY || action === ACTION.SERVE) {
      freshDay(true);
    } else if (action === ACTION.START_PRACTICE) {
      freshDay(false);
    }
    return;
  }
  if (market.screen === SCREEN_OVER) {
    if (action === ACTION.AGAIN || action === ACTION.SERVE) {
      freshDay(false);
    } else if (action === ACTION.COPY) {
      copyResults();
    }
    return;
  }
  // Playing.
  playAction(action, arg);
}

/** What an action does while a day is running. */
function playAction(action, arg) {
  switch (action) {
    case ACTION.LETTER:
      market.typeLetter(arg);
      sfx.click();
      break;
    case ACTION.TAP_TILE:
      market.tapTile(arg);
      sfx.click();
      break;
    case ACTION.TAP_ORDER:
      market.tapOrder(arg);
      sfx.click();
      break;
    case ACTION.SERVE: {
      const result = market.serve();
      if (result === 'sold' || result === 'sold-market') sfx.coin();
      else if (result !== 'idle') sfx.error();
      break;
    }
    case ACTION.BACKSPACE:
      market.backspace();
      break;
    case ACTION.CLEAR:
      market.clearWord();
      break;
    case ACTION.SHOP_FRESH:
      shopBuy(market.buyFreshRack());
      break;
    case ACTION.SHOP_CUSTOMER:
      shopBuy(market.buyNewCustomer());
      break;
    case ACTION.SHOP_TIME:
      shopBuy(market.buyExtraTime());
      break;
    default:
      break;
  }
}

async function copyResults() {
  const text = buildShareText(market);
  try {
    await navigator.clipboard.writeText(text);
    market.copied = true;
    sfx.coin();
  } catch {
    // Clipboard unavailable (permissions, headless): show the card instead.
    market.copied = false;
    market.say('Copy blocked — the card above is yours to quote.', 'bad');
  }
}

wireInput(canvas, zoneAt, onAction);

// A debug hook for local testing: window.__market always reads the current day.
Object.defineProperty(window, '__market', { get: () => market });

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  market.tick(dt);
  draw(ctx, market, isMuted());
  announce();
  requestAnimationFrame(frame);
}

function runShot(name) {
  const staged = stageShot(name, market);
  market.screen = staged.screen;
  draw(ctx, market, false);
  draw(ctx, market, false);
  window.__shotReady = true;
}

if (!shot) requestAnimationFrame(frame);
