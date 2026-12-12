# Build Plan — Wyrm Wall Archer

## Architecture

Vanilla JS static site, zero dependencies — same pattern as the
other remakes in this project.

- `js/data.js` — chapters, weapons, enemy taxonomy, palettes
- `js/sim.js` — pure simulation (`GF_SIM.step(state, input, dt)`):
  wave director, enemy AI, bullets, pickups, particles, win/lose
- `js/render.js` — canvas renderer with per-chapter palettes
- `js/game.js` — mouse/keyboard shell, chapter flow
- `tests/smoke.js` — headless Node test

## Verification

`node game/tests/smoke.js` — spawn flow, kill scoring, pickups,
chapter clears, full six-chapter bot run, 120s stability soak.
