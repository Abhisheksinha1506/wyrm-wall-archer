/*
   Built on recovered WyrmWallArcher.rpf path strings: chapters
   Tutorial/Village/Canyon/Camp/Castle/Nest, enemy families
   (fire/lava/snake/spike/stone/flat dragons, snakes, spiders),
   weapons Arrow/Colt/Dynamite/FireStone/Stone, bosses Phoenix/Ashmaw. */
(function (root) {
  "use strict";

  const DATA = {
    title: "Wyrm Wall Archer",
    subtitle: "Hold the wall. Drop the wyrms.",
    arena: { w: 960, h: 600 },
    chapters: [
      { id: "tutorial", name: "TUTORIAL",   pal: "meadow",   waves: 2, par: 200 },
      { id: "village",  name: "VILLAGE",    pal: "village",  waves: 3, par: 350 },
      { id: "canyon",   name: "CANYON",     pal: "canyon",   waves: 4, par: 500 },
      { id: "camp",     name: "CAMP",       pal: "camp",     waves: 4, par: 650 },
      { id: "castle",   name: "CASTLE",     pal: "castle",   waves: 5, par: 850 },
      { id: "nest",     name: "NEST",       pal: "nest",     waves: 6, par: 1100, boss: true }
    ],
    weapons: {
      arrow:    { name: "Arrow",      dmg: 12, rof: 4,  ammo: Infinity, speed: 620, spread: 0.02, color: "#d8cfc0" },
      colt:     { name: "Colt",       dmg: 22, rof: 2.2,ammo: 60,      speed: 780, spread: 0.05, color: "#c8a23c" },
      dynamite: { name: "Dynamite",   dmg: 70, rof: 0.7,ammo: 8,       speed: 420, spread: 0.0,  color: "#c0392b", aoe: 90 },
      firestone:{ name: "Fire Stone", dmg: 35, rof: 1.4,ammo: 20,      speed: 560, spread: 0.08, color: "#ff7a2a", burn: true }
    },
    startWeapon: "arrow",
    enemies: {
      snake:    { hp: 20,  speed: 70,  score: 10, r: 12, color: "#5a8a3c", fly: false },
      spider:   { hp: 35,  speed: 110, score: 15, r: 11, color: "#7a4a8a", fly: false, erratic: true },
      dragonF:  { hp: 60,  speed: 55,  score: 25, r: 20, color: "#d84a2a", fly: true },
      dragonL:  { hp: 90,  speed: 45,  score: 35, r: 22, color: "#c87a1a", fly: true, tanky: true },
      dragonS:  { hp: 45,  speed: 85,  score: 30, r: 18, color: "#8a3ac8", fly: true, erratic: true },
      dragonK:  { hp: 70,  speed: 60,  score: 30, r: 20, color: "#5a6a8a", fly: true },
      bossP:    { hp: 600, speed: 40,  score: 400, r: 42, color: "#e8a02a", fly: true, boss: "phoenix" },
      bossV:    { hp: 800, speed: 30,  score: 500, r: 48, color: "#7a2a3c", fly: true, boss: "ashmaw" }
    },
    waves: {
      mix: [
        ["snake", "snake", "spider"],
        ["snake", "spider", "dragonF", "dragonS"],
        ["dragonF", "dragonK", "spider", "snake"],
        ["dragonL", "dragonS", "dragonF", "spider", "snake"],
        ["dragonK", "dragonL", "dragonF", "dragonS", "spider"],
        ["dragonL", "dragonK", "dragonS", "dragonF", "spider", "snake"]
      ],
      interval: [0.7, 1.4],
      perWave: [6, 9, 12, 15, 18, 22]
    },
    pickups: { dropChance: 0.18, types: ["colt", "dynamite", "firestone"] },
    player: { hp: 100, hitIframes: 0.8, pickupRadius: 26 },
    palettes: {
      meadow:  { sky: "#7ec8e8", ground: "#4a8a3c", accent: "#2a5a24" },
      village: { sky: "#e8c98a", ground: "#8a7a4a", accent: "#5a4a2a" },
      canyon:  { sky: "#d88a5a", ground: "#a05a3a", accent: "#6a3a24" },
      camp:    { sky: "#5a7a6a", ground: "#3a5a4a", accent: "#243a2e" },
      castle:  { sky: "#4a4a6a", ground: "#3a3a4a", accent: "#26263a" },
      nest:    { sky: "#3a2a4a", ground: "#2a1a34", accent: "#1a0f24" }
    },
    colors: {
      player: "#f0e6d2", bullet: "#ffe9a0", aim: "#ffffff",
      hud: "#f0e6d2", hp: "#7ee08a", hpBg: "#3a2a4a", warn: "#ff6a55"
    }
  };

  root.GF_DATA = DATA;
  if (typeof module !== "undefined" && module.exports) module.exports = DATA;
})(typeof window !== "undefined" ? window : globalThis);
