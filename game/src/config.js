// Word Bazaar tuning, all in one place. Every number the game balances on
// lives here — the length of a day, the size of the rack, what the shop
// charges, what an order pays, how a streak multiplies, which letters are
// worth what, and the stall's colours. No code in here touches the screen.

const LETTER_POINTS = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5,
  L: 1, M: 3, N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4,
  W: 4, X: 8, Y: 4, Z: 10,
};

// The tile bag: how many of each letter it holds (Scrabble distribution).
const BAG_COUNTS = {
  A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2, I: 9, J: 1, K: 1,
  L: 4, M: 2, N: 6, O: 8, P: 2, Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2,
  W: 2, X: 1, Y: 2, Z: 1,
};

const PALETTE = {
  bg: '#123f3c',
  bgDeep: '#0d2f2d',
  awningA: '#f2a541',
  awningB: '#fff3d6',
  cream: '#fff6e3',
  creamDim: '#f3e7c8',
  ink: '#22302e',
  inkSoft: '#5c6f6b',
  gold: '#ffd166',
  goldDeep: '#e8a91c',
  green: '#3fa66a',
  red: '#e05d4d',
  purple: '#7c6bd9',
  tile: '#fdf3d8',
  tileEdge: '#d9b96a',
  card: '#fffaf0',
  cardEdge: '#e3d3a8',
  shop: '#e8f0ff',
};

export const CONFIG = {
  width: 1280,
  height: 800,
  daySeconds: 90,
  rackSize: 7,
  orderSlots: 3,
  // A day may buy +10 s at most this many times.
  maxTimeBuys: 2,
  // What the stall shop charges, in coins.
  shop: { freshRack: 5, newCustomer: 3, extraTime: 15, extraTimeSeconds: 10 },
  // An order pays its base by word length, plus a bonus by constraint kind.
  orderBase: { 3: 6, 4: 8, 5: 11, 6: 14, 7: 18 },
  orderTypeBonus: { any: 0, starts: 2, contains: 1, ends: 2 },
  // Each serve in a row adds 25% to the till, up to double.
  streakStep: 0.25,
  streakCap: 2,
  // How often each order kind shows up.
  orderKindWeights: { any: 30, starts: 30, contains: 25, ends: 15 },
  orderLengthWeights: { 3: 25, 4: 30, 5: 25, 6: 20 },
  letterPoints: LETTER_POINTS,
  bagCounts: BAG_COUNTS,
  colors: PALETTE,
};
