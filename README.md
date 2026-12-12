# SKIPBOUND — read every intent, refuse the draft, bank the ember: 36 cards x 14 foes x 12 relics x 9 rooms

[![CI](https://github.com/zaww-rz/makefun-skipbound/actions/workflows/verify.yml/badge.svg)](https://github.com/zaww-rz/makefun-skipbound/actions/workflows/verify.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/zaww-rz/makefun-skipbound/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/zaww-rz/makefun-skipbound/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A roguelike deckbuilder where **refusing is a mechanic**. Climb a seeded map
of 9 rooms — battles, elites, rest, shop, events, treasure — to the Cinder
Warden, making three decisions every fight:

1. **Read** — every foe telegraphs its exact intent (`⚔ ATTACK 11`). The
   number shown is the number dealt, so each turn is a plan: Block answers
   the blow you can see, then expires (unless you play Anchor).
2. **Refuse** — win a fight and draft 1 of 3 cards, **or SKIP: +6 gold and
   +1 Ember**. A lean deck plus gold is a real strategy, not a consolation.
3. **Bank or carry** — Embers from kills and skips are settled after each
   fight. **BANK** heals 2 HP per Ember, safe. **CARRY** turns them into
   Strength and extra draw next fight, but costs 1 HP per Ember when it
   starts. Risk now, or safety now — you choose, every room.

Entry for the make.fun bounty: https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600

## Content (counted by the tests, not just claimed)

- **36 cards** — Burn feeds Ignite, Block feeds Shield Slam, telegraphed
  attacks feed Read the Blow, and your Ember pool feeds Emberbrand,
  Banked Guard and Carry the Flame. Every card upgrades at rest sites.
- **14 foes** — Cinder Imp to Ash Matriarch, each with its own silhouette,
  colours and intent pattern, ending at THE CINDER WARDEN.
- **12 relics** — six bend the skip/bank/carry decision itself
  (Skipper's Coin, Ember Jar, Carry Cloak…).
- **9 rooms** — battle / elite / rest / shop / event / treasure / boss on a
  seeded branching map. The same `?seed=N` is the same run.

## How to play

- **Click a card** (or keys **1–7**) to play it; click an enemy to target
  when needed. Arrows guide your first card and first intent.
- **E** or END TURN ends your turn. 3 energy, draw 5.
- On the reward screen: **1–3** drafts, **S** skips (+6 gold, +1 Ember),
  **B** banks Embers, **C** carries them. **R** new run · **M** mute.
- Playable in under 5 seconds: static files, no build, no network requests.

## Run it

```bash
node serve.ts        # then open http://localhost:8080
# or any static server over game/
```

`main.ts` (Node 22) hands the game in: it copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the
vendored `vendor/makefun-game.ts`, unchanged from the bounty kit.

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
node test.mjs        # 197 checks: counts, exact intents, skip/bank/carry,
                     # every card+relic effect, 80 bot runs (41.3% wins)
```

Screenshots in `screenshots/` are real browser renders of the game's own
deterministic scenes (`shots.json`, `?shot=…&seed=7`): combat with frozen
hit juice, the 9-room map, the draft/skip + bank/carry reward, and the boss.

## Structure

- `game/src/cards.js` — the 36-card pool, starter deck, 12 relics.
- `game/src/enemies.js` — 14 foes and their telegraphed exact intents.
- `game/src/world.js` — seeded map, combat, skip/bank/carry, rest/shop/events.
- `game/src/render.js` — layered valley, hero/foe figures, juice, layout.
- `game/src/main.js`, `input.js`, `audio.js`, `shots.js` — flow, keys/mouse,
  procedural sound, deterministic screenshot scenes.

## License

MIT — see [LICENSE](LICENSE).
