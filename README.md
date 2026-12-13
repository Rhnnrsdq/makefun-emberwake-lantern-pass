# Emberwake: The Lantern Pass

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Rhnnrsdq/makefun-emberwake-lantern-pass/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Rhnnrsdq/makefun-emberwake-lantern-pass/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Five Lantern Wardens hold a mountain pass against the Cinder Host across
three linked maps: rout them at Lanternbridge, hold the Shrine Terrace for
five rounds, then break the siege by felling Kilnlord Vorrak at the Ember Gate.

A complete, original turn-based tactics game that plays offline in a desktop
browser from its own static files. Grid movement with terrain costs (forest
cover, high ground, river and cliff blockers, cheap roads and bridges), an
initiative strip for the current round, blue move ranges and red attack
ranges with a path preview, a combat forecast with damage/hit/crit/counter
before you commit, five warden classes with cooldown abilities (Shield Wall,
Volley, Ember Nova, Mend, Charge), enemy AI that finishes wounded units and
uses cover, camp level-ups and boon choices between maps, and a graded
victory screen. Everything is drawn in code; sound is a small WebAudio synth.

## Play

Serve the `game/` folder with any static HTTP server and open it in a
desktop browser:

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

Click a warden to select, click a blue tile to move, then Attack / Ability /
Wait. Keyboard: arrows move the cursor, Enter selects/confirms, Esc cancels
(or undoes a move), Tab cycles units, E ends the phase, P pause, M mute,
R restart map. Add `?seed=N` to the URL for another pass.

## Layout

- `game/` — the playable game: `index.html` plus ES modules in `game/src/`
  (config, seeded random, board/pathfinding, game rules and AI, renderer,
  HUD, input, audio synth, screenshot staging). No libraries, no network.
- `main.ts` — Node 22 program that hands the entry in: copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` with the
  vendored make.fun game library.
- `tools/check-tactics.mjs` — headless simulation: 120 AI-vs-AI battles
  across the three maps, forecast-vs-resolution and movement assertions.

MIT licensed; see `LICENSE`.
