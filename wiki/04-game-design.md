# Game Design

## Inferred structure

- **Wave director** — escalating mixed waves per chapter; Canyon's
  "9-segment" scale is represented by the deepest non-boss wave table.
- **Enemy taxonomy** — flyers (dragon families, erratic spike/snake
  dragons) vs. ground enemies (snakes, spiders); bosses Phoenix
  (dive-bomb runs) and Ashmaw (summons snakes).
- **Weapons** — Arrow (infinite, weak), Colt (ammo, medium),
  Dynamite (slow, AoE on ground impact), FireStone (burn DoT).
  Pickups drop from kills and auto-equip.
- **Health/damage** — contact damage with i-frames; ground enemies
  bite on contact.

## What was invented

All numbers (HP, damage, fire rates, wave sizes, drop rates, scoring) are original tuning — nothing numeric survived.

## Verification

`game/tests/smoke.js` drives the sim headlessly: spawn/wave flow,
kill scoring, pickups, chapter clears, a full six-chapter bot run,
and a 120-second stability soak.
