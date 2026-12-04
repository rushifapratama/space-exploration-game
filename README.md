[![Competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rushifapratama/space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/rushifapratama/space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Starlight Drift

A space exploration game for the [Make the best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200) bounty ($175 USDC, top 50 paid).

Pilot the survey ship **Kestrel** across a procedurally generated star sector — the Veyl Sector, dealt fresh from a seed every mission. Thrust and drift with real inertia, scan planets, survey their secrets, and bring home **150 survey data before Sol 10** — without running dry.

## How it plays

- **Fly** with `W` / `↑` thrust, `A` `D` / `←` `→` to turn, `S` / `↓` retro brake. The ship drifts: every burn is a decision, and fuel is the budget.
- **Scan** with `SPACE` near a world to learn what it is and what it is worth.
- **Survey** with `E` when close and slow — a 1.5 s channel that pays data and credits and writes the discovery into the log.
- **Click** anywhere to set a waypoint the ship steers to itself; click a world in scan range to scan it.
- **Refuel** by docking at Haven Dock, or grab drifting fuel cells — run dry and adrift, and the mission is over.
- **Win** by charting 150 survey data. **Lose** by running out of fuel adrift, or by letting Sol 10 pass.

The sector holds 8 planets (desert, jungle, volcanic, ocean, ash, ice, crystal, barren), 3 anomalies, the derelict surveyor **IKAROS**, and the blue star **Solenne** — every one a place worth reaching, with its own survey story. A discovery log, a sector minimap, fuel / data / credits / sol gauges and a live objective keep the mission readable at a glance.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests: plain static files under `game/`, vanilla canvas + WebAudio synth sound effects (mute with `M`, pause with `P`, restart with `R`).

## Layout

- `game/index.html` — the page
- `game/src/config.js` — tuning numbers
- `game/src/random.js` — seeded RNG
- `game/src/world.js` — sector generation (planets, anomalies, wreck, fuel cells)
- `game/src/ship.js` — flight physics
- `game/src/audio.js` — synthesised sound effects
- `game/src/log.js` — the discovery log
- `game/src/render.js` — canvas drawing (world, HUD, log, minimap, screens)
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — screenshot staging autopilot
- `game/src/main.js` — controller: rules, loop, win/lose
- `main.ts` — the entry program (Node 22): copies `game/` + `screenshots/` and writes `dossier.json`
- `screenshots/` — 4 real renders of the game (title, mid-flight scan, deep-sector discovery, mission complete)

## Licence

MIT — see [LICENSE](LICENSE).
