// The share card: the little text a player copies out of the game to brag
// with. Plain text, no links, so it pastes anywhere.
import { dayNumber } from './random.js';

/** The results card for a finished day, as copyable text. */
export function buildShareText(market) {
  const lines = [
    `WORD BAZAAR — Day #${dayNumber()}`,
    `🪙 ${market.coins} coins · ✅ ${market.served} orders · 🔥 best streak ${market.bestStreak}`,
  ];
  if (market.bestWord) lines.push(`Best word: ${market.bestWord} (${market.bestWordValue} pts)`);
  lines.push('Can you beat my stall?');
  return lines.join('\n');
}
