/* render.js — canvas renderer for "Wyrm Wall Archer".
   Reads the simulation state and draws it; it never changes the rules. */
(function (root) {
  "use strict";
  const D = root.GF_DATA, FX = root.FX, TAU = FX.TAU;
  const AW = D.arena.w, AH = D.arena.h;
  const WALK = AH * 0.82 - 6; // top of the rampart the archer stands on
  const SERIF = "Palatino,'Palatino Linotype','Book Antiqua',Georgia,serif";

  // Sky, far ridge, near ridge, stone, light and prop set for each chapter.
  const SCENES = {
    meadow:  { sky: ["#2f6fa8", "#7fbfdc", "#f4e3b0"], far: "#6f9fb0", mid: "#4d8358", near: "#2f5f3a", stone: "#8d8f86", light: "#fff0b8", sun: [0.76, 0.24, 34, "#fff6d0"], prop: "mill" },
    village: { sky: ["#6b4a7c", "#d9805c", "#ffd58a"], far: "#a86a63", mid: "#7a5245", near: "#4a3630", stone: "#9a8672", light: "#ffcf80", sun: [0.24, 0.5, 44, "#fff0b0"], prop: "houses" },
    canyon:  { sky: ["#7a3048", "#d8663c", "#ffc27a"], far: "#b4583c", mid: "#8a3e2c", near: "#552620", stone: "#a8694a", light: "#ffb060", sun: [0.6, 0.46, 52, "#ffe2a0"], prop: "mesa" },
    camp:    { sky: ["#0d2430", "#1f4a50", "#5f8a78"], far: "#2c5a58", mid: "#1b4040", near: "#0f2829", stone: "#66766f", light: "#ff9a48", sun: [0.8, 0.2, 24, "#d8f0e0"], prop: "pines" },
    castle:  { sky: ["#0c0e26", "#2a2c5c", "#7a6a94"], far: "#3c3e70", mid: "#26284e", near: "#15162f", stone: "#62647e", light: "#ffb45c", sun: [0.22, 0.22, 38, "#e8e6ff"], prop: "towers" },
    nest:    { sky: ["#120613", "#451228", "#c2421e"], far: "#4a1a2c", mid: "#2c1020", near: "#160812", stone: "#4c3c48", light: "#ff6a28", sun: null, prop: "volcano" }
  };
  // body, shade, belly, wing
  const HIDES = {
    dragonF: ["#d8432c", "#8c1f20", "#ffc27a", "#a52a24"], dragonL: ["#5a3630", "#2c1a1e", "#ff9a2e", "#7a2c1a"],
    dragonS: ["#9448d8", "#4e2088", "#e6b8ff", "#6c2cae"], dragonK: ["#62789e", "#33425f", "#cfdcee", "#465a80"],
    bossV: ["#5c1e34", "#260a18", "#ff7034", "#43101f"], bossP: ["#ff9a2a", "#c23c10", "#fff0a0", "#ff6a1c"]
  };

  let prevEnemies = [], prevState = null, prevHp = 0, shake = 0;

  function init(canvas) {
    const ctx = canvas.getContext("2d");
    return { ctx, w: () => canvas.clientWidth, h: () => canvas.clientHeight };
  }

  // ---------- scenery ----------
  function ridge(g, w, h, base, amp, seed, color, sharp) {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += sharp ? 26 : 8) {
      const y = sharp ? base - amp * (0.25 + FX.rnd(seed + x) * 0.9)
        : base - amp * (0.5 + 0.3 * Math.sin(x * 0.008 + seed) + 0.2 * Math.sin(x * 0.021 + seed * 2.3));
      g.lineTo(x, y);
    }
    g.lineTo(w, h); g.closePath(); g.fill();
  }

  function cloud(g, x, y, s, color) {
    // One path with a flat base, so overlapping puffs do not darken.
    g.fillStyle = color; g.save(); g.beginPath(); g.rect(x - 150 * s, y - 60 * s, 300 * s, 66 * s); g.clip(); g.beginPath();
    for (let i = 0; i < 7; i++) {
      const px = x + (i - 3) * 23 * s, r = (15 + Math.sin((i + 0.5) / 7 * Math.PI) * 15 + FX.rnd(i + x) * 5) * s;
      g.moveTo(px + r, y); g.arc(px, y, r, 0, TAU);
    }
    g.fill("nonzero"); g.restore();
  }

  function tower(g, x, y, w, h, color, lit) {
    g.fillStyle = color; g.fillRect(x, y - h, w, h);
    for (let i = 0; i < 4; i++) g.fillRect(x - 3 + i * (w + 6) / 3.5, y - h - 9, (w + 6) / 6, 10);
    g.fillRect(x - 3, y - h - 1, w + 6, 6);
    if (lit) { g.fillStyle = lit; for (let i = 0; i < 3; i++) g.fillRect(x + w / 2 - 2, y - h + 18 + i * 26, 4, 9); }
  }

  function props(g, w, kind, sc, y) {
    if (kind === "mill") {
      const x = w * 0.22;
      FX.poly(g, [x - 16, y, x - 10, y - 70, x + 10, y - 70, x + 16, y]); g.fillStyle = "#e6dcc4"; g.fill();
      FX.poly(g, [x - 13, y - 69, x, y - 90, x + 13, y - 69]); g.fillStyle = "#8c3f34"; g.fill();
      g.strokeStyle = "#5a4636"; g.lineWidth = 4;
      for (let i = 0; i < 4; i++) { const a = 0.5 + i * TAU / 4; g.beginPath(); g.moveTo(x, y - 68); g.lineTo(x + Math.cos(a) * 44, y - 68 + Math.sin(a) * 44); g.stroke(); }
    } else if (kind === "houses") {
      for (let i = 0; i < w / 78; i++) {
        const x = i * 78 + FX.rnd(i) * 30, hh = 34 + FX.rnd(i + 9) * 26, bw = 46 + FX.rnd(i + 4) * 14;
        g.fillStyle = i % 2 ? "#6a4538" : "#5a3a34"; g.fillRect(x, y - hh, bw, hh);
        FX.poly(g, [x - 7, y - hh, x + bw / 2, y - hh - 30, x + bw + 7, y - hh]); g.fillStyle = "#3a2428"; g.fill();
        g.fillStyle = "#ffd27a"; g.fillRect(x + 9, y - hh + 12, 8, 10); g.fillRect(x + bw - 18, y - hh + 12, 8, 10);
      }
    } else if (kind === "mesa") {
      for (let i = 0; i < w / 190; i++) {
        const x = i * 190 + FX.rnd(i + 2) * 70, hh = 90 + FX.rnd(i + 5) * 90, bw = 70 + FX.rnd(i) * 60;
        FX.poly(g, [x - 34, y + 30, x - 12, y - hh * 0.4, x - 2, y - hh * 0.45, x + 4, y - hh * 0.82, x + 12, y - hh, x + bw * 0.45, y - hh - 7, x + bw, y - hh + 3, x + bw + 5, y - hh * 0.72, x + bw + 16, y - hh * 0.4, x + bw + 22, y - hh * 0.32, x + bw + 44, y + 30]);
        g.fillStyle = FX.fade(g, x, 0, x + bw, 0, ["#c4613e", "#74302a"]); g.fill();
        g.save(); g.clip();
        for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? "rgba(255,190,120,.16)" : "rgba(60,10,20,.16)"; g.fillRect(x - 40, y - hh + k * hh / 7 + Math.sin(k + i) * 3, bw + 90, 5 + FX.rnd(k + i) * 9); }
        for (let k = 0; k < 6; k++) { g.fillStyle = "rgba(50,10,20,.2)"; g.fillRect(x + 8 + FX.rnd(i * 9 + k) * bw, y - hh, 3 + FX.rnd(k) * 5, hh * (0.3 + FX.rnd(k + 5) * 0.5)); }
        g.restore();
      }
    } else if (kind === "pines") {
      for (let i = 0; i < w / 26; i++) {
        const x = i * 26 + FX.rnd(i) * 16, hh = 70 + FX.rnd(i + 3) * 80;
        g.fillStyle = i % 3 ? sc.near : "#173636";
        for (let k = 0; k < 4; k++) { const yy = y - k * hh / 5, ww = 20 - k * 4; FX.poly(g, [x - ww, yy, x, yy - hh / 2.6, x + ww, yy]); g.fill(); }
      }
      for (const f of [0.18, 0.68]) {
        const x = w * f; FX.poly(g, [x - 40, y + 4, x, y - 44, x + 40, y + 4]); g.fillStyle = "#a58a5c"; g.fill();
        FX.poly(g, [x - 9, y + 4, x, y - 30, x + 9, y + 4]); g.fillStyle = "#2a1c12"; g.fill();
      }
    } else if (kind === "towers") {
      [0.06, 0.17, 0.36, 0.63, 0.8, 0.93].forEach((f, i) => tower(g, w * f, y + 20, 34 + (i % 3) * 10, 100 + (i * 47) % 90, i % 2 ? "#1c1d3c" : "#232548", "#ffc46a"));
      g.fillStyle = "#1c1d3c"; g.fillRect(0, y - 30, w, 60);
    } else if (kind === "volcano") {
      const x = w * 0.5;
      FX.poly(g, [x - 270, y + 30, x - 46, y - 210, x + 46, y - 210, x + 270, y + 30]);
      g.fillStyle = FX.fade(g, 0, y - 210, 0, y, ["#5a1c22", "#1c0a16"]); g.fill();
      g.strokeStyle = "#ff8a30"; g.lineWidth = 6; g.shadowColor = "#ff4a10"; g.shadowBlur = 24;
      for (const d of [-1, 0.2, 1]) { g.beginPath(); g.moveTo(x + d * 24, y - 206); g.bezierCurveTo(x + d * 20, y - 140, x + d * 90, y - 100, x + d * 120, y + 10); g.stroke(); }
      g.shadowBlur = 0;
      for (let i = 0; i < 7; i++) {
        const ex = w * (0.06 + i * 0.15); FX.disc(g, ex, y + 14, 13, 18);
        g.fillStyle = FX.fade(g, ex - 13, 0, ex + 13, 0, ["#d8b48a", "#6a3c38"]); g.fill();
      }
    }
  }

  function rampart(g, w, h, sc) {
    g.fillStyle = FX.fade(g, 0, 0, 0, h, [sc.stone, "#1c1820"]); g.fillRect(0, 12, w, h);
    const rows = Math.ceil(h / 26);
    for (let r = 0; r < rows; r++) for (let x = -(r % 2) * 32; x < w; x += 64) {
      const v = FX.rnd(r * 91 + x);
      g.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 0.18})` : `rgba(0,0,0,${(0.5 - v) * 0.3})`;
      FX.box(g, x + 2, 22 + r * 26, 60, 22, 4); g.fill();
      g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 2; g.stroke();
    }
    g.fillStyle = FX.fade(g, 0, 0, 0, 20, ["rgba(255,255,255,.5)", "rgba(255,255,255,0)"]);
    g.fillRect(0, 2, w, 20);
    g.fillStyle = sc.stone; g.fillRect(0, 2, w, 12);
    g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(0, 2, w, 3);
    for (let x = 10; x < w; x += 46) { g.fillStyle = "rgba(0,0,0,.3)"; g.fillRect(x, 4, 2, 10); }
    for (let i = 0; i < w / 60; i++) { // moss
      g.fillStyle = "rgba(70,110,60,.4)"; FX.disc(g, FX.rnd(i + 30) * w, 14, 12 + FX.rnd(i) * 18, 4); g.fill();
    }
  }

  function drawScene(ctx, v, pal, quiet) {
    const sc = SCENES[pal];
    const back = FX.layer("back-" + pal, v.w, v.h, (g, w, h) => {
      const hz = WALK - v.y;
      g.fillStyle = FX.fade(g, 0, 0, 0, hz, sc.sky); g.fillRect(0, 0, w, h);
      if (pal === "castle" || pal === "camp" || pal === "nest") for (let i = 0; i < 130; i++) {
        g.fillStyle = `rgba(255,255,255,${0.2 + FX.rnd(i) * 0.6})`; g.fillRect(FX.rnd(i + 1) * w, FX.rnd(i + 2) * hz * 0.6, 1.6, 1.6);
      }
      if (sc.sun) {
        const [fx, fy, r, c] = sc.sun, x = w * fx, y = hz * fy;
        const gr = g.createRadialGradient(x, y, r * 0.5, x, y, r * 6);
        gr.addColorStop(0, c); gr.addColorStop(0.16, c + "66"); gr.addColorStop(1, c + "00");
        g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = c; FX.disc(g, x, y, r); g.fill();
      }
      ridge(g, w, h, hz - 60, 130, 3, sc.far, true);
      g.fillStyle = FX.fade(g, 0, hz - 200, 0, hz, ["rgba(255,255,255,0)", sc.sky[2] + "66"]); g.fillRect(0, hz - 200, w, 200);
      ridge(g, w, h, hz - 14, 100, 7, sc.mid);
      props(g, w, sc.prop, sc, hz - 34);
      ridge(g, w, h, hz + 12, 60, 13, sc.near);
    });
    ctx.drawImage(back, v.x, v.y, v.w, v.h);
    // drifting cloud or smoke bank
    const cl = FX.layer("cloud-" + pal, 900, 120, g => {
      for (let i = 0; i < 4; i++) cloud(g, 110 + i * 220, 60 + (i % 2) * 22, 0.8 + (i % 3) * 0.3, pal === "nest" ? "rgba(30,10,20,.5)" : "rgba(255,255,255,.16)");
    });
    const span = v.w + 900, off = (v.t * 9) % span;
    for (const d of [0, -span]) ctx.drawImage(cl, v.x + off + d, 36, 900, 120);
    const wall = FX.layer("wall-" + pal, v.w, v.y + v.h - WALK + 8, (g, w, h) => rampart(g, w, h, sc));
    ctx.drawImage(wall, v.x, WALK - 8, v.w, v.y + v.h - WALK + 8);
    for (const x of quiet ? [110, 850] : [130, 350, 610, 830]) brazier(ctx, x, WALK - 2, v.t + x, sc.light);
  }

  function brazier(ctx, x, y, t, light) {
    ctx.fillStyle = "#1e1a20"; ctx.fillRect(x - 2, y - 30, 4, 30);
    FX.poly(ctx, [x - 10, y - 38, x + 10, y - 38, x + 6, y - 28, x - 6, y - 28]); FX.ink(ctx, "#3a3238", 1.5);
    flame(ctx, x, y - 37, 11, t);
    FX.glow(ctx, x, y - 44, 95 + Math.sin(t * 9) * 5, light, 0.34);
  }

  function flame(ctx, x, y, s, t) {
    for (const [k, c] of [[1, "#e8481c"], [0.68, "#ff9a2a"], [0.36, "#fff0a0"]]) {
      const w = s * k, h = s * 2.1 * k * (0.9 + Math.sin(t * 13 + k * 4) * 0.12), sway = Math.sin(t * 7 + k) * s * 0.22;
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - w * 0.7, y);
      ctx.quadraticCurveTo(x - w, y - h * 0.5, x + sway, y - h); ctx.quadraticCurveTo(x + w, y - h * 0.5, x + w * 0.7, y);
      ctx.closePath(); ctx.fill();
    }
  }

  // ---------- creatures ----------
  function wing(ctx, f, fill, bone, feather) {
    const wrist = [-7, -12 - 20 * f], tip = [-46, -12 - 32 * f], a = [-40, 8 - 18 * f], b = [-24, 14 - 8 * f];
    ctx.beginPath(); ctx.moveTo(8, -6); ctx.quadraticCurveTo(6, wrist[1], wrist[0], wrist[1]); ctx.lineTo(tip[0], tip[1]);
    if (feather) for (let i = 0; i < 5; i++) { const q = i / 5; ctx.lineTo(tip[0] + q * 40 - 5, tip[1] + 18 + q * 34 * (1 + f * 0.4)); ctx.lineTo(tip[0] + q * 40 + 7, tip[1] + 11 + q * 30); }
    else { ctx.quadraticCurveTo(-36, (tip[1] + a[1]) / 2, a[0], a[1]); ctx.quadraticCurveTo(-28, a[1] * 0.4, b[0], b[1]); ctx.quadraticCurveTo(-14, 2, -10, 5); }
    ctx.closePath(); FX.ink(ctx, fill, 1.5);
    if (feather) return;
    ctx.strokeStyle = bone; ctx.lineWidth = 2;
    for (const p of [tip, a, b]) { ctx.beginPath(); ctx.moveTo(wrist[0], wrist[1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); }
    ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(6, -5); ctx.lineTo(wrist[0], wrist[1]); ctx.stroke();
  }

  /** Dragon in a 20-unit body radius, facing right. `hide` is [body, shade, belly, wing]. */
  function dragon(ctx, t, hide, kind, flash) {
    const c = i => flash ? "#ffffff" : hide[i], flap = 0.34 + Math.sin(t * 7) * 0.66, fire = kind === "bossP";
    ctx.save(); ctx.translate(3, -2); ctx.scale(0.92, 0.92); wing(ctx, flap * 0.9 + 0.06, c(1), c(1), fire); ctx.restore();
    // tail
    ctx.strokeStyle = "#17110f"; let px = -12, py = 2;
    const tail = [];
    for (let i = 0; i <= 9; i++) tail.push([px - i * 3.7, py + Math.sin(t * 5 - i * 0.5) * i * 0.9]);
    for (const [col, extra] of [["#17110f", 2.4], [c(0), 0]]) tail.forEach((p, i) => {
      if (!i) return; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, 10 - i) + extra;
      ctx.beginPath(); ctx.moveTo(tail[i - 1][0], tail[i - 1][1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    });
    const e = tail[9];
    if (fire) flame(ctx, e[0], e[1] + 6, 8, t); else { FX.poly(ctx, [e[0] + 3, e[1], e[0] - 5, e[1] - 6, e[0] - 13, e[1], e[0] - 5, e[1] + 6]); FX.ink(ctx, c(1), 1.4); }
    // legs
    ctx.strokeStyle = c(1); ctx.lineWidth = 4;
    for (const x of [-7, 7]) { ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x - 4, 14 + Math.sin(t * 7 + x) * 1.5); ctx.lineTo(x - 8, 14); ctx.stroke(); }
    // neck and body
    const nod = Math.sin(t * 3.5) * 1.6;
    for (const [col, lw] of [["#17110f", 13], [c(0), 10]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(9, -1); ctx.quadraticCurveTo(18, -4, 19, -13 + nod); ctx.stroke(); }
    FX.disc(ctx, 0, 0, 17, 11.5); FX.ink(ctx, flash ? "#fff" : FX.fade(ctx, 0, -11, 0, 11, [hide[0], hide[1]]), 1.6);
    FX.disc(ctx, 2, 5, 12, 5); ctx.fillStyle = c(2); ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = 1;
    for (let i = -2; i < 4; i++) { ctx.beginPath(); ctx.moveTo(i * 4, 1.5); ctx.lineTo(i * 4 - 1, 9); ctx.stroke(); }
    // back spikes
    const tall = kind === "dragonK" || kind === "bossV" ? 10 : 5;
    for (let i = 0; i < 5; i++) { const x = -11 + i * 5.4; FX.poly(ctx, [x - 2.6, -9, x - 2, -10 - tall, x + 2.6, -9]); FX.ink(ctx, c(kind === "dragonK" ? 2 : 1), 1); }
    if (kind === "dragonL" || kind === "bossV") {
      ctx.strokeStyle = "#ffb040"; ctx.lineWidth = 1.7; ctx.shadowColor = "#ff5a10"; ctx.shadowBlur = 8;
      for (const s of [-8, 0, 7]) { ctx.beginPath(); ctx.moveTo(s, -8); ctx.lineTo(s + 2.5, -3); ctx.lineTo(s - 1.5, 1); ctx.stroke(); }
      ctx.shadowBlur = 0;
    }
    // head
    ctx.save(); ctx.translate(20, -16 + nod); ctx.rotate(0.12 + Math.sin(t * 3) * 0.06);
    for (const d of kind === "bossV" ? [0, -5] : [0]) { FX.poly(ctx, [-3, -4 + d * 0.3, -16, -11 + d, -5, 1]); FX.ink(ctx, fire ? "#ffe27a" : "#efe2c0", 1.2); }
    const jaw = 2 + Math.max(0, Math.sin(t * 2.2)) * 3;
    FX.poly(ctx, [0, 3, 14, 3 + jaw, 12, 6 + jaw, -2, 7]); FX.ink(ctx, c(1), 1.2);
    ctx.beginPath(); ctx.moveTo(-6, 4); ctx.quadraticCurveTo(-6, -8, 4, -7); ctx.lineTo(16, -1); ctx.quadraticCurveTo(19, 2, 15, 3.5); ctx.lineTo(0, 4); ctx.closePath(); FX.ink(ctx, c(0), 1.6);
    ctx.fillStyle = "#fff"; FX.poly(ctx, [9, 3.4, 10.5, 6.5, 12, 3.4]); ctx.fill();
    FX.disc(ctx, 3.5, -2.5, 2.6, 2); ctx.fillStyle = "#ffe95e"; ctx.fill(); ctx.fillStyle = "#1a0b08"; ctx.fillRect(3.2, -4.2, 1.2, 3.4);
    ctx.restore();
    ctx.save(); ctx.translate(0, -1); wing(ctx, flap, c(3), c(0), fire); ctx.restore();
  }

  function snake(ctx, t, flash) {
    const body = flash ? "#fff" : "#6ea544", dark = flash ? "#fff" : "#35602c";
    const pts = []; for (let i = 0; i < 9; i++) pts.push([8 - i * 5, 6 + Math.sin(t * 8 - i * 0.9) * 2.6 * Math.min(1, i / 2)]);
    for (const [col, ex] of [["#17110f", 3], [dark, 0]]) pts.forEach((p, i) => { if (!i) return; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, 10 - i) + ex; ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
    pts.forEach((p, i) => { if (i % 2) { FX.disc(ctx, p[0], p[1] - 1, Math.max(1, 4 - i * 0.35), 2.4); ctx.fillStyle = body; ctx.fill(); } });
    const sway = Math.sin(t * 5) * 1.5;
    for (const [col, lw] of [["#17110f", 10], [body, 7]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(7, 6); ctx.quadraticCurveTo(4, -3, 8, -8 + sway); ctx.stroke(); }
    FX.disc(ctx, 7, -7 + sway, 8, 7); FX.ink(ctx, dark, 1.4); // hood
    FX.disc(ctx, 11, -9 + sway, 7, 4.6); FX.ink(ctx, body, 1.4);
    ctx.fillStyle = "#ffe23e"; FX.disc(ctx, 13, -10.5 + sway, 1.8); ctx.fill(); ctx.fillStyle = "#200"; ctx.fillRect(12.8, -12 + sway, 0.9, 3);
    if (Math.sin(t * 6) > 0.1) { ctx.strokeStyle = "#e8304a"; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(18, -8 + sway); ctx.lineTo(23, -7 + sway); ctx.lineTo(26, -9 + sway); ctx.moveTo(23, -7 + sway); ctx.lineTo(26, -5 + sway); ctx.stroke(); }
  }

  function spider(ctx, t, flash) {
    const body = flash ? "#fff" : "#7c4796", dark = flash ? "#fff" : "#3b1f50";
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = Math.sin(t * 14 + i * 1.7 + side) * 3, x = (i - 1.5) * 5, fx = (i - 1.5) * 13 + a;
      for (const [col, lw] of [["#17110f", 4], [side < 0 ? dark : body, 2.2]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo((x + fx) * 0.62, -13 - (i % 2) * 3); ctx.lineTo(fx, 13); ctx.stroke(); }
    }
    FX.disc(ctx, -7, -3, 11, 9.5); FX.ink(ctx, FX.fade(ctx, 0, -12, 0, 7, flash ? ["#fff", "#fff"] : ["#a668c4", dark]), 1.6);
    ctx.fillStyle = "#ffcf4a"; FX.poly(ctx, [-10, -8, -4, -8, -8, -3, -4, 2, -10, 2, -6, -3]); ctx.fill();
    FX.disc(ctx, 6, 0, 7, 6); FX.ink(ctx, body, 1.4);
    ctx.fillStyle = "#ff4a5a"; for (const [x, y] of [[8, -3], [11, -1], [7, 1], [10, 2.4]]) { FX.disc(ctx, x, y, 1.4); ctx.fill(); }
    ctx.strokeStyle = "#f0e8d8"; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(12, 3); ctx.lineTo(13, 7); ctx.moveTo(9, 4); ctx.lineTo(10, 8); ctx.stroke();
  }

  function drawEnemy(ctx, s, e) {
    const m = FX.mem(e), d = e.def, flash = e.hitT > 0.05;
    const want = e.vx > 4 ? 1 : e.vx < -4 ? -1 : (m.face || (s.player.x > e.x ? 1 : -1));
    m.face = want; m.turn = m.turn === undefined ? want : FX.lerp(m.turn, want, FX.ease(10));
    FX.shadow(ctx, e.x, WALK + 3, e.r * (d.fly ? 0.9 : 1.2), 4, d.fly ? 0.2 : 0.4);
    if (d.boss || e.type === "dragonL") FX.glow(ctx, e.x, e.y, e.r * 3, e.type === "bossP" ? "#ff9a20" : "#e8400c", 0.4 + Math.sin(e.t * 5) * 0.08);
    ctx.save(); ctx.translate(e.x, d.fly ? e.y : WALK - 12); ctx.scale(Math.abs(m.turn) < 0.2 ? 0.2 * want : m.turn, 1);
    if (d.fly) {
      const k = e.r / 20; ctx.scale(k, k);
      if (e.type === "dragonS") ctx.scale(1.12, 0.9);
      ctx.rotate(FX.clamp(e.vy / 260, -0.4, 0.4)); dragon(ctx, e.t, HIDES[e.type], e.type, flash);
    } else if (e.type === "snake") snake(ctx, e.t, flash); else spider(ctx, e.t, flash);
    ctx.restore();
    if (e.burnT > 0) { flame(ctx, e.x, (d.fly ? e.y : WALK - 12) - e.r * 0.4, 8, e.t * 2); FX.glow(ctx, e.x, e.y, 36, "#ff7a20", 0.5); }
    if (!d.boss && e.hp < e.maxHp && e.hp > 0) FX.bar(ctx, e.x - 20, e.y - e.r - 24, 40, 7, e.hp / e.maxHp, ["#ffb070", "#e0402a"]);
    if (!FX.view.calm && (e.type === "bossP" || e.type === "bossV") && Math.random() < 0.5)
      FX.emit({ kind: "spark", x: e.x + (Math.random() - 0.5) * e.r * 2, y: e.y + (Math.random() - 0.5) * e.r, vx: 0, vy: -50, life: 0.7, size: 3, color: "#ffa030" });
  }

  // ---------- archer ----------
  function weaponArt(ctx, kind, pull) {
    if (kind === "arrow") {
      ctx.strokeStyle = "#17110f"; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(2, 0, 19, -1.15, 1.15); ctx.stroke();
      ctx.strokeStyle = "#b07a3c"; ctx.lineWidth = 3; ctx.stroke();
      const sx = 2 + Math.cos(1.15) * 19, sy = Math.sin(1.15) * 19, back = sx - 2 - pull * 13;
      ctx.strokeStyle = "#f2ead8"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, -sy); ctx.lineTo(back, 0); ctx.lineTo(sx, sy); ctx.stroke();
      if (pull > 0.3) { ctx.save(); ctx.translate(back + 14, 0); shaft(ctx); ctx.restore(); }
    } else if (kind === "colt") {
      ctx.translate(-(1 - pull) * 5, 0); FX.box(ctx, 8, -5, 22, 6, 1.5); FX.ink(ctx, "#aeb6c4", 1.4);
      FX.box(ctx, 9, -2, 9, 7, 2); FX.ink(ctx, "#6c7484", 1.3); FX.poly(ctx, [9, 2, 15, 2, 12, 12, 6, 11]); FX.ink(ctx, "#7a4a28", 1.3);
    } else if (kind === "dynamite") { ctx.translate(14, -3); ctx.rotate(0.8); stick(ctx); } else { FX.disc(ctx, 16, 0, 7); FX.ink(ctx, "#7a3a24", 1.5); FX.glow(ctx, 16, 0, 22, "#ff7a20", 0.9); flame(ctx, 16, 1, 6, FX.view.t); }
  }
  function shaft(ctx) {
    ctx.strokeStyle = "#17110f"; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(12, 0); ctx.stroke();
    ctx.strokeStyle = "#d9b878"; ctx.lineWidth = 1.8; ctx.stroke();
    FX.poly(ctx, [11, -3.6, 19, 0, 11, 3.6]); FX.ink(ctx, "#eef3fa", 1);
    ctx.fillStyle = "#e0483a"; FX.poly(ctx, [-16, -4, -8, 0, -16, 4, -13, 0]); ctx.fill();
  }
  function stick(ctx) {
    FX.box(ctx, -9, -3.5, 18, 7, 2); FX.ink(ctx, "#d8382c", 1.3); ctx.fillStyle = "#f4e2b8"; ctx.fillRect(-3, -3.5, 5, 7);
    ctx.strokeStyle = "#e8d8b0"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(9, 0); ctx.quadraticCurveTo(13, -5, 15, -2); ctx.stroke();
    FX.glow(ctx, 15, -3, 10, "#ffd060", 1);
  }

  function archer(ctx, x, y, ang, kind, pull, t) {
    const face = Math.cos(ang) < 0 ? -1 : 1, feet = WALK - y;
    ctx.save(); ctx.translate(x, y); ctx.save(); ctx.scale(face, 1);
    const sway = Math.sin(t * 2.4) * 2;
    // cloak, legs, tunic
    ctx.beginPath(); ctx.moveTo(-5, -12); ctx.quadraticCurveTo(-20 - sway, 2, -17 - sway, feet - 1); ctx.lineTo(1, feet - 5); ctx.lineTo(6, -10); ctx.closePath(); FX.ink(ctx, "#8e2a34", 1.6);
    for (const [lx, c] of [[-5, "#3a2c28"], [3, "#4c3a32"]]) { FX.box(ctx, lx - 3, 4, 7, feet - 5, 2); FX.ink(ctx, c, 1.4); FX.box(ctx, lx - 3, feet - 6, 10, 6, 2); FX.ink(ctx, "#20181a", 1.2); }
    FX.box(ctx, -9, -11, 18, 20, 5); FX.ink(ctx, FX.fade(ctx, -9, 0, 9, 0, ["#2d6a4c", "#4f9a68"]), 1.6);
    ctx.fillStyle = "#5a3a20"; ctx.fillRect(-9, 3, 18, 4); ctx.fillStyle = "#ffd06a"; ctx.fillRect(-2, 2.5, 5, 5);
    // quiver
    ctx.save(); ctx.translate(-9, -8); ctx.rotate(-0.5); FX.box(ctx, -3.5, -8, 7, 19, 2); FX.ink(ctx, "#7a4a28", 1.3);
    for (let i = -1; i < 2; i++) { ctx.fillStyle = i ? "#e0483a" : "#f0e6d2"; ctx.fillRect(i * 2.2 - 1, -14, 2, 7); } ctx.restore();
    // head and hood
    FX.disc(ctx, 2, -19, 7, 7.5); FX.ink(ctx, "#efc49a", 1.4);
    ctx.fillStyle = "#1a1210"; FX.disc(ctx, 5.5, -20, 1.2, 1.6); ctx.fill();
    ctx.beginPath(); ctx.moveTo(6, -27); ctx.quadraticCurveTo(-9, -32, -10, -17); ctx.quadraticCurveTo(-9, -9, 1, -11); ctx.quadraticCurveTo(-4, -16, 0, -22); ctx.quadraticCurveTo(3, -25, 8, -23); ctx.closePath(); FX.ink(ctx, "#2d6a4c", 1.6);
    ctx.restore();
    // arms follow the aim
    ctx.translate(0, -6); ctx.rotate(ang); if (face < 0) ctx.scale(1, -1);
    ctx.strokeStyle = "#17110f"; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(16, 0); ctx.stroke();
    ctx.strokeStyle = "#4f9a68"; ctx.lineWidth = 5.5; ctx.stroke(); FX.disc(ctx, 17, 0, 3.4); FX.ink(ctx, "#efc49a", 1.1);
    weaponArt(ctx, kind, pull); ctx.restore();
  }

  function drawBullet(ctx, b, t) {
    const a = Math.atan2(b.vy, b.vx), c = { arrow: "#fff2c8", colt: "#ffe08a", dynamite: "#ffb050", firestone: "#ff7a20" }[b.weapon];
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(a);
    ctx.fillStyle = FX.fade(ctx, -60, 0, 0, 0, ["rgba(255,255,255,0)", c]); ctx.globalAlpha = 0.6; FX.poly(ctx, [-60, 0, 0, -3, 0, 3]); ctx.fill(); ctx.globalAlpha = 1;
    if (b.weapon === "arrow") shaft(ctx);
    else if (b.weapon === "colt") { FX.box(ctx, -5, -2, 11, 4, 2); ctx.fillStyle = "#fff6d0"; ctx.fill(); FX.glow(ctx, 0, 0, 16, "#ffc040", 0.9); }
    else if (b.weapon === "dynamite") { ctx.rotate(t * 14); stick(ctx); }
    else { FX.glow(ctx, 0, 0, 30, "#ff7a20", 0.9); FX.disc(ctx, 0, 0, 6); FX.ink(ctx, "#8a3a20", 1.4); ctx.rotate(-Math.PI / 2 * 1); flame(ctx, 0, 0, 7, t); }
    ctx.restore();
    if (b.weapon === "firestone" && !FX.view.calm) FX.emit({ kind: "smoke", x: b.x, y: b.y, vx: 0, vy: -20, life: 0.4, size: 4, grow: 14, color: "#ff8a30", alpha: 0.5 });
  }

  function drawPickup(ctx, pk, t) {
    const c = D.weapons[pk.type].color, y = pk.y + Math.sin(t * 3 + pk.x) * 3;
    if (pk.life < 2.5 && Math.floor(pk.life * 8) % 2) return;
    FX.glow(ctx, pk.x, y, 40, c, 0.6);
    FX.disc(ctx, pk.x, y, 16); FX.ink(ctx, "rgba(22,14,30,.86)", 2.5, c);
    ctx.save(); ctx.translate(pk.x - 4, y); ctx.scale(0.62, 0.62); icon(ctx, pk.type); ctx.restore();
  }
  function icon(ctx, kind) {
    ctx.save();
    if (kind === "arrow") { ctx.rotate(-0.7); shaft(ctx); }
    else if (kind === "colt") { ctx.translate(-16, 0); weaponArt(ctx, "colt", 1); }
    else if (kind === "dynamite") { ctx.rotate(-0.5); stick(ctx); }
    else { FX.disc(ctx, 2, 4, 9); FX.ink(ctx, "#8a3a20", 1.6); flame(ctx, 2, 4, 9, FX.view.t); }
    ctx.restore();
  }

  // ---------- events seen by comparing frames ----------
  function react(s) {
    if (prevState !== s) { prevState = s; prevEnemies = []; prevHp = s.hp; shake = 0; FX.clear(); }
    const now = new Set(s.enemies);
    for (const e of prevEnemies) if (!now.has(e)) {
      const hide = HIDES[e.type], c = hide ? hide[0] : e.def.color, big = e.def.boss ? 3 : 1;
      FX.burst(12 * big, 190 * Math.sqrt(big), { kind: "chunk", x: e.x, y: e.y, life: 0.8, size: 3.2 * big, color: c, g: 420 });
      FX.burst(9 * big, 70 * big, { kind: "smoke", x: e.x, y: e.y, life: 0.8, size: 9 * big, grow: 24, color: "#3a3038", alpha: 0.5 });
      if (e.def.fly) FX.burst(10 * big, 240, { kind: "spark", x: e.x, y: e.y, life: 0.6, size: 3, color: "#ffb040", g: 140 });
      FX.emit({ kind: "ring", x: e.x, y: e.y, life: 0.35, size: 8, grow: 170 * big, color: "#ffe2a0", spin: 0 });
      FX.emit({ kind: "text", str: "+" + e.def.score, x: e.x, y: e.y - 18, vx: 0, vy: -46, life: 0.9, size: 17 + big * 3, color: "#ffe9a0" });
      if (e.def.boss) shake = 14;
    }
    prevEnemies = s.enemies.slice();
    if (s.hp < prevHp - 1) { shake = Math.max(shake, 7); FX.burst(10, 170, { kind: "spark", x: s.player.x, y: s.player.y, life: 0.4, size: 3, color: "#ff5a48" }); }
    prevHp = s.hp;
  }

  function drawWorld(ctx, v, s, live) {
    if (live) react(s);
    shake = Math.max(0, shake - v.dt * 30);
    ctx.save();
    if (!v.calm && shake) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    drawScene(ctx, v, s.chapter.pal);
    for (const pk of s.pickups) drawPickup(ctx, pk, v.t);
    for (const e of s.enemies) drawEnemy(ctx, s, e);
    for (const b of s.bullets) drawBullet(ctx, b, v.t);
    const p = s.player, ang = Math.atan2(s.aim.y - p.y, s.aim.x - p.x), rof = D.weapons[s.weapon].rof;
    FX.shadow(ctx, p.x, WALK + 3, 20, 5, 0.45);
    ctx.globalAlpha = p.hitT > 0 && Math.floor(p.hitT * 16) % 2 ? 0.45 : 1;
    archer(ctx, p.x, p.y, ang, s.weapon, 1 - FX.clamp(p.fireCd * rof, 0, 1), v.t); ctx.globalAlpha = 1;
    if (p.fireCd * rof > 0.8 && s.weapon !== "arrow") FX.glow(ctx, p.x + Math.cos(ang) * 34, p.y - 6 + Math.sin(ang) * 34, 40, "#ffd070", 1);
    for (const pt of s.particles) { ctx.globalAlpha = FX.clamp(pt.life * 2, 0, 1); ctx.fillStyle = pt.color; FX.disc(ctx, pt.x, pt.y, 2.4); ctx.fill(); }
    ctx.globalAlpha = 1; FX.particles(ctx); ctx.restore();
    if (s.hp <= 30 && s.hp > 0) FX.vignette(ctx, 0.5 + Math.sin(v.t * 5) * 0.15, "#b01818");
    FX.vignette(ctx, 0.55);
  }

  // ---------- screens ----------
  function hud(ctx, v, s) {
    const L = v.x + 18, R = v.x + v.w - 18, T = v.y + 16, B = v.y + v.h - 16;
    const label = (str, x, y, o) => FX.text(ctx, str, x, y, Object.assign({ font: SERIF, line: "rgba(10,6,14,.85)", width: 3.5 }, o));
    label(s.chapter.name, L, T + 12, { size: 25, align: "left", color: "#ffe2a0" });
    label(s.bossSpawned ? "Boss" : "Wave " + Math.max(1, s.waveIdx + 1) + " of " + s.chapter.waves, L, T + 37, { size: 16, align: "left", color: "#f0e6d2" });
    label(String(Math.round(s.score)), AW / 2, T + 12, { size: 30 }); label(s.kills + (s.kills === 1 ? " kill" : " kills"), AW / 2, T + 37, { size: 15, color: "#d8cce8" });
    FX.bar(ctx, R - 210, T + 2, 210, 20, s.hp / D.player.hp, s.hp > 30 ? ["#9df0a0", "#2fa35a"] : ["#ffa08a", "#d83a2c"]);
    label("♥ " + Math.ceil(s.hp), R - 105, T + 12.5, { size: 14 });
    Object.keys(D.weapons).forEach((k, i) => {
      const x = AW / 2 - 130 + i * 66, y = B - 54, on = s.weapon === k, left = k === "arrow" ? Infinity : s.ammo[k] || 0;
      ctx.globalAlpha = left ? 1 : 0.4;
      FX.box(ctx, x, y, 60, 52, 9); FX.ink(ctx, on ? "rgba(96,62,20,.92)" : "rgba(16,11,22,.78)", on ? 3 : 1.5, on ? "#ffd06a" : "rgba(255,255,255,.25)");
      ctx.save(); ctx.translate(x + 30, y + 21); ctx.scale(0.85, 0.85); icon(ctx, k); ctx.restore();
      FX.text(ctx, String(i + 1), x + 9, y + 10, { size: 11, color: "#d8cce8" });
      FX.text(ctx, left === Infinity ? "∞" : String(left), x + 51, y + 42, { size: 13, align: "right", color: "#ffe9a0" });
      ctx.globalAlpha = 1;
    });
    if (s.bossRef && s.bossRef.hp > 0) {
      label(s.bossRef.def.boss === "phoenix" ? "PHOENIX" : "ASHMAW", AW / 2, T + 66, { size: 18, color: "#ff9a6a" });
      FX.bar(ctx, AW / 2 - 200, T + 78, 400, 14, s.bossRef.hp / s.bossRef.maxHp, ["#ffb060", "#c8281c"]);
    }
    if (s.time < 6) FX.text(ctx, "Mouse to aim   Click or Space to shoot   1-4 to change weapon", AW / 2, B - 74, { size: 14, line: "rgba(0,0,0,.7)", weight: 600 });
  }

  function crosshair(ctx, s, t) {
    const { x, y } = s.aim, g = 8 + FX.clamp(s.player.fireCd * 14, 0, 8);
    for (const [c, w] of [["rgba(0,0,0,.6)", 5], ["#fff4cc", 2.2]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + Math.PI / 4; ctx.moveTo(x + Math.cos(a) * g, y + Math.sin(a) * g); ctx.lineTo(x + Math.cos(a) * (g + 8), y + Math.sin(a) * (g + 8)); }
      ctx.stroke();
    }
    ctx.fillStyle = "#ff6a48"; FX.disc(ctx, x, y, 2); ctx.fill();
  }

  function title(ctx, v) {
    drawScene(ctx, v, "castle", true);
    const t = v.t, bx = AW / 2 + Math.sin(t * 0.5) * 60, by = AH * 0.27 + Math.sin(t * 1.1) * 12;
    FX.glow(ctx, bx, by, 260, "#c23a14", 0.5);
    ctx.save(); ctx.translate(bx, by); ctx.scale(Math.cos(t * 0.5) < 0 ? -4.3 : 4.3, 4.3); dragon(ctx, t * 0.55, HIDES.bossV, "bossV", false); ctx.restore();
    archer(ctx, 150, WALK - 24, -0.55 + Math.sin(t) * 0.05, "arrow", 1, t);
    archer(ctx, 812, WALK - 24, Math.PI + 0.6 - Math.sin(t * 1.2) * 0.05, "firestone", 1, t);
    if (!v.calm && Math.random() < 0.3) FX.emit({ kind: "spark", x: v.x + Math.random() * v.w, y: AH, vx: 20, vy: -70 - Math.random() * 50, life: 3, size: 2.4, color: "#ff9a40" });
    FX.particles(ctx); FX.vignette(ctx, 0.75);
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.8)"; ctx.shadowBlur = 24;
    FX.text(ctx, "WYRM WALL ARCHER", AW / 2, AH * 0.565, { size: 84, font: SERIF, weight: 800, fit: 820, color: FX.fade(ctx, 0, AH * 0.5, 0, AH * 0.63, ["#fff4c8", "#ffb43c", "#b8481c"]), line: "#1c0a10", width: 12 }); ctx.restore();
    FX.text(ctx, "Hold the wall. Drop the wyrms.", AW / 2, AH * 0.665, { size: 22, font: SERIF, color: "#f4e6cc", line: "rgba(0,0,0,.7)", width: 4 });
    D.chapters.forEach((c, i) => {
      const x = AW / 2 - 366 + i * 124;
      FX.box(ctx, x, AH * 0.85, 112, 40, 8); FX.ink(ctx, "rgba(18,12,28,.86)", 1.5, "rgba(255,208,106,.6)");
      FX.text(ctx, (i + 1) + "  " + c.name, x + 56, AH * 0.85 + 21, { size: 13, color: "#ffe9c0", fit: 98 });
    });
    ctx.globalAlpha = v.calm ? 1 : 0.88 + Math.sin(t * 4) * 0.12;
    FX.text(ctx, "Click or press Space to start", AW / 2, AH * 0.755, { size: 20, line: "rgba(0,0,0,.75)", width: 4 }); ctx.globalAlpha = 1;
    FX.text(ctx, "or press 1-6 to pick a chapter", AW / 2, AH * 0.955, { size: 14, weight: 600, color: "#d8cce8", line: "rgba(0,0,0,.75)" });
  }

  function endPanel(ctx, v, s, screen) {
    const lost = screen === "lost", won = screen === "won", y = AH * 0.28;
    ctx.fillStyle = "rgba(8,5,12,.55)"; ctx.fillRect(v.x, v.y, v.w, v.h);
    FX.box(ctx, AW / 2 - 270, y, 540, 250, 18); FX.ink(ctx, FX.fade(ctx, 0, y, 0, y + 250, ["rgba(52,36,58,.96)", "rgba(20,13,26,.96)"]), 3, lost ? "#c8483a" : "#ffd06a");
    const row = (str, dy, o) => FX.text(ctx, str, AW / 2, y + dy, Object.assign({ font: SERIF, fit: 490 }, o));
    row(won ? "The nest is silent" : lost ? "The wall has fallen" : s.chapter.name + " HELD", 56, { size: 42, color: lost ? "#ff9a86" : "#ffdf90" });
    row(String(Math.round(s.score)), 116, { size: 54 });
    row(won ? ratingFor(s.score) : s.kills + " wyrms and crawlers stopped", 162, { size: 20, color: "#e0d0ee" });
    row(lost ? "R to try again   T for title" : won ? "Space for title" : "Space for next chapter   R to replay", 212, { size: 18, color: "#fff2cc" });
  }

  function render(ctx, view, s, screen) {
    const v = FX.begin(ctx, AW, AH);
    if (screen === "title") { prevState = null; title(ctx, v); return; }
    const live = screen === "playing";
    drawWorld(ctx, v, s, true);
    if (live) { hud(ctx, v, s); crosshair(ctx, s, v.t); } else endPanel(ctx, v, s, screen);
  }

  function ratingFor(score) {
    const par = D.chapters.reduce((x, c) => x + c.par, 0);
    const r = score / par;
    return r >= 0.9 ? "DRAGON SLAYER" : r >= 0.6 ? "SCALED FURY" : r >= 0.3 ? "WYRMLING" : "CHARRED";
  }

  root.GF_RENDER = { init, render, ratingFor };
})(typeof window !== "undefined" ? window : globalThis);
