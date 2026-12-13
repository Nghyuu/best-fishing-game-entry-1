# Embermere — One Day's Fishing

[![make.fun](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Nghyuu/best-fishing-game-entry-1/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Nghyuu/best-fishing-game-entry-1/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A dawn-to-lantern-light fishing game on a mountain tarn. One day, four spots,
ten species, and a golden legend that only rises in deep water after dark.

## How to play

Open `game/index.html` in a desktop browser — no build step, no network, every
sound synthesised live with WebAudio.

- **Hold** the mouse (or SPACE) to charge a cast; **release** to loose it.
  Cast power chooses your spot: the **Reed Shallows**, the **Lily Pads**, the
  **Fallen Log**, or the **Deep Channel** — each holds different fish.
- Watch the bobber. Nibbles tease; when it **plunges**, strike fast.
- The fight is a reading game, not a mashing game: **hold to reel while the
  fish rests, ease off while it runs**. Keep the tension out of the red or the
  line snaps. Strong fish leap as they near the dock.
- **Hours matter.** Perch at dawn, bream at noon, trout at dusk, eels and
  catfish by lantern-light — and **Old Ember**, the legendary golden koi, only
  in the deep channel at dusk or night, and only for a fine lure.
- Sell your creel at the tackle shop (**B**), check the catch log (**L**), and
  upgrade your **rod** (reach farther water), **line** (forgive harder runs),
  **lure** (wake rarer fish) and **creel** (carry more). Earn **300 coins**
  before night ends the day, then fish another dawn.

Keys: mouse/SPACE cast, strike and reel · B shop · L log · S sell · 1–4 buy ·
H help · M sound · P pause.

## Layout

- `game/index.html` + `game/style.css` — the page shell
- `game/js/species.js` — the ten species, who bites where, and how each is drawn
- `game/js/scene.js` — sky palettes, water, spots, dock, angler, bending rod
- `game/js/shop.js` — catch log, creel, tackle shop and gear
- `game/js/sound.js` — every noise, synthesised
- `game/js/main.js` — casting, the bite, the tension fight, HUD and day flow
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with `vendor/makefun-game.ts`

MIT licensed. Original art, names and sounds throughout.
