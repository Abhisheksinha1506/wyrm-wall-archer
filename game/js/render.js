/* render.js — canvas renderer for "Wyrm Wall Archer".
   Layered parallax scenes per chapter palette, illustrated enemies with
   outlines/shading/animation, particles, dynamic lighting, styled HUD. */
(function (root) {
  "use strict";
  const D = root.GF_DATA;
  const FX = root.FX || { clamp: (v,a,b)=>v<a?a:v>b?b:v, lerp:(a,b,t)=>a+(b-a)*t, rgba:(c,a)=>c, shade:(c)=>c, glow:()=>{}, text:()=>{}, bar:()=>{}, burst:()=>{}, stepParts:()=>{}, drawParts:()=>{}, vignette:()=>{}, darkness:()=>{}, light:()=>{}, panel:()=>{}, reducedMotion:()=>false, motion:()=>1, rng:()=>Math.random };

  const AW = D.arena.w, AH = D.arena.h;
  const GY = AH * 0.82;          // sim ground line
  const WALL_TOP = GY - 12;       // top surface of the wall walkway
  const SS = 2;                  // background supersample for crisp scaling

  // ---------- static background cache (per palette) ----------
  const bgCache = {};
  function makeBg(palName) {
    const pal = D.palettes[palName];
    const cv = document.createElement("canvas");
    cv.width = AW * SS; cv.height = AH * SS;
    const c = cv.getContext("2d");
    c.scale(SS, SS);
    const rng = FX.rng(palName.length * 7919 + palName.charCodeAt(0) * 131);

    // sky gradient
    const sky = c.createLinearGradient(0, 0, 0, AH);
    sky.addColorStop(0, FX.shade(pal.sky, palName === "nest" || palName === "castle" ? -0.25 : 0.05));
    sky.addColorStop(0.55, pal.sky);
    sky.addColorStop(0.85, FX.mix(pal.sky, pal.ground, 0.55));
    sky.addColorStop(1, FX.shade(pal.ground, -0.15));
    c.fillStyle = sky; c.fillRect(0, 0, AW, AH);

    // celestial body
    const night = palName === "castle" || palName === "nest" || palName === "camp";
    const cx = AW * (0.72 + (palName.length % 3) * 0.06), cy = AH * (night ? 0.2 : 0.24), cr = night ? 46 : 60;
    const glow = c.createRadialGradient(cx, cy, cr * 0.3, cx, cy, cr * 3.4);
    glow.addColorStop(0, night ? "rgba(220,225,255,0.5)" : "rgba(255,236,170,0.55)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = glow; c.fillRect(0, 0, AW, AH);
    c.fillStyle = night ? "#e8e8f2" : "#fff3c0";
    c.beginPath(); c.arc(cx, cy, cr, 0, 7); c.fill();
    if (night) { // moon craters
      c.fillStyle = "rgba(160,165,190,0.5)";
      c.beginPath(); c.arc(cx - 12, cy - 8, 9, 0, 7); c.fill();
      c.beginPath(); c.arc(cx + 10, cy + 12, 6, 0, 7); c.fill();
      c.beginPath(); c.arc(cx + 16, cy - 14, 4, 0, 7); c.fill();
    } else { // sun rays implied by halo only
      c.fillStyle = "rgba(255,255,255,0.35)";
      c.beginPath(); c.arc(cx, cy, cr * 0.72, 0, 7); c.fill();
    }

    // far mountains (two parallax-ish static layers)
    mountainLayer(c, rng, AH * 0.66, 90, FX.shade(pal.accent, -0.1), 0.9);
    mountainLayer(c, rng, AH * 0.74, 60, FX.mix(pal.accent, pal.sky, 0.35), 0.85);

    // ground band
    const gg = c.createLinearGradient(0, GY - 30, 0, AH);
    gg.addColorStop(0, FX.shade(pal.ground, 0.12));
    gg.addColorStop(0.25, pal.ground);
    gg.addColorStop(1, FX.shade(pal.ground, -0.35));
    c.fillStyle = gg;
    c.fillRect(0, GY - 30, AW, AH - GY + 30);

    // ground texture: tufts / stones / cracks per palette
    textureGround(c, rng, palName, pal);

    // the wall: stone face from WALL_TOP down, crenellations on top edge
    drawWall(c, palName);

    // low fog band
    const fog = c.createLinearGradient(0, AH * 0.55, 0, GY);
    fog.addColorStop(0, "rgba(255,255,255,0)");
    fog.addColorStop(1, FX.rgba(pal.sky, night ? 0.10 : 0.16));
    c.fillStyle = fog; c.fillRect(0, AH * 0.55, AW, GY - AH * 0.55);

    return cv;
  }

  function mountainLayer(c, rng, baseY, amp, color, jag) {
    c.fillStyle = color;
    c.beginPath(); c.moveTo(-10, AH_REF());
    let x = -10;
    while (x < AW + 20) {
      const w = 90 + rng() * 160, h = amp * (0.5 + rng() * jag);
      c.lineTo(x + w * 0.5, baseY - h);
      c.lineTo(x + w, baseY + (rng() - 0.5) * 14);
      x += w * (0.7 + rng() * 0.5);
    }
    c.lineTo(AW + 20, AH_REF()); c.closePath(); c.fill();
    function AH_REF() { return 620; }
  }

  function textureGround(c, rng, palName, pal) {
    const dark = FX.shade(pal.ground, -0.3), lite = FX.shade(pal.ground, 0.22);
    if (palName === "meadow" || palName === "village") {
      // grass tufts + flowers
      for (let i = 0; i < 90; i++) {
        const x = rng() * AW, y = GY - 26 + rng() * 26;
        c.strokeStyle = rng() < 0.5 ? dark : lite; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x - 2, y - 5 - rng() * 4); c.moveTo(x, y); c.lineTo(x + 2, y - 4 - rng() * 5); c.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const x = rng() * AW, y = GY - 24 + rng() * 20;
        c.fillStyle = ["#ffd977", "#ff8ab0", "#c8a2ff"][(rng() * 3) | 0];
        c.beginPath(); c.arc(x, y, 1.8, 0, 7); c.fill();
      }
    } else if (palName === "canyon" || palName === "camp") {
      // rocks + dry cracks
      for (let i = 0; i < 46; i++) {
        const x = rng() * AW, y = GY - 22 + rng() * 24, r = 2 + rng() * 5;
        c.fillStyle = rng() < 0.5 ? dark : lite;
        c.beginPath(); c.ellipse(x, y, r, r * 0.6, rng() * 3, 0, 7); c.fill();
      }
      c.strokeStyle = FX.rgba("#000000", 0.25); c.lineWidth = 1.2;
      for (let i = 0; i < 20; i++) {
        const x = rng() * AW, y = GY - 18 + rng() * 20;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 8 + rng() * 14, y + (rng() - 0.5) * 6); c.stroke();
      }
    } else {
      // castle/nest: flagstones
      c.strokeStyle = FX.rgba("#000000", 0.3); c.lineWidth = 1.5;
      for (let y = GY - 28; y < AH; y += 14) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(AW, y); c.stroke();
      }
      for (let i = 0; i < 30; i++) {
        const x = rng() * AW, y = GY - 26 + rng() * 30;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 10 + rng() * 20, y + (rng() - 0.5) * 8); c.stroke();
      }
    }
  }

  function drawWall(c, palName) {
    const stone = palName === "meadow" || palName === "village" ? "#8a7a66" :
      palName === "canyon" || palName === "camp" ? "#6e5638" : "#565a70";
    const dark = FX.shade(stone, -0.3), lite = FX.shade(stone, 0.18);
    // wall face
    const wg = c.createLinearGradient(0, WALL_TOP, 0, AH);
    wg.addColorStop(0, lite); wg.addColorStop(0.12, stone); wg.addColorStop(1, dark);
    c.fillStyle = wg; c.fillRect(0, WALL_TOP, AW, AH - WALL_TOP);
    // stone block seams
    c.strokeStyle = FX.rgba("#000000", 0.28); c.lineWidth = 1.4;
    for (let y = WALL_TOP + 16; y < AH; y += 18) { c.beginPath(); c.moveTo(0, y); c.lineTo(AW, y); c.stroke(); }
    for (let row = 0, y = WALL_TOP + 8; y < AH; y += 18, row++) {
      for (let x = (row % 2) * 26; x < AW; x += 52) {
        c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x, Math.min(y + 10, AH)); c.stroke();
      }
    }
    // top ledge highlight
    c.fillStyle = FX.shade(stone, 0.3); c.fillRect(0, WALL_TOP - 3, AW, 5);
    c.fillStyle = FX.rgba("#000000", 0.35); c.fillRect(0, WALL_TOP + 2, AW, 4);
    // crenellations (merlons) along the top edge
    const mh = 16, mw = 34, gap = 22;
    for (let x = -10; x < AW + mw; x += mw + gap) {
      const mg = c.createLinearGradient(0, WALL_TOP - mh, 0, WALL_TOP);
      mg.addColorStop(0, FX.shade(stone, 0.22)); mg.addColorStop(1, stone);
      c.fillStyle = mg;
      c.fillRect(x, WALL_TOP - mh, mw, mh + 3);
      c.fillStyle = FX.rgba("#000000", 0.3);
      c.fillRect(x, WALL_TOP - mh, mw, 3);
      c.fillRect(x, WALL_TOP - 4, mw, 4);
    }
    // torch braziers on the wall for castle/nest
    if (palName === "castle" || palName === "nest") {
      for (const bx of [AW * 0.18, AW * 0.82]) {
        c.fillStyle = "#3a3244"; c.fillRect(bx - 5, WALL_TOP - 26, 10, 24);
        c.fillStyle = "#241f30"; c.fillRect(bx - 8, WALL_TOP - 30, 16, 6);
      }
    }
  }

  // ---------- decorative (render-side) particles ----------
  let decor = [];
  let prevEnemies = null;
  let prevBullets = 0;
  let bossAnnounce = { t: 0, name: "" };
  let lastFrame = 0;
  let lastState = null;

  function ambientFor(palName, W, H, s) {
    // spawn ambient motes; rate scaled by motion setting
    const rate = FX.motion() * (palName === "nest" ? 10 : palName === "castle" || palName === "camp" ? 7 : 5);
    if (Math.random() < rate / 60) {
      const kind = palName === "nest" || palName === "camp" || palName === "castle" ? "ember" :
        palName === "canyon" ? "dust" : "petal";
      const colors = {
        ember: ["#ff9a3c", "#ff6a2a", "#ffc46a"],
        dust: ["#d8b080", "#c8a070", "#e8d0a0"],
        petal: ["#ffd977", "#ffb0d0", "#c8e8a0"]
      }[kind];
      decor.push({
        x: Math.random() * W, y: H * (0.3 + Math.random() * 0.7),
        vx: (Math.random() - 0.5) * 14, vy: kind === "ember" ? -18 - Math.random() * 22 : (Math.random() - 0.5) * 10 - 6,
        life: 3 + Math.random() * 3, ttl: 5, r: 1 + Math.random() * 2.2,
        color: colors[(Math.random() * colors.length) | 0], kind: kind === "ember" ? "glow" : "dot", drag: 1, grav: kind === "ember" ? -6 : 2
      });
    }
  }

  function trackDeaths(s) {
    if (!prevEnemies) { prevEnemies = new Map(); for (const e of s.enemies || []) prevEnemies.set(e, { x: e.x, y: e.y }); return; }
    const now = new Set(s.enemies || []);
    for (const [e, pos] of prevEnemies) {
      if (!now.has(e)) {
        // died (enemies are only removed on death)
        FX.burst(decor, pos.x, pos.y, 14, {
          color: [e.def.color, "#ffe9a0", "#ffffff"], speed: 190, life: 0.55, r: 3.2, drag: 0.88, grav: 260
        });
        FX.burst(decor, pos.x, pos.y, 6, { color: "#5a4a3a", speed: 90, life: 0.9, r: 5, kind: "smoke", drag: 0.95, grav: -30 });
      } else { pos.x = e.x; pos.y = e.y; }
    }
    prevEnemies = new Map();
    for (const e of s.enemies || []) prevEnemies.set(e, { x: e.x, y: e.y });
  }

  function trackShots(s) {
    const n = (s.bullets || []).length;
    if (n > prevBullets && s.bullets.length) {
      const b = s.bullets[s.bullets.length - 1];
      const bx = b.x - b.vx * 0.02, by = b.y - b.vy * 0.02;
      FX.burst(decor, bx, by, 3, { color: D.weapons[b.weapon] ? D.weapons[b.weapon].color : "#ffe9a0", speed: 60, life: 0.14, r: 4, kind: "glow", drag: 1, grav: 0 });
    }
    prevBullets = n;
  }

  function trackBoss(s) {
    if (s.bossRef && !bossAnnounce.name) {
      bossAnnounce = { t: 2.6, name: s.bossRef.def.boss === "phoenix" ? "PHOENIX" : "ASHMAW" };
    }
    if (!s.bossRef) bossAnnounce.name = "";
    if (bossAnnounce.t > 0) bossAnnounce.t -= 1 / 60;
  }

  // ---------- entity drawing ----------
  function outline(c, color, w) {
    c.strokeStyle = FX.shade(color, -0.45);
    c.lineWidth = w || 2;
    c.lineJoin = "round";
  }

  function drawDragon(c, e, kind) {
    // kind: 'fly' small dragon, 'bossP' phoenix, 'bossV' ashmaw
    const t = e.t, r = e.r;
    const col = e.hitT > 0 ? "#ffffff" : e.def.color;
    const dark = FX.shade(col, -0.4), lite = FX.shade(col, 0.25);
    const boss = kind !== "fly";
    const flap = Math.sin(t * (boss ? 5.2 : 7.5)) * (boss ? 0.45 : 0.65);
    const dir = Math.sign(e.vx || 1) || 1; // face travel direction

    c.save(); c.translate(e.x, e.y);
    c.scale(dir, 1);

    // tail (behind body)
    c.strokeStyle = dark; c.lineWidth = r * 0.32; c.lineCap = "round";
    c.beginPath(); c.moveTo(-r * 0.8, r * 0.1);
    c.quadraticCurveTo(-r * 1.5, Math.sin(t * 4) * r * 0.4 + r * 0.2, -r * 1.9, Math.sin(t * 4 + 1) * r * 0.5);
    c.stroke();
    // tail spike
    c.fillStyle = dark;
    c.beginPath(); c.moveTo(-r * 1.85, Math.sin(t * 4 + 1) * r * 0.5 - 4);
    c.lineTo(-r * 2.15, Math.sin(t * 4 + 1) * r * 0.5);
    c.lineTo(-r * 1.85, Math.sin(t * 4 + 1) * r * 0.5 + 4); c.fill();

    // far wing
    wing(c, -1, r, flap * 0.7, dark, true);
    // body
    c.fillStyle = col;
    c.beginPath(); c.ellipse(0, 0, r * 1.05, r * 0.72, 0, 0, 7); c.fill();
    outline(c); c.stroke();
    // belly
    c.fillStyle = lite; c.globalAlpha = 0.85;
    c.beginPath(); c.ellipse(r * 0.1, r * 0.28, r * 0.72, r * 0.38, 0, 0, Math.PI); c.fill();
    c.globalAlpha = 1;
    // back spikes
    c.fillStyle = dark;
    for (let i = 0; i < 4; i++) {
      const sx = -r * 0.55 + i * r * 0.38, sy = -r * 0.62 - Math.sin(i * 1.7) * 2;
      c.beginPath(); c.moveTo(sx - 4, sy + 4); c.lineTo(sx, sy - r * 0.28); c.lineTo(sx + 4, sy + 4); c.fill();
    }
    // near wing
    wing(c, 1, r, flap, col, false);
    // neck + head
    const hx = r * 0.85, hy = -r * 0.42;
    c.strokeStyle = col; c.lineWidth = r * 0.4; c.lineCap = "round";
    c.beginPath(); c.moveTo(r * 0.4, -r * 0.15); c.quadraticCurveTo(r * 0.75, -r * 0.5, hx, hy); c.stroke();
    c.fillStyle = col;
    c.beginPath(); c.ellipse(hx + r * 0.12, hy, r * 0.42, r * 0.34, -0.2, 0, 7); c.fill();
    outline(c, col, 2); c.stroke();
    // snout + jaw
    c.fillStyle = dark;
    c.beginPath(); c.moveTo(hx + r * 0.3, hy - r * 0.12); c.lineTo(hx + r * 0.62, hy - r * 0.02); c.lineTo(hx + r * 0.34, hy + r * 0.08); c.fill();
    // horns
    c.fillStyle = "#e8dcc0";
    c.beginPath(); c.moveTo(hx - r * 0.05, hy - r * 0.3); c.lineTo(hx + r * 0.08, hy - r * 0.55); c.lineTo(hx + r * 0.18, hy - r * 0.28); c.fill();
    c.beginPath(); c.moveTo(hx + r * 0.15, hy - r * 0.3); c.lineTo(hx + r * 0.3, hy - r * 0.5); c.lineTo(hx + r * 0.36, hy - r * 0.24); c.fill();
    // eye
    const look = FX.clamp((e.vx || 0) / 60, -1, 1) * 2;
    c.fillStyle = "#fff"; c.beginPath(); c.arc(hx + r * 0.18, hy - r * 0.06, r * 0.11, 0, 7); c.fill();
    c.fillStyle = "#1a0f14"; c.beginPath(); c.arc(hx + r * 0.18 + look, hy - r * 0.06, r * 0.055, 0, 7); c.fill();
    // boss extras
    if (kind === "bossP") { // phoenix crest + tail flame
      c.fillStyle = "#ff5a1f";
      c.beginPath(); c.moveTo(hx - r * 0.1, hy - r * 0.32); c.quadraticCurveTo(hx + r * 0.3, hy - r * 0.75, hx + r * 0.55, hy - r * 0.3); c.fill();
      const fl = 1 + Math.sin(t * 9) * 0.15;
      FX.glow(c, -r * 1.7, Math.sin(t * 4 + 1) * r * 0.5, r * 0.8 * fl, "#ff7a2a", 0.8);
    } else if (kind === "bossV") { // ashmaw: heavier, spine ridge, glowing cracks
      c.fillStyle = FX.shade(col, -0.25);
      c.beginPath(); c.ellipse(0, -r * 0.55, r * 0.9, r * 0.3, 0, 0, 7); c.fill();
      c.strokeStyle = "rgba(255,120,60,0.7)"; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-r * 0.4, -r * 0.3); c.lineTo(-r * 0.1, 0); c.lineTo(r * 0.2, -r * 0.2); c.stroke();
      // jaw horns
      c.fillStyle = "#d8cfc0";
      c.beginPath(); c.moveTo(hx + r * 0.4, hy + r * 0.05); c.lineTo(hx + r * 0.75, hy + r * 0.2); c.lineTo(hx + r * 0.42, hy + r * 0.22); c.fill();
    }
    c.restore();
  }

  function wing(c, side, r, flap, color, far) {
    c.save();
    c.fillStyle = far ? FX.shade(color, -0.3) : color;
    c.globalAlpha = far ? 0.75 : 0.95;
    const w = r * (bossScale(r) ? 1.9 : 1.7);
    const lift = -r * 0.5 - flap * r * 0.9;
    c.beginPath();
    c.moveTo(side * r * 0.3, -r * 0.3);
    // bat-wing silhouette: arm out, finger scallops back to body
    c.quadraticCurveTo(side * (r * 0.9), lift - r * 0.35, side * w, lift + r * 0.15);
    c.quadraticCurveTo(side * (w * 0.72), lift + r * 0.55, side * (w * 0.55), lift + r * 0.28);
    c.quadraticCurveTo(side * (w * 0.45), lift + r * 0.72, side * (w * 0.32), lift + r * 0.4);
    c.quadraticCurveTo(side * (w * 0.18), lift + r * 0.62, side * r * 0.28, -r * 0.05);
    c.closePath(); c.fill();
    if (!far) { outline(c, color); c.globalAlpha = 0.5; c.lineWidth = 1.4; c.stroke(); }
    c.restore();
  }
  function bossScale(r) { return r > 30; }

  function drawSnake(c, e) {
    const t = e.t, r = e.r;
    const col = e.hitT > 0 ? "#ffffff" : e.def.color;
    const dark = FX.shade(col, -0.35), lite = FX.shade(col, 0.3);
    c.save(); c.translate(e.x, e.y);
    const dir = Math.sign(e.vx || 1) || 1; c.scale(dir, 1);
    // undulating body: series of overlapping segments trailing behind
    for (let i = 4; i >= 0; i--) {
      const bx = -i * r * 0.85, by = Math.sin(t * 7 - i * 0.9) * r * 0.35 + (i * i * 0.4);
      const rr = r * (0.62 - i * 0.07);
      c.fillStyle = i % 2 ? dark : col;
      c.beginPath(); c.ellipse(bx, by, rr * 1.15, rr * 0.8, Math.sin(t * 5 - i) * 0.2, 0, 7); c.fill();
      if (i === 0) { // belly stripe on head segment
        c.fillStyle = lite; c.globalAlpha = 0.7;
        c.beginPath(); c.ellipse(bx + rr * 0.3, by + rr * 0.25, rr * 0.6, rr * 0.3, 0, 0, 7); c.fill();
        c.globalAlpha = 1;
      }
    }
    // head
    const hx = r * 0.55, hy = Math.sin(t * 7) * r * 0.3;
    c.fillStyle = col;
    c.beginPath(); c.ellipse(hx, hy, r * 0.62, r * 0.5, 0, 0, 7); c.fill();
    outline(c); c.stroke();
    // eyes
    c.fillStyle = "#ffe95e";
    c.beginPath(); c.arc(hx + r * 0.18, hy - r * 0.16, r * 0.11, 0, 7); c.fill();
    c.fillStyle = "#20140c"; c.beginPath(); c.arc(hx + r * 0.2, hy - r * 0.16, r * 0.05, 0, 7); c.fill();
    c.beginPath(); c.arc(hx + r * 0.42, hy - r * 0.14, r * 0.09, 0, 7); c.fill();
    c.fillStyle = "#20140c"; c.beginPath(); c.arc(hx + r * 0.43, hy - r * 0.14, r * 0.045, 0, 7); c.fill();
    // tongue flick
    if (Math.sin(t * 3) > 0.6) {
      c.strokeStyle = "#ff5a6a"; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(hx + r * 0.6, hy); c.lineTo(hx + r * 0.95, hy - 2); c.moveTo(hx + r * 0.95, hy - 2); c.lineTo(hx + r * 1.05, hy - 5); c.moveTo(hx + r * 0.95, hy - 2); c.lineTo(hx + r * 1.05, hy + 1); c.stroke();
    }
    c.restore();
  }

  function drawSpider(c, e) {
    const t = e.t, r = e.r;
    const col = e.hitT > 0 ? "#ffffff" : e.def.color;
    const dark = FX.shade(col, -0.35);
    c.save(); c.translate(e.x, e.y);
    // legs (animated)
    c.strokeStyle = dark; c.lineWidth = 2.6; c.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const a = t * 9 + i * 1.7;
      for (const side of [-1, 1]) {
        const bx = side * r * 0.5, by = (i - 1.5) * r * 0.4;
        const wig = Math.sin(a) * r * 0.35;
        c.beginPath(); c.moveTo(bx, by);
        c.quadraticCurveTo(bx + side * r * 0.9, by - r * 0.3 + wig, bx + side * r * 1.35, by - r * 0.55 + wig * 1.4);
        c.stroke();
      }
    }
    // body: abdomen + cephalothorax
    c.fillStyle = col;
    c.beginPath(); c.ellipse(-r * 0.25, 0, r * 0.75, r * 0.6, 0, 0, 7); c.fill();
    outline(c); c.stroke();
    c.beginPath(); c.ellipse(r * 0.4, 0, r * 0.45, r * 0.42, 0, 0, 7); c.fill(); c.stroke();
    // marking
    c.fillStyle = FX.shade(col, 0.35);
    c.beginPath(); c.ellipse(-r * 0.3, -r * 0.1, r * 0.3, r * 0.2, 0.4, 0, 7); c.fill();
    // eyes cluster
    c.fillStyle = "#ff4a4a";
    for (const [ex, ey] of [[0.28, -0.2], [0.42, -0.05], [0.5, 0.14], [0.34, 0.22]]) {
      c.beginPath(); c.arc(r * ex, r * ey, r * 0.07, 0, 7); c.fill();
    }
    c.fillStyle = "#fff";
    c.beginPath(); c.arc(r * 0.3, r * -0.22, r * 0.03, 0, 7); c.fill();
    c.restore();
  }

  function drawEnemy(c, e) {
    c.save();
    if (e.type === "snake") drawSnake(c, e);
    else if (e.type === "spider") drawSpider(c, e);
    else if (e.def.boss === "phoenix") drawDragon(c, e, "bossP");
    else if (e.def.boss === "ashmaw") drawDragon(c, e, "bossV");
    else drawDragon(c, e, "fly");
    c.restore();
    // hp bar for tough enemies
    if (e.hp < e.maxHp && e.maxHp > 40) {
      const w = e.r * 2.1;
      FX.bar(c, e.x - w / 2, e.y - e.r - 16, w, 6, e.hp / e.maxHp, { bg: "rgba(0,0,0,0.55)", fg: "#7ee08a", radius: 3 });
    }
    // burn indicator
    if (e.burnT > 0) {
      const fl = 1 + Math.sin(e.t * 12) * 0.2;
      FX.glow(c, e.x, e.y - e.r - 8 + Math.sin(e.t * 9) * 3, 9 * fl, "#ff7a2a", 0.85);
    }
    // ground shadow
    if (!e.def.fly) {
      c.save(); c.globalAlpha = 0.28; c.fillStyle = "#000";
      c.beginPath(); c.ellipse(e.x, WALL_TOP + 6, e.r * 0.9, 5, 0, 0, 7); c.fill(); c.restore();
    }
  }

  function drawPlayer(c, s) {
    const p = s.player;
    if (!p) return;
    const t = s.time || 0;
    const ang = Math.atan2(s.aim.y - p.y, s.aim.x - p.x);
    const bob = Math.sin(t * 3) * 1.5;

    c.save(); c.translate(p.x, p.y + bob);
    // shadow on wall
    c.save(); c.globalAlpha = 0.3; c.fillStyle = "#000";
    c.beginPath(); c.ellipse(0, WALL_TOP - p.y + 8, p.r * 1.1, 5, 0, 0, 7); c.fill(); c.restore();

    c.rotate(ang);
    // legs
    c.fillStyle = "#3a3230";
    c.fillRect(-6, 6, 5, 8); c.fillRect(1, 6, 5, 8);
    // cloak/body (tunic)
    const tunic = "#7a4a8a", tunicD = FX.shade(tunic, -0.3);
    c.fillStyle = tunic;
    c.beginPath();
    c.moveTo(-4, -16); c.lineTo(10, -14); c.lineTo(8, 8); c.lineTo(-6, 8); c.closePath(); c.fill();
    outline(c, tunicD); c.lineWidth = 1.6; c.stroke();
    // belt
    c.fillStyle = "#4a3423"; c.fillRect(-5, 2, 14, 3);
    // quiver on back
    c.fillStyle = "#5a4632"; c.fillRect(-9, -14, 5, 12);
    c.strokeStyle = "#d8cfc0"; c.lineWidth = 1;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-8 + i * 1.6, -14); c.lineTo(-7 + i * 1.6, -20); c.stroke(); }
    // head + hood
    c.fillStyle = "#e8b88a"; c.beginPath(); c.arc(4, -20, 6.5, 0, 7); c.fill();
    c.fillStyle = tunicD;
    c.beginPath(); c.arc(3, -21, 8, Math.PI * 0.7, Math.PI * 1.95); c.fill();
    c.beginPath(); c.moveTo(-5, -16); c.lineTo(2, -30); c.lineTo(9, -17); c.fill();
    // eye
    c.fillStyle = "#20140c"; c.beginPath(); c.arc(7, -20, 1.4, 0, 7); c.fill();
    // bow arm + bow
    c.strokeStyle = "#8a6238"; c.lineWidth = 3; c.lineCap = "round";
    c.beginPath(); c.moveTo(6, -8); c.lineTo(22, -4); c.stroke();
    const bx = 22, by = -4;
    c.strokeStyle = "#c8a06a"; c.lineWidth = 2.4;
    c.beginPath(); c.arc(bx, by, 11, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); c.stroke();
    // bowstring
    c.strokeStyle = "#e8e0c8"; c.lineWidth = 1;
    const sx = bx + Math.cos(-Math.PI / 2 - 0.9) * 11, sy = by + Math.sin(-Math.PI / 2 - 0.9) * 11;
    const ex = bx + Math.cos(-Math.PI / 2 + 0.9) * 11, ey = by + Math.sin(-Math.PI / 2 + 0.9) * 11;
    c.beginPath(); c.moveTo(sx, sy); c.lineTo(bx + 4, by); c.lineTo(ex, ey); c.stroke();
    // weapon in hand (visual only)
    const wc = D.weapons[s.weapon] ? D.weapons[s.weapon].color : "#d8cfc0";
    c.fillStyle = wc; c.fillRect(10, -3, 14, 3.5);
    c.restore();

    // aim guide (subtle)
    c.save();
    c.strokeStyle = "rgba(255,255,255,0.20)"; c.lineWidth = 1; c.setLineDash([3, 7]);
    c.beginPath(); c.moveTo(p.x, p.y - 14); c.lineTo(s.aim.x, s.aim.y); c.stroke();
    c.setLineDash([]);
    // crosshair
    c.strokeStyle = "rgba(255,255,255,0.75)"; c.lineWidth = 1.6;
    c.beginPath(); c.arc(s.aim.x, s.aim.y, 9, 0, 7); c.stroke();
    c.beginPath();
    c.moveTo(s.aim.x - 13, s.aim.y); c.lineTo(s.aim.x - 5, s.aim.y);
    c.moveTo(s.aim.x + 5, s.aim.y); c.lineTo(s.aim.x + 13, s.aim.y);
    c.moveTo(s.aim.x, s.aim.y - 13); c.lineTo(s.aim.x, s.aim.y - 5);
    c.moveTo(s.aim.x, s.aim.y + 5); c.lineTo(s.aim.x, s.aim.y + 13);
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.8)"; c.beginPath(); c.arc(s.aim.x, s.aim.y, 1.6, 0, 7); c.fill();
    c.restore();

    // iframe blink ring
    if (p.hitT > 0 && Math.floor(p.hitT * 18) % 2 === 0) {
      c.save(); c.globalAlpha = 0.5; c.strokeStyle = "#ff6a55"; c.lineWidth = 2;
      c.beginPath(); c.arc(p.x, p.y, p.r + 7, 0, 7); c.stroke(); c.restore();
    }
  }

  function drawPickup(c, pk) {
    if (pk.life < 2.5 && Math.floor(pk.life * 6) % 2 === 0) return; // expiry blink
    const t = pk.t || 0;
    const bob = Math.sin(t * 3 + pk.x) * 3;
    const x = pk.x, y = pk.y + bob;
    const col = pk.type === "firestone" ? D.weapons.firestone.color : D.weapons[pk.type].color;
    // glow + base ring
    FX.glow(c, x, y, 26, col, 0.5 + Math.sin(t * 4) * 0.15);
    c.fillStyle = "rgba(20,14,30,0.85)";
    c.beginPath(); c.arc(x, y, 13, 0, 7); c.fill();
    c.strokeStyle = col; c.lineWidth = 2.4; c.stroke();
    // icon per weapon
    c.save(); c.translate(x, y);
    if (pk.type === "colt") { // little pistol
      c.fillStyle = "#c8a23c"; c.fillRect(-7, -2, 12, 4); c.fillRect(2, 1, 3, 5); c.fillStyle = "#8a6a20"; c.fillRect(-7, -4, 5, 2);
    } else if (pk.type === "dynamite") { // bundle
      c.fillStyle = "#c0392b"; c.fillRect(-6, -5, 12, 10);
      c.fillStyle = "#e8dcc0"; c.fillRect(-6, -5, 12, 3); c.fillRect(-6, 2, 12, 3);
      c.strokeStyle = "#ffd977"; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(0, -5); c.quadraticCurveTo(4, -10, 7, -8); c.stroke();
    } else { // firestone crystal
      c.fillStyle = "#ff7a2a";
      c.beginPath(); c.moveTo(0, -9); c.lineTo(6, -2); c.lineTo(3, 8); c.lineTo(-4, 8); c.lineTo(-6, -2); c.closePath(); c.fill();
      c.fillStyle = "#ffd977"; c.beginPath(); c.moveTo(0, -6); c.lineTo(3, -1); c.lineTo(0, 4); c.lineTo(-3, -1); c.closePath(); c.fill();
    }
    c.restore();
  }

  function drawBullet(c, b) {
    const wcol = D.weapons[b.weapon] ? D.weapons[b.weapon].color : "#ffe9a0";
    const sp = Math.hypot(b.vx, b.vy) || 1;
    const ux = b.vx / sp, uy = b.vy / sp;
    c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(uy, ux));
    if (b.weapon === "arrow") {
      // shaft + head + fletching
      c.strokeStyle = "#d8cfc0"; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(-10, 0); c.lineTo(6, 0); c.stroke();
      c.fillStyle = "#e8e8f0";
      c.beginPath(); c.moveTo(12, 0); c.lineTo(4, -3); c.lineTo(4, 3); c.closePath(); c.fill();
      c.fillStyle = wcol === "#d8cfc0" ? "#c0392b" : wcol;
      c.beginPath(); c.moveTo(-10, 0); c.lineTo(-14, -3.4); c.lineTo(-12.4, 0); c.lineTo(-14, 3.4); c.closePath(); c.fill();
    } else if (b.weapon === "dynamite") {
      c.fillStyle = "#3a2a20"; c.beginPath(); c.arc(0, 0, b.r + 2, 0, 7); c.fill();
      c.strokeStyle = "#c0392b"; c.lineWidth = 2.4;
      c.beginPath(); c.arc(0, 0, b.r + 2, 0, 7); c.stroke();
      FX.glow(c, 0, -4, 8, "#ffd977", 0.9);
    } else if (b.weapon === "firestone") {
      FX.glow(c, 0, 0, 16, "#ff7a2a", 0.9);
      c.fillStyle = "#ffb02e"; c.beginPath(); c.arc(0, 0, b.r + 1, 0, 7); c.fill();
      c.fillStyle = "#fff2b0"; c.beginPath(); c.arc(0, 0, b.r * 0.5, 0, 7); c.fill();
    } else { // colt tracer
      FX.glow(c, 0, 0, 10, wcol, 0.8);
      c.fillStyle = "#fff2c0"; c.beginPath(); c.arc(0, 0, b.r, 0, 7); c.fill();
      c.fillStyle = wcol; c.fillRect(-8, -1.4, 8, 2.8);
    }
    c.restore();
  }

  // ---------- screens ----------
  function drawTitleScene(ctx) {
    // dragon silhouette perched + archer on the wall (arena coords)
    const cx = AW / 2, cy = AH * 0.4;
    c_dragonSil(ctx, cx, cy);
    ctx.save(); ctx.translate(AW * 0.5, WALL_TOP);
    ctx.fillStyle = "#14101e";
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-5, -26); ctx.lineTo(5, -26); ctx.lineTo(8, 0); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -32, 6, 0, 7); ctx.fill();
    ctx.strokeStyle = "#14101e"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(4, -22); ctx.lineTo(20, -34); ctx.stroke();
    ctx.restore();
  }

  // title text in real window pixels so it stays readable on phones
  function drawTitleOverlay(ctx, W, H) {
    const big = Math.max(34, Math.min(76, W * 0.075));
    FX.text(ctx, "WYRM WALL", W / 2, H * 0.56, big, "#e8a02a", { bold: true, stroke: true, strokeColor: "rgba(30,10,0,0.8)", shadow: true, shadowColor: "rgba(255,140,40,0.4)" });
    FX.text(ctx, "ARCHER", W / 2, H * 0.56 + big * 0.95, big, "#f0e6d2", { bold: true, stroke: true, strokeColor: "rgba(20,10,30,0.85)" });
    FX.text(ctx, D.subtitle || "Hold the wall. Drop the wyrms.", W / 2, H * 0.56 + big * 1.75, Math.max(14, big * 0.32), "#ffd977", { stroke: true });
    const pw = Math.min(W * 0.86, 560), ph = 64;
    FX.panel(ctx, W / 2 - pw / 2, H * 0.80 - ph / 2, pw, ph, { fill: "rgba(10,8,20,0.55)", border: "rgba(232,160,42,0.35)", radius: 14 });
    FX.text(ctx, "click / SPACE — start", W / 2, H * 0.80 - 13, Math.max(13, big * 0.26), "#f0e6d2");
    FX.text(ctx, "1–6 — choose chapter", W / 2, H * 0.80 + 15, Math.max(11, big * 0.22), "#9a8fb0");
  }

  function c_dragonSil(ctx, cx, cy) {
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = "#1c1428";
    // body
    ctx.beginPath(); ctx.ellipse(0, 30, 60, 26, 0, 0, 7); ctx.fill();
    // neck up to head
    ctx.beginPath(); ctx.moveTo(30, 20); ctx.quadraticCurveTo(60, -30, 95, -55); ctx.lineTo(115, -45); ctx.quadraticCurveTo(85, -10, 60, 25); ctx.fill();
    // head + jaw
    ctx.beginPath(); ctx.moveTo(95, -58); ctx.lineTo(135, -50); ctx.lineTo(118, -38); ctx.lineTo(100, -42); ctx.fill();
    // horns
    ctx.beginPath(); ctx.moveTo(100, -58); ctx.lineTo(112, -82); ctx.lineTo(118, -56); ctx.fill();
    ctx.beginPath(); ctx.moveTo(112, -56); ctx.lineTo(130, -74); ctx.lineTo(134, -52); ctx.fill();
    // wings spread up
    ctx.beginPath();
    ctx.moveTo(-10, 10); ctx.quadraticCurveTo(-90, -60, -190, -80);
    ctx.quadraticCurveTo(-150, -30, -160, -10); ctx.quadraticCurveTo(-120, -20, -110, 15);
    ctx.quadraticCurveTo(-70, 0, -10, 25); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(20, 5); ctx.quadraticCurveTo(90, -70, 180, -95);
    ctx.quadraticCurveTo(140, -35, 150, -8); ctx.quadraticCurveTo(110, -22, 95, 12);
    ctx.quadraticCurveTo(60, -5, 20, 22); ctx.fill();
    // tail curling right
    ctx.strokeStyle = "#1c1428"; ctx.lineWidth = 16; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-55, 40); ctx.quadraticCurveTo(-140, 60, -170, 20); ctx.stroke();
    ctx.restore();
  }

  function drawEnd(ctx, s, screen) {
    ctx.fillStyle = "rgba(8,6,16,0.72)"; ctx.fillRect(0, 0, AW, AH);
    const win = screen === "won", clear = screen === "chapterClear";
    const title = win ? "THE NEST IS CLEANSED" : clear ? s.chapter.name + " CLEARED" : "YOU FELL";
    const col = win || clear ? "#e8a02a" : "#ff6a55";
    const sub = win ? "Final score: " + Math.round(s.score) + "  —  " + ratingFor(s.score)
      : "Score: " + Math.round(s.score) + (clear ? "  —  press SPACE for the next chapter" : "");
    const w = 560, h = 190, x = AW / 2 - w / 2, y = AH / 2 - h / 2;
    FX.panel(ctx, x, y, w, h, { fill: "rgba(14,10,26,0.9)", border: FX.rgba(col, 0.5), radius: 16 });
    FX.text(ctx, title, AW / 2, y + 58, 36, col, { bold: true, stroke: true });
    FX.text(ctx, sub, AW / 2, y + 108, 18, "#f0e6d2");
    FX.text(ctx, clear ? "SPACE continue · R restart" : win ? "SPACE / R / T — title" : "R retry · T title", AW / 2, y + 148, 14, "#9a8fb0");
  }

  // ---------- HUD ----------
  function drawHUD(ctx, s) {
    const pal = D.palettes[s.chapter.pal];
    // top panel
    FX.panel(ctx, 10, 8, AW - 20, 40, { fill: "rgba(8,6,18,0.72)", border: "rgba(255,255,255,0.10)", radius: 10 });
    FX.text(ctx, s.chapter.name + "  ·  " + (s.bossSpawned ? "BOSS" : "wave " + (s.waveIdx + 1) + "/" + s.chapter.waves), 22, 28, 15, "#ffd977", { align: "left", bold: true });
    FX.text(ctx, "SCORE " + Math.round(s.score) + "   KILLS " + s.kills, AW / 2, 28, 14, "#f0e6d2");
    // hp bar right
    const bw = 180, bx = AW - 30 - bw;
    FX.text(ctx, "HP", bx - 8, 28, 12, "#9a8fb0", { align: "right", bold: true });
    FX.bar(ctx, bx, 20, bw, 16, s.hp / D.player.hp, { bg: "rgba(0,0,0,0.6)", fg: s.hp > 30 ? "#7ee08a" : "#ff6a55", radius: 8 });
    FX.text(ctx, Math.ceil(s.hp), bx + bw / 2, 28, 11, "#fff", { bold: true });
    // weapon belt bottom-right
    const order = ["arrow", "colt", "dynamite", "firestone"];
    const bw2 = 4 * 52 + 3 * 8;
    let wx = AW - 20 - bw2;
    FX.panel(ctx, wx - 8, AH - 64, bw2 + 16, 52, { fill: "rgba(8,6,18,0.66)", border: "rgba(255,255,255,0.10)", radius: 10 });
    order.forEach((w, i) => {
      const x = wx + i * 60, wd = D.weapons[w];
      const owned = w === "arrow" || (s.ammo[w] || 0) > 0 || s.weapon === w;
      const active = s.weapon === w;
      if (active) FX.glow(ctx, x + 20, AH - 38, 30, wd.color, 0.5);
      FX.roundRect(ctx, x, AH - 56, 44, 40, 8);
      ctx.fillStyle = active ? FX.rgba(wd.color, 0.30) : "rgba(255,255,255,0.06)"; ctx.fill();
      ctx.strokeStyle = active ? wd.color : "rgba(255,255,255,0.22)"; ctx.lineWidth = active ? 2.4 : 1.4; ctx.stroke();
      ctx.globalAlpha = owned ? 1 : 0.3;
      FX.text(ctx, String(i + 1), x + 8, AH - 46, 10, "#9a8fb0", { align: "left", bold: true });
      ctx.fillStyle = wd.color;
      ctx.beginPath(); ctx.arc(x + 24, AH - 38, 8, 0, 7); ctx.fill();
      ctx.fillStyle = "#101018"; ctx.font = "bold 9px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(w === "arrow" ? "A" : w === "colt" ? "C" : w === "dynamite" ? "D" : "F", x + 24, AH - 37);
      const ammo = wd.ammo === Infinity ? "∞" : (s.ammo[w] !== undefined ? s.ammo[w] : "—");
      FX.text(ctx, String(ammo), x + 32, AH - 20, 10, owned ? "#ffd977" : "#666", { align: "right", bold: true });
      ctx.globalAlpha = 1;
    });
    // controls hint bottom-left
    FX.text(ctx, "click / SPACE fire · 1-4 weapons", 20, AH - 20, 12, "rgba(240,230,210,0.55)", { align: "left" });
    FX.text(ctx, "M — motion " + (FX.reducedMotion() ? "reduced" : "full"), 20, AH - 38, 11, "rgba(154,143,176,0.6)", { align: "left" });
  }

  // ---------- main ----------
  function init(canvas) {
    const ctx = canvas.getContext("2d");
    function fit() {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    fit();
    window.addEventListener("resize", fit);
    return { ctx, fit, w: () => canvas.clientWidth, h: () => canvas.clientHeight };
  }

  function render(ctx, view, s, screen) {
    const W = view.w(), H = view.h();
    // full-window backdrop
    ctx.fillStyle = "#0d0817"; ctx.fillRect(0, 0, W, H);
    // starfield in the letterbox margins
    drawStars(ctx, W, H);

    const scale = Math.min(W / AW, H / AH);
    const ox = (W - AW * scale) / 2, oy = (H - AH * scale) / 2;
    ctx.save();
    ctx.translate(ox, oy); ctx.scale(scale, scale);
    // clip to arena
    ctx.beginPath(); ctx.rect(0, 0, AW, AH); ctx.clip();

    // screen shake (skip when reduced motion)
    if (screen === "playing" && s.player && s.player.hitT > 0 && FX.motion()) {
      const m = Math.min(6, s.player.hitT * 14);
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    const palName = (screen === "title") ? "castle" : ((s.chapter && s.chapter.pal) || "castle");
    const bg = bgCache[palName] || (bgCache[palName] = makeBg(palName));
    ctx.drawImage(bg, 0, 0, AW, AH);

    // drifting clouds (cheap, 3 ellipses)
    const ct = (s.time || 0) * 0.004;
    ctx.save(); ctx.globalAlpha = 0.10;
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 331 + ct * (20 + i * 9)) % (AW + 260)) - 130;
      const cy = 60 + i * 42;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.ellipse(cx, cy, 70 + i * 12, 14 + i * 3, 0, 0, 7); ctx.fill();
    }
    ctx.restore();

    if (screen === "title") {
      drawTitleScene(ctx);
      ctx.restore();
      drawTitleOverlay(ctx, W, H);   // real pixels: readable on any screen
      FX.vignette(ctx, W, H, 0.45);
      return;
    }

    if (screen === "chapterClear" || screen === "won" || screen === "lost") {
      // keep last arena visible but dimmed; we don't have frozen entities here,
      // so just show the backdrop + panel
      drawEnd(ctx, s, screen);
      FX.vignette(ctx, AW, AH, 0.5);
      ctx.restore(); return;
    }

    // ---- playing ----
    if (s !== lastState) { // new game/chapter: reset render-side tracking
      lastState = s;
      prevEnemies = null; prevBullets = 0;
      bossAnnounce = { t: 0, name: "" };
      decor = decor.filter(p => p.ttl > 2); // drop stale bursts, keep ambient motes
    }
    ambientFor(palName, AW, AH, s);
    trackDeaths(s);
    trackShots(s);
    trackBoss(s);

    // decorative + sim particles update
    const dt = Math.min(0.05, (performance.now() - lastFrame) / 1000 || 0.016);
    lastFrame = performance.now();
    FX.stepParts(decor, dt * (FX.motion() || 0.0001));
    // sim particles drawn directly (they carry own life)

    // pickups
    for (const pk of s.pickups) drawPickup(ctx, pk);
    // bullets
    for (const b of s.bullets) drawBullet(ctx, b);
    // enemies
    for (const e of s.enemies) drawEnemy(ctx, e);
    // player
    drawPlayer(ctx, s);
    // sim particles (impact dots)
    for (const pt of s.particles) {
      const a = FX.clamp(pt.life * 2.4, 0, 1);
      ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, Math.max(1, (pt.life > 0.3 ? 4 : 2.4)), 0, 7); ctx.fill();
      ctx.restore();
    }
    // decorative particles
    FX.drawParts(ctx, decor);

    // ---- lighting ----
    const nightA = { meadow: 0.04, village: 0.10, canyon: 0.14, camp: 0.24, castle: 0.34, nest: 0.46 }[palName] || 0.2;
    if (nightA > 0.03) {
      FX.darkness(ctx, AW, AH, nightA);
      // player lantern
      FX.light(ctx, s.player ? s.player.x : AW / 2, s.player ? s.player.y : AH / 2, 190, 0.95);
      // pickups glow
      for (const pk of s.pickups) FX.light(ctx, pk.x, pk.y, 60, 0.8);
      // bullets & enemies faint
      for (const b of s.bullets) FX.light(ctx, b.x, b.y, 46, 0.7);
      for (const e of s.enemies) if (e.def.boss) FX.light(ctx, e.x, e.y, e.r * 3.2, 0.85);
      // braziers
      if (palName === "castle" || palName === "nest") {
        const fl = 0.75 + Math.sin((s.time || 0) * 9) * 0.15;
        FX.light(ctx, AW * 0.18, WALL_TOP - 20, 130 * fl, 0.9);
        FX.light(ctx, AW * 0.82, WALL_TOP - 20, 130 * fl, 0.9);
      }
    }

    // boss announcement
    if (bossAnnounce.t > 0 && bossAnnounce.name) {
      const a = FX.clamp(bossAnnounce.t / 0.6, 0, 1);
      FX.text(ctx, bossAnnounce.name + " AWAKENS", AW / 2, AH * 0.3, 40, "#ff6a55", { bold: true, alpha: Math.min(1, a * 1.4), stroke: true, shadow: true });
    }

    drawHUD(ctx, s);
    FX.vignette(ctx, AW, AH, 0.42);
    ctx.restore();
  }

  // starfield behind letterbox bars
  const starField = [];
  function drawStars(ctx, W, H) {
    if (!starField.length) {
      const rng = FX.rng(1234);
      for (let i = 0; i < 140; i++) starField.push({ x: rng(), y: rng() * 0.7, r: 0.5 + rng() * 1.4, tw: rng() * 6 });
    }
    ctx.save();
    for (const st of starField) {
      const x = st.x * W, y = st.y * H;
      const a = 0.25 + 0.35 * Math.abs(Math.sin((performance.now() / 900) + st.tw));
      ctx.globalAlpha = a; ctx.fillStyle = "#cfd8ff";
      ctx.fillRect(x, y, st.r, st.r);
    }
    ctx.restore();
  }

  function ratingFor(score) {
    const par = D.chapters.reduce((x, c) => x + c.par, 0);
    const r = score / par;
    return r >= 0.9 ? "DRAGON SLAYER" : r >= 0.6 ? "SCALED FURY" : r >= 0.3 ? "WYRMLING" : "CHARRED";
  }

  root.GF_RENDER = { init, render, ratingFor };
})(typeof window !== "undefined" ? window : globalThis);
