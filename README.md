# Word Bazaar — a little shop that sells words

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/cassim1030/word-bazaar/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/cassim1030/word-bazaar/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

Entry for the make.fun bounty **Build a Word Game People Want to Play**
（$100，截止 2026-12-07 04:00 台北時間，program/v1，免入場費）。

## The game

You run a market stall that sells words. Customers queue up with orders —
a word of a length, starting with a letter, holding a letter inside, or any
word of that length — and you spell the word from your rack of seven letter
tiles. A word that fills an order pays its letter value plus the order's
reward; any real word still sells at its letter value, so the stall is never
stuck. Sell in a row and a streak multiplies the till. A day lasts 90
seconds, and the coins you earn buy fresh letters, a new customer, or ten
more seconds in the stall shop.

- **The twist**: words are the goods. Orders pay, streaks multiply, and the
  shop spends the earnings — a word game with a little economy, not a quiz
  with a new skin.
- **One seed, one day**: every player gets the same racks and customers on
  the same day (the seed is the day number), so a day's score is comparable
  and shareable. Practice mode deals a random day instead.
- **Shareable**: the end-of-day card prints a copyable results text —
  coins, orders, best streak, best word.
- **4,500 common English words** (3–7 letters), filtered in-session from
  the public google-10000-english frequency list (no-vowel tokens and a
  denylist of names, places, brands and crude words removed).
- **Controls**: click the tiles or type on the keyboard, Enter serves,
  Backspace takes a letter back, Esc clears, M mutes. Tiny WebAudio bleeps;
  no audio files, no network, no install.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

`?seed=N` fixes the day; `?shot=start|play|end&seed=N` stages a screenshot
scene instead of running the loop.

## Files

- `game/index.html` — the page; `game/src/` holds one job per file:
  `config.js` (tuning), `random.js` (seeded RNG), `words.js` (the word
  list), `letters.js` (tile bag and letter values), `orders.js` (customer
  orders), `market.js` (the day, the rack, the coins, the shop),
  `input.js` (keyboard and pointer), `render.js` (all drawing),
  `shots.js` (screenshot scenes and the autopilot), `share.js` (the results
  card), `sound.js` (WebAudio bleeps), `main.js` (boot and frame loop).
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored
  `vendor/makefun-game.ts`.
- `screenshots/` — 1-start (how to play), 2-play (a day in progress),
  3-end (the results card), taken in headless Chrome at 1280×800.
- `LICENSE` — MIT.

## Local checks

- Logic tests (Node): 7 seeded full days all end with sales and coins;
  49/50 opening racks have a sale; serve validation, shop prices and the
  extra-time cap all checked.
- Browser: headless Chrome, no console errors; the three screenshot scenes
  stage deterministically from `?shot=`.
- `main.ts` builds `/output` (game + screenshots + dossier.json); run
  `node cli/makefun.mjs check --kit <kit> --repo <repo>` before submitting.
