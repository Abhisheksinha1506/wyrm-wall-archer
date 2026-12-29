# Wyrm Wall Archer

![Concept art: An archer draws a fire arrow on a castle wall as a red dragon torches the valley below.](docs/concept-art.svg)

Defend the wall with bow and fire across six chapters of dragon attacks, ending in a great wyrm's nest.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://wyrm-wall-archer.vercel.app

![wyrm-wall-archer Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, fx.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["ridge, cloud, tower, props"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["Local Runtime"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Features

- **Six chapters** — Tutorial, Village, Canyon, Camp, Castle, and
  Nest, each with its own palette and escalating wave table.
- **Four weapons** — Arrow (infinite, weak), Colt (ammo, medium),
  Dynamite (slow, ground-impact AoE), FireStone (burn damage over
  time). Pickups drop from kills and auto-equip.
- **Boss finale** — the Nest chapter spawns Phoenix (dive-bomb runs)
  or Ashmaw (summons snake adds) after its waves.
- **Headless-testable sim** — all logic lives in a pure JavaScript
  simulation core; `tests/smoke.js` plays full chapters without a
  browser.
- **Zero dependencies** — plain HTML5 canvas and vanilla JS.

## How to play / controls

Open `game/index.html` directly in any modern browser — no server
required. Alternatively serve the `game/` folder with any static
file server.

| Action | Control |
|---|---|
| Aim | Mouse |
| Fire | Hold left mouse button or SPACE |
| Switch weapon | 1 Arrow, 2 Colt, 3 Dynamite, 4 FireStone |
| Start / continue | Click or SPACE on title and chapter-clear screens |
| Restart chapter | R |
| Back to title | T |

On the title screen, keys 1-6 jump straight to a chapter for quick
testing.

## Getting started

1. Clone or download this repository.
2. Open `game/index.html` in a browser, or run
   `python3 -m http.server` inside `game/` and visit
   `http://localhost:8000`.
3. Click to start at the Tutorial chapter, or press 6 for the Nest.

To verify the simulation without a browser:

```
node game/tests/smoke.js
```

To lint all JavaScript:

```
for f in game/js/*.js game/tests/*.js; do node --check "$f"; done
```

## Game content

Each chapter runs a wave director: mixed enemy packs spawn over
time, tougher families appear in later waves, and the chapter ends
when the final wave is cleared. The Nest chapter adds a boss after
its waves. Weapons matter — Colt and Dynamite have limited ammo,
FireStone applies burn, and Dynamite's shells detonate on the
ground for area damage. Kills drop pickups that refill ammo and
auto-equip the new weapon.

Score accumulates per kill; the end screen rates the full run
(DRAGON SLAYER down to CHARRED) against the sum of chapter pars.

## Project structure

```
game/            Playable browser game (static site)
  index.html     Entry point
  css/style.css  Page styling
  js/data.js     Chapters, weapons, enemy taxonomy, palettes
  js/sim.js      Pure simulation core (GF_SIM.step)
  js/render.js   Canvas renderer
  js/game.js     Mouse/keyboard shell and chapter flow
  tests/smoke.js Headless Node smoke test
wiki/            Documentation wiki (open wiki/index.html)
  01-overview.md … 05-faq.md
docs/            Build plan, playtest notes, known issues
TITLE.txt        Canonical game title
DESCRIPTION.txt  One-line repo description
TOPICS.txt       GitHub topics
LICENSE          MIT license
TODO.md          Future work
BUILD_COMMANDS.txt  Lint/smoke commands used by the build gate
```

## Roadmap / known issues

See `docs/KNOWN_ISSUES.md` and `TODO.md`. Highlights: all balance
values are invented, destructible/active map layers are not yet
implemented, the Stone item has no distinct weapon form, and there
is no save persistence.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
