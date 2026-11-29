# Tumbleworks — Gravity Yard

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/tomoyasu-muse/physics-sandbox-game-entry/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/tomoyasu-muse/physics-sandbox-game-entry/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

An original physics sandbox game built for the [make.fun best physics sandbox game bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300). Static files only, no build step, no network requests, no libraries — the physics engine is written from scratch for this game.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. Desktop Chrome, keyboard + mouse.

## How to play

Build in the yard with the toolbar at the bottom:

- **Plank** (1) — drag to size and angle a beam
- **Box** (2), **Ball** (3) — click to drop
- **Motor wheel** (4) — spins on its own, drives rovers
- **Spring** (5) — click two parts to link them
- **Rocket** (6) — Space launches every rocket on the yard
- **Bomb** (7) — place, then B or Detonate to blow it up
- **Grab** (8) — drag parts around mid-flight
- **Erase** (9) — click a part to remove it

Presets build a starting point in one click: **Tower**, **Bridge**, **Rover**, **Catapult**. Gravity and wind sliders bend the simulation. P pauses, R clears the yard, M mutes.

## The three yard challenges

1. **Tower** — build above the red line
2. **Bridge** — span the gap and roll something across it
3. **Flag** — drive or launch a rover to the flag on the far yard

Each challenge is worth 100 points; height and distance add more. Finish all three to become Yard Master.

## What is inside

- `game/index.html` + `game/src/*.js` — the whole game (Canvas 2D)
  - `physics.js` — rigid-body engine: circles, boxes, SAT collisions, impulses, friction, pins and springs
  - `world.js` — bodies, presets, challenges and scoring
  - `render.js` — all art drawn in code, HUD, toolbar and overlays
  - `input.js`, `audio.js` — mouse/keyboard and synthesised WebAudio sounds
  - `shots.js` — deterministic staged scenes for the screenshots
- `main.ts` — hands the entry in with `buildDossier` from `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game in a browser
