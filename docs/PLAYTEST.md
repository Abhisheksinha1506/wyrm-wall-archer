# Playtest Notes — Wyrm Wall Archer

## How to run

Open `game/index.html` in a browser (no server needed), or serve
`game/` statically.

## Controls

- Mouse: aim · hold click or SPACE: fire
- 1/2/3/4: switch Arrow / Colt / Dynamite / FireStone (when owned)
- Title: click or SPACE to start chapter 1; keys 1-6 jump to a chapter
- Chapter clear: SPACE next chapter, R restart
- Lost: R retry, T title

## Expected experience

~5-8 minutes per chapter at human pace; escalating waves; weapon
pickups change your kit; Nest ends with a boss.

## Automated coverage

`game/tests/smoke.js` covers waves, kills, pickups, all six chapter
clears via bot, and stability.
