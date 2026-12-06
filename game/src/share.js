// The share card: the few lines of plain text a player copies out of the
// game to brag with. No links, so it pastes anywhere — a chat, a post, a
// note to a friend who thinks they can run a better stall.
import { dayNumber } from './random.js';

/** The results card for a finished day, as copyable text. */
export function buildShareText(market) {
  const lines = [
    `WORD BAZAAR — Day #${dayNumber()}`,
    `🪙 ${market.coins} coins · ✅ ${market.served} orders · 🔥 best streak ${market.bestStreak}`,
  ];
  if (market.bestWord) {
    lines.push(`Best word: ${market.bestWord} (${market.bestWordValue} pts)`);
  }
  lines.push('Can you beat my stall?');
  return lines.join('\n');
}
