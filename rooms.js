// Walk-in interiors: one themed room per project, each in its own scene (the town
// is not drawn while you are inside, and vice versa). Rooms are built on first visit.
import * as THREE from "three";
import { Pile, canvasTex, fitText, picture, LIT, indoor } from "./geo.js";
import { makeCharacter } from "./characters.js";
import { createMagic, giveWand } from "./magic.js";
import { raiseArm } from "./walk.js";
import { shadeHex } from "./buildings.js";

const W = 23, D = 18, H = 7.4, PR = 0.55; // room size, visitor radius
const SERIF = "$px 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif", SANS = SERIF;

// ---------- floors ----------
const floors = {
  tiles: (a, line, n = 4) => canvasTex(512, 512, (x, w) => {
    x.fillStyle = a; x.fillRect(0, 0, w, w); x.strokeStyle = line; x.lineWidth = 3;
    for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo((i * w) / n, 0); x.lineTo((i * w) / n, w); x.moveTo(0, (i * w) / n); x.lineTo(w, (i * w) / n); x.stroke(); }
  }),
  marble: (a, b, vein) => canvasTex(512, 512, (x, w) => {
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      x.save(); x.beginPath(); x.rect(i * 256, j * 256, 256, 256); x.clip(); x.fillStyle = (i + j) % 2 ? b : a; x.fillRect(0, 0, w, w); x.strokeStyle = vein;
      for (let q = 0; q < 7; q++) { x.globalAlpha = 0.1 + (q % 3) * 0.08; x.lineWidth = 1 + (q % 3); x.beginPath(); x.moveTo(i * 256 + q * 50 - 40, j * 256); x.bezierCurveTo(i * 256 + q * 30, j * 256 + 90, i * 256 + q * 70, j * 256 + 170, i * 256 + q * 44 + 30, j * 256 + 256); x.stroke(); }
      x.restore();
    }
  }),
};

// ---------- things to hang on walls and screens ----------
const art = {
  chart: (bg, a, b) => canvasTex(512, 320, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = a;
    [90, 130, 110, 170, 155, 205, 235].forEach((v, i) => { x.globalAlpha = 0.55 + i * 0.07; x.fillRect(46 + i * 62, h - 34 - v, 38, v); }); x.globalAlpha = 1;
    x.strokeStyle = b; x.lineWidth = 7; x.lineJoin = "round"; x.beginPath(); [70, 105, 98, 150, 170, 200, 252].forEach((v, i) => x.lineTo(65 + i * 62, h - 44 - v)); x.stroke();
    x.fillStyle = b; x.fillRect(30, h - 34, w - 60, 4);
  }),
  sheet: (ac) => canvasTex(512, 320, (x, w, h) => {
    x.fillStyle = "#fbfdfb"; x.fillRect(0, 0, w, h); x.fillStyle = ac; x.fillRect(0, 0, w, 42);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) {
      if (r % 2) { x.fillStyle = "#eaf2f0"; x.fillRect(c * 86, 42 + r * 31, 86, 31); }
      x.fillStyle = c === 5 ? (r % 3 ? "#2f9c74" : "#d2604b") : "#8a9aa0"; x.fillRect(c * 86 + 12, 53 + r * 31, 26 + ((r * 37 + c * 23) % 40), 9);
    }
  }),
  code: () => canvasTex(512, 320, (x, w, h) => {
    x.fillStyle = "#18222d"; x.fillRect(0, 0, w, h); const C = ["#7ee0b5", "#f6c95c", "#8fb8f2", "#f08e7d", "#c9d3dc"];
    for (let r = 0; r < 14; r++) { let p = 24 + [0, 1, 2, 2, 3, 2, 1, 0, 0, 1, 2, 2, 1, 0][r] * 24; for (let k = 0; k < 2 + (r % 3); k++) { const l = 30 + ((r * 53 + k * 71) % 78); x.fillStyle = C[(r + k * 2) % 5]; x.fillRect(p, 18 + r * 21, l, 9); p += l + 12; } }
  }),
  ecg: () => canvasTex(512, 320, (x, w, h) => {
    x.fillStyle = "#0e2430"; x.fillRect(0, 0, w, h);
    const line = (y, c, f) => { x.strokeStyle = c; x.lineWidth = 6; x.beginPath(); for (let i = 0; i <= w; i += 4) x.lineTo(i, y - f(i % 170)); x.stroke(); };
    line(110, "#53e0a1", (i) => (i > 70 && i < 82 ? 76 : i >= 82 && i < 94 ? -30 : i > 110 && i < 135 ? 14 : 0));
    line(215, "#5cc8f2", (i) => Math.sin(i / 27) * 22); x.fillStyle = "#53e0a1"; x.font = "700 54px system-ui"; x.fillText("72", 420, 62); x.fillStyle = "#5cc8f2"; x.fillText("98", 420, 296);
  }),
  xray: () => canvasTex(320, 420, (x, w, h) => {
    x.fillStyle = "#0b1a26"; x.fillRect(0, 0, w, h); x.strokeStyle = "#cfe8f5"; x.lineCap = "round"; x.globalAlpha = 0.85; x.lineWidth = 16;
    x.beginPath(); x.moveTo(160, 40); x.lineTo(160, 380); x.stroke(); x.lineWidth = 9;
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { x.beginPath(); x.moveTo(160, 90 + i * 32); x.quadraticCurveTo(160 + s * (90 + i * 5), 74 + i * 32, 160 + s * (84 + i * 6), 128 + i * 32); x.stroke(); }
  }),
  plan: (ink, bg, seed = 0) => canvasTex(512, 384, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = ink; x.lineWidth = 9; x.strokeRect(50, 44, 412, 296); x.lineWidth = 6;
    const v = 210 + seed * 40; x.beginPath(); x.moveTo(v, 44); x.lineTo(v, 150); x.moveTo(v, 206); x.lineTo(v, 340); x.moveTo(v, 206); x.lineTo(330 + seed * 10, 206); x.moveTo(390, 206); x.lineTo(462, 206); x.stroke();
    x.lineWidth = 2.5; x.strokeRect(74, 70, 84, 52); x.strokeRect(74, 230, 60, 84); x.strokeRect(v + 40, 240, 110, 66); x.beginPath(); x.arc(v, 206, 56, -Math.PI / 2, 0); x.stroke(); x.beginPath(); x.arc(v + 95, 110, 34, 0, 7); x.stroke();
  }),
  poster: (bg, fg, big, small, font = SERIF) => canvasTex(384, 512, (x, w, h) => {
    x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle";
    x.globalAlpha = 0.9; x.beginPath(); x.arc(w / 2, 196, 112, 0, 7); x.fill(); x.globalAlpha = 1; x.fillStyle = bg; fitText(x, big, 180, 130, font); x.fillText(big, w / 2, 204);
    x.fillStyle = fg; fitText(x, small, w - 70, 40, font); x.fillText(small, w / 2, 402); x.fillRect(w / 2 - 34, 440, 68, 4);
  }),
  sketch: (i) => canvasTex(256, 200, (x, w, h) => {
    x.fillStyle = "#fdf8ec"; x.fillRect(0, 0, w, h); x.strokeStyle = "#4a3b30"; x.lineWidth = 4; x.lineJoin = "round";
    if (i % 3 === 0) { x.strokeRect(58, 90, 140, 46); x.strokeRect(44, 76, 24, 60); x.strokeRect(188, 76, 24, 60); x.strokeRect(68, 56, 120, 36); }
    else if (i % 3 === 1) { x.beginPath(); x.moveTo(128, 30); x.lineTo(128, 84); x.moveTo(78, 122); x.quadraticCurveTo(128, 46, 178, 122); x.closePath(); x.stroke(); x.beginPath(); x.arc(128, 128, 12, 0, 7); x.stroke(); }
    else { x.beginPath(); x.ellipse(128, 96, 76, 20, 0, 0, 7); x.stroke(); for (const p of [76, 128, 180]) { x.beginPath(); x.moveTo(p, 108); x.lineTo(p, 164); x.stroke(); } }
  }),
  worldmap: () => canvasTex(1024, 512, (x, w, h) => {
    x.fillStyle = "#e8f6f5"; x.fillRect(0, 0, w, h); x.fillStyle = "#8fd0cb"; // dotted continents, very roughly
    const land = [[190, 150, 130, 80], [250, 330, 60, 110], [300, 70, 50, 34], [500, 130, 80, 50], [530, 290, 78, 118], [700, 140, 200, 86], [720, 250, 40, 56], [840, 380, 68, 42]];
    for (let i = 8; i < w; i += 17) for (let j = 8; j < h; j += 17) if (land.some(([a, b, c, d]) => ((i - a) / c) ** 2 + ((j - b) / d) ** 2 < 1)) { x.beginPath(); x.arc(i, j, 6, 0, 7); x.fill(); }
    x.strokeStyle = "#e4695a"; x.lineWidth = 5; x.setLineDash([14, 12]);
    for (const [a, b] of [[200, 150], [500, 130], [545, 300], [840, 380]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo((a + 722) / 2, Math.min(b, 230) - 110, 722, 240); x.stroke(); }
    x.setLineDash([]); x.fillStyle = "#e4695a"; for (const [a, b] of [[200, 150], [500, 130], [545, 300], [840, 380], [722, 240]]) { x.beginPath(); x.arc(a, b, a === 722 ? 17 : 11, 0, 7); x.fill(); }
  }),
  board: (cols) => canvasTex(640, 384, (x, w, h) => {
    x.fillStyle = "#fbfcfa"; x.fillRect(0, 0, w, h); x.fillStyle = "#44525c"; x.font = "800 30px system-ui"; ["To do", "Doing", "Shipped"].forEach((t, i) => x.fillText(t, 34 + i * 206, 48));
    [[0, 0], [0, 1], [1, 0], [2, 0], [2, 1], [2, 2]].forEach(([c, r], i) => { x.fillStyle = cols[i % cols.length]; x.save(); x.translate(38 + c * 206, 74 + r * 100); x.rotate(((i % 3) - 1) * 0.03); x.fillRect(0, 0, 150, 82); x.fillStyle = "rgba(50,40,30,.45)"; x.fillRect(14, 20, 110, 8); x.fillRect(14, 40, 76, 8); x.restore(); });
  }),
  compare: () => canvasTex(768, 384, (x, w, h) => { // three hospitals side by side, one clearly the better fit
    x.fillStyle = "#f5f8ff"; x.fillRect(0, 0, w, h); for (let i = 0; i < 3; i++) { const u = 28 + i * 242; x.fillStyle = i === 1 ? "#2447b0" : "#ffffff"; x.beginPath(); x.roundRect(u, i === 1 ? 22 : 40, 226, i === 1 ? 340 : 304, 18); x.fill(); const c = i === 1 ? "#ffffff" : "#2447b0"; x.fillStyle = c; x.fillRect(u + 88, 70, 50, 14); x.fillRect(u + 106, 52, 14, 50); x.font = "700 40px system-ui, sans-serif"; x.textAlign = "center"; x.fillText("₹".repeat(3 - (i === 1)), u + 113, 168); x.font = "30px system-ui, sans-serif"; x.fillText("★★★★★".slice(0, 5 - (i !== 1)), u + 113, 214); x.globalAlpha = 0.45; for (let k = 0; k < 3; k++) x.fillRect(u + 34, 244 + k * 26, 158 - k * 22, 9); x.globalAlpha = 1; } }),
  eyes: () => canvasTex(256, 384, (x, w, h) => { x.fillStyle = "#fffdf6"; x.fillRect(0, 0, w, h); x.fillStyle = "#1c2440"; x.textAlign = "center"; [["Z", 96], ["O M", 62], ["E D O", 44], ["K N E E", 31], ["H I P E Y E", 22]].reduce((y, [t, q]) => { x.font = `700 ${q}px Georgia, serif`; x.fillText(t, w / 2, y + q); return y + q + 20; }, 14); }),
  titleCard: (biz) => canvasTex(1024, 576, (x, w, h) => { // shown when a project has no screenshot in config.js
    const [bg, fg] = biz.sign; x.fillStyle = bg; x.fillRect(0, 0, w, h); x.globalAlpha = 0.22; x.strokeStyle = biz.accent; x.lineWidth = 26; for (let i = 1; i < 7; i++) { x.beginPath(); x.arc(w * 0.86, h * 1.02, i * 92, 0, 7); x.stroke(); } x.globalAlpha = 1;
    x.strokeStyle = fg; x.lineWidth = 3; x.strokeRect(28, 28, w - 56, h - 56); x.fillStyle = fg; x.textBaseline = "middle"; fitText(x, biz.name, w - 180, 128, SERIF); x.fillText(biz.name, 84, h * 0.4); x.fillStyle = biz.accent; x.fillRect(88, h * 0.56, 120, 8);
    x.fillStyle = fg; x.font = "600 40px system-ui, sans-serif"; x.fillText(biz.tagline, 86, h * 0.68); x.globalAlpha = 0.7; x.font = "30px system-ui, sans-serif"; x.fillText(new URL(biz.url).host.replace("www.", ""), 86, h * 0.8);
  }),
  portrait: (i) => canvasTex(256, 320, (x, w, h) => { // stern ancestors
    x.fillStyle = ["#3a2d3f", "#2f3f3a", "#4a2f2c", "#2c3550"][i % 4]; x.fillRect(0, 0, w, h); x.fillStyle = ["#7a2e3c", "#3d5a8a", "#4f7a5a", "#7a64a8"][(i * 3) % 4]; x.beginPath(); x.ellipse(128, 330, 104, 130, 0, 0, 7); x.fill(); x.fillStyle = ["#e3b48f", "#a8745a", "#c99478", "#8a5a44"][i % 4]; x.beginPath(); x.ellipse(128, 150, 42, 54, 0, 0, 7); x.fill();
    if (i % 2) { x.fillStyle = "#d9d3df"; x.beginPath(); x.moveTo(88, 160); x.quadraticCurveTo(128, 330, 168, 160); x.quadraticCurveTo(128, 196, 88, 160); x.fill(); } else { x.fillStyle = "#4a2f26"; x.beginPath(); x.ellipse(128, 112, 50, 34, 0, Math.PI, 0); x.fill(); }
    if (i % 3) { x.fillStyle = "#241a30"; x.beginPath(); x.ellipse(128, 106, 74, 13, 0, 0, 7); x.fill(); x.beginPath(); x.moveTo(84, 104); x.lineTo(148, 14); x.lineTo(170, 104); x.fill(); } x.fillStyle = "#1a1420"; for (const e of [-16, 16]) { x.beginPath(); x.arc(128 + e, 146, 4.5, 0, 7); x.fill(); }
  }),
  word: (txt, color, font, w = 1024, h = 200) => { const t = canvasTex(w, h, (x) => { x.fillStyle = color; x.textAlign = "center"; x.textBaseline = "middle"; fitText(x, txt, w - 40, Math.round(h * 0.72), font); x.fillText(txt, w / 2, h / 2 + 6); }); t.userData.alpha = true; return t; },
  skyline: () => canvasTex(512, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#1d2459"); g.addColorStop(1, "#dc8f7c"); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = "#fff1cc"; x.beginPath(); x.arc(392, 104, 40, 0, 7); x.fill(); for (let i = 0; i < 40; i++) { x.globalAlpha = 0.4 + (i % 5) * 0.12; x.fillRect((i * 97) % 512, (i * 53) % 210, 3, 3); } x.globalAlpha = 1; // moon, stars, and the castle on its hill
    x.fillStyle = "#6a5f8c"; x.beginPath(); x.moveTo(0, 400); [[90, 300], [170, 380], [270, 280], [360, 370], [440, 310], [512, 390]].forEach((p) => x.lineTo(...p)); x.lineTo(512, 512); x.lineTo(0, 512); x.fill();
    x.fillStyle = "#352f55"; for (const [a, b, c] of [[120, 26, 110], [152, 60, 74], [206, 34, 158], [244, 70, 92], [316, 28, 128]]) { x.fillRect(a, 430 - c, b, c + 20); x.beginPath(); x.moveTo(a - 5, 430 - c); x.lineTo(a + b / 2, 430 - c - b * 1.1); x.lineTo(a + b + 5, 430 - c); x.fill(); } x.fillStyle = "#ffcf70"; for (let i = 0; i < 22; i++) x.fillRect(126 + ((i * 41) % 206), 352 + ((i * 17) % 66), 5, 9); x.fillStyle = "#26384a"; x.beginPath(); x.ellipse(256, 520, 380, 100, 0, 0, 7); x.fill();
  }),
};

// ---------- furniture. f = frame at the item's spot, front facing +z ----------
const LEAF = "#4f9149", LEAF2 = "#8cc566";
const fur = {
  plant(f, s = 1, pot = "#d08a62") {
    f.cyl(0.42 * s, 0.32 * s, 0.7 * s, pot, 0, 0, 0); f.cyl(0.05 * s, 0.07 * s, 1.1 * s, "#7a5a3c", 0, 0.6 * s, 0, { seg: 6 });
    for (let i = 0; i < 11; i++) { const a = i * 2.4, r = (0.3 + (i % 3) * 0.12) * s; f.put(new THREE.SphereGeometry(0.42 * s, 7, 5).scale(0.42, 0.12, 1).translate(0, 0, 0.34 * s), LEAF, Math.sin(a) * r * 0.4, (1.05 + i * 0.1) * s, Math.cos(a) * r * 0.4, { ry: a, rx: -0.5 + (i % 4) * 0.22, top: LEAF2 }); }
  },
  desk(f, w, d, top, leg = top, h = 1.25) { f.box(w, 0.12, d, top, 0, h, 0); for (const x of [-1, 1]) f.box(0.12, h, d - 0.2, leg, x * (w / 2 - 0.16), 0, 0); f.box(w - 0.4, 0.5, 0.06, leg, 0, h - 0.55, d / 2 - 0.12); },
  chair(f, c, base = "#4a2f26") { // carved high-back chair, backrest at -z
    for (const x of [-0.42, 0.42]) { f.box(0.1, 0.72, 0.1, base, x, 0, 0.38); f.box(0.12, 2.3, 0.12, base, x, 0, -0.42); }
    f.soft(0.95, 0.2, 0.9, c, 0, 0.68, 0); f.soft(0.76, 1.1, 0.14, c, 0, 0.98, -0.42); f.tri(0.8, 0.4, 0.1, base, 0, 2.1, -0.42);
  },
  seat(f, c, leg = "#5a3f2c") { f.soft(1.3, 0.42, 1.2, c, 0, 0.42, 0); f.soft(1.3, 1.1, 0.34, c, 0, 0.6, -0.5, { rx: -0.12 }); for (const e of [-1, 1]) { f.soft(0.26, 0.55, 1.15, c, e * 0.66, 0.5, 0); for (const z of [-0.4, 0.42]) f.cyl(0.05, 0.035, 0.44, leg, e * 0.52, 0, z, { seg: 6 }); } },
  sofa(f, w, c, cushions = [], leg = "#5a3f2c") {
    f.soft(w, 0.42, 1.5, c, 0, 0.3, 0); f.soft(w, 1.05, 0.42, c, 0, 0.55, -0.6, { rx: -0.08 });
    for (const e of [-1, 1]) { f.soft(0.4, 0.78, 1.5, c, e * (w / 2 - 0.1), 0.3, 0); for (const z of [-0.55, 0.55]) f.cyl(0.06, 0.04, 0.32, leg, e * (w / 2 - 0.3), 0, z, { seg: 6 }); }
    const n = Math.max(2, Math.round((w - 0.8) / 1.35)), cw = (w - 0.8) / n; for (let i = 0; i < n; i++) f.soft(cw - 0.05, 0.24, 1.12, c, -(w - 0.8) / 2 + cw * (i + 0.5), 0.68, 0.1, { shade: 0.05 });
    cushions.forEach((k, i) => f.soft(0.62, 0.6, 0.22, k, (i % 2 ? 1 : -1) * (w / 2 - 0.75 - (i >> 1) * 0.6), 0.92, -0.18, { rx: -0.25, ry: (i % 2 ? -1 : 1) * 0.3 }));
  },
  shelf(f, w, h, c, fill, rows = 4) { // open shelving; fill = list of colours for books / binders
    for (const e of [-1, 1]) f.box(0.1, h, 0.6, c, e * (w / 2 - 0.05), 0, 0); f.box(w, h, 0.06, c, 0, 0, -0.28, { shade: 0.2 });
    for (let r = 0; r <= rows; r++) f.box(w, 0.1, 0.6, c, 0, (r * (h - 0.1)) / rows, 0);
    if (fill) for (let r = 0; r < rows; r++) { let x = -w / 2 + 0.2, i = r * 3; const y = (r * (h - 0.1)) / rows + 0.1, sp = (h - 0.1) / rows - 0.12; while (x < w / 2 - 0.35) { const t = 0.13 + ((i * 7) % 5) * 0.03; if ((i * 5 + r) % 11 < 9) f.box(t, sp * (0.68 + ((i * 3) % 4) * 0.08), 0.42, fill[i % fill.length], x + t / 2, y, 0.02); x += t + 0.02; i++; } }
  },
  monitor(f, y, w = 1.35) { const G = "#25272c", h = w * 0.62; f.box(0.6, 0.04, 0.4, G, 0, y, 0, { m: "plain" }); f.box(0.1, 0.34, 0.06, G, 0, y, -0.06, { m: "plain" }); f.box(w + 0.08, h + 0.08, 0.07, G, 0, y + 0.22, 0, { m: "plain", shade: 0 }); },
  lamp(f, c, h = 3.3) { f.cyl(0.36, 0.4, 0.08, "#4a3b30", 0, 0, 0); f.cyl(0.035, 0.035, h, "#4a3b30", 0, 0, 0, { seg: 6 }); f.cyl(0.32, 0.55, 0.62, c, 0, h - 0.1, 0, { glow: true, top: "#fff4d8" }); },
  pendant(f, y, c, r = 0.55) { f.cyl(0.02, 0.02, H - y, "#4a3b30", 0, y, 0, { seg: 5 }); const k = r / 0.55; f.cyl(0.05, 0.42 * k, 0.4, "#2a2530", 0, y + 0.62, 0, { seg: 6 }); f.cyl(0.3 * k, 0.22 * k, 0.62, "#ffd98a", 0, y, 0, { seg: 6, glow: true }); for (let i = 0; i < 6; i++) f.box(0.04, 0.66, 0.04, c, Math.sin(i * 1.047) * 0.28 * k, y, Math.cos(i * 1.047) * 0.28 * k); f.cyl(0.24 * k, 0.12, 0.12, "#2a2530", 0, y - 0.1, 0, { seg: 6 }); },
  rug(f, w, d, c, edge) { f.box(w, 0.03, d, edge, 0, 0.01, 0, { shade: 0 }); f.box(w - 0.4, 0.03, d - 0.4, c, 0, 0.02, 0, { shade: 0 }); },
  round(f, r, h, top, leg = top) { f.cyl(r, r, 0.1, top, 0, h, 0, { seg: 24 }); f.cyl(0.09, 0.12, h, leg, 0, 0, 0, { seg: 8 }); f.cyl(r * 0.5, r * 0.55, 0.07, leg, 0, 0, 0, { seg: 18 }); },
  mug(f, y, c) { f.cyl(0.09, 0.08, 0.18, c, 0, y, 0, { seg: 10 }); f.cyl(0.075, 0.075, 0.01, "#6b4430", 0, y + 0.18, 0, { seg: 10, shade: 0 }); },
  candle(f, y, h = 0.4) { f.cyl(0.09, 0.1, h, "#efe4c8", 0, y, 0, { seg: 7 }); f.cyl(0.01, 0.06, 0.2, "#ffc24f", 0, y + h, 0, { seg: 5, glow: true, top: "#fff3c4" }); },
  potions(f, y, n, w) { const C = ["#7dffc8", "#ff8fc7", "#ffd166", "#8fb8ff", "#c79bff", "#ff9d5c"]; for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n, c = C[(i * 5) % 6], r = 0.13 + (i % 3) * 0.035; if (i % 3) { f.ball(r, c, x, y + r, 0, { glow: true, seg: 8 }); f.cyl(0.05, 0.06, 0.2, "#dfe9e6", x, y + r * 1.8, 0, { seg: 6 }); } else { f.cyl(0.08, r, 0.36, c, x, y, 0, { seg: 7, glow: true }); f.cyl(0.05, 0.05, 0.12, "#dfe9e6", x, y + 0.36, 0, { seg: 6 }); } f.cyl(0.06, 0.05, 0.08, "#8a5f3c", x, y + (i % 3 ? r * 1.8 + 0.2 : 0.46), 0, { seg: 6 }); } },
  cauldron(f, c = "#7dffc8", s = 1) { f.ball(0.72 * s, "#2a2530", 0, 0.78 * s, 0, { sq: 0.85, seg: 14 }); f.cyl(0.66 * s, 0.6 * s, 0.2 * s, "#3a3444", 0, 1.22 * s, 0); f.cyl(0.56 * s, 0.56 * s, 0.03, c, 0, 1.41 * s, 0, { glow: true }); for (let i = 0; i < 4; i++) f.ball((0.08 + (i % 2) * 0.05) * s, c, Math.sin(i * 1.9) * 0.3 * s, (1.45 + i * 0.16) * s, Math.cos(i * 1.9) * 0.3 * s, { glow: true, seg: 7 }); for (let i = 0; i < 3; i++) f.box(0.12 * s, 0.4 * s, 0.12 * s, "#2a2530", Math.sin(i * 2.1) * 0.5 * s, 0, Math.cos(i * 2.1) * 0.5 * s); for (let i = 0; i < 5; i++) f.cyl(0.01, 0.12 * s, 0.4 * s, "#ff9d3c", Math.sin(i * 1.26) * 0.25 * s, 0.02, Math.cos(i * 1.26) * 0.25 * s, { glow: true, seg: 5 }); },
  hearth(f) { const S = "#8b8592", D = "#5f596a"; f.box(4.2, 3.2, 0.9, S, 0, 0, 0.4, { shade: 0.3 }); f.box(2.6, 2, 0.1, "#1a1420", 0, 0.1, 0.86, { shade: 0 }); f.tri(2.6, 0.8, 0.1, "#1a1420", 0, 2.1, 0.86, { shade: 0 }); f.box(4.7, 0.3, 1.2, D, 0, 3.2, 0.5); f.box(3, H - 3.5, 0.6, S, 0, 3.5, 0.25, { shade: 0.1 }); for (let i = 0; i < 3; i++) f.put(new THREE.CylinderGeometry(0.13, 0.13, 1.5, 7).rotateZ(Math.PI / 2), "#5a3a28", 0, 0.24 + i * 0.16, 1 + (i % 2) * 0.12, { ry: i * 0.3 - 0.3 }); for (let i = 0; i < 7; i++) f.cyl(0.01, 0.2 + (i % 3) * 0.06, 0.8 + ((i * 3) % 4) * 0.25, "#ff8a2f", -0.66 + i * 0.22, 0.4, 1, { seg: 6, glow: true, top: "#ffe08a" }); },
  papers(f, y) { f.box(0.5, 0.05, 0.66, "#fffdf6", 0, y, 0, { ry: 0.15, shade: 0 }); f.box(0.5, 0.03, 0.66, "#f3efe4", 0.05, y + 0.05, 0, { ry: -0.12, shade: 0 }); },
};

// ---------- the rooms ----------
// Each gets r: {g group, f floor frame, wall.{back,left,right} frames, pic(), solid(), screen(), staff()}
const THEMES = {
  thecraftings: {
    wall: "#a88f6c", accentWall: "#4b5a3c", ceil: "#5a4638", trim: "#4a2f26", bg: "#1d1826", stone: true,
    planks: "#8a6a4c", light: "#ffe2b0",
    build(r) {
      const { f, wall } = r, L = wall.left, R = wall.right;
      r.screen(0.6, 3.7, 6.8, "#6b4430");
      r.window(R, 1.5, 6.4, 4.4, "#8a5a3c");
      // framed furniture sketches, like the studio's own gallery wall
      for (let i = 0; i < 8; i++) r.frame(L, -4.6 + (i % 4) * 1.95, 4.95 - (i >> 2) * 1.55, 1.6, 1.25, art.sketch(i), "#2e2722");
      // finished living-room set
      const lx = -6.4, lz = 1.2; fur.rug(f.sub(lx, 0, lz), 6.6, 5.6, "#efe0c2", "#c8683f");
      fur.sofa(f.sub(-9.4, 0, lz, Math.PI / 2), 4.6, "#b8683c", ["#f3e6cf", "#7e9160", "#f3e6cf"]); r.solid(-9.5, lz, 1.1, 2.4);
      fur.seat(f.sub(-6.2, 0, 4.4, Math.PI + 0.35), "#7e9160"); r.solid(-6.2, 4.4, 0.8, 0.8);
      const tb = f.sub(-6.7, 0, lz); tb.cyl(1.25, 1.25, 0.14, "#c98f58", 0, 0.72, 0, { seg: 28 }); for (let i = 0; i < 3; i++) tb.cyl(0.08, 0.06, 0.72, "#8a5a3c", Math.sin(i * 2.09) * 0.8, 0, Math.cos(i * 2.09) * 0.8, { seg: 6 });
      fur.papers(tb.sub(0.3, 0, 0.2, 0.4), 0.86); tb.cyl(0.14, 0.2, 0.5, "#33343a", -0.4, 0.86, -0.2); for (let i = 0; i < 5; i++) tb.cyl(0.012, 0.02, 0.9, "#cdb88c", -0.4 + Math.sin(i * 1.3) * 0.12, 1.2, -0.2 + Math.cos(i * 1.3) * 0.12, { rz: Math.sin(i * 1.3) * -0.3, rx: Math.cos(i * 1.3) * 0.3, seg: 4 }); r.solid(-6.7, lz, 1.1, 1.1);
      fur.lamp(f.sub(-10.3, 0, 4.4), "#ffd99a"); fur.plant(f.sub(-10.2, 0, -2.2), 1.7, "#d9c09a"); r.solid(-10.2, -2.2, 0.6, 0.6);
      // drafting table with a floor plan and pencils
      const t = f.sub(5.6, 0, 0.2, -0.5); for (const e of [-1.3, 1.3]) { t.box(0.12, 1.5, 0.12, "#8a5a3c", e, 0, -0.5); t.box(0.12, 1.2, 0.12, "#8a5a3c", e, 0, 0.55); t.box(0.12, 0.1, 1.4, "#8a5a3c", e, 0.3, 0); }
      t.box(3.4, 0.12, 2.1, "#d9a873", 0, 1.42, 0, { rx: 0.24 }); r.flat(t, art.plan("#3b5b7a", "#fdfaf0"), 2.3, 1.7, 0, 1.6, 0, 0.24); r.solid(5.6, 0.2, 1.75, 1.45);
      t.cyl(0.03, 0.03, 1.3, "#33343a", 1.5, 1.5, -0.8, { seg: 6 }); t.cyl(0.1, 0.32, 0.34, "#33343a", 1.2, 2.7, -0.5, { rx: 0.4 }); t.ball(0.1, "#ffe9b4", 1.2, 2.7, -0.44, { glow: true });
      f.cyl(0.36, 0.36, 0.1, "#7e9160", 4.6, 1.02, 2.4); f.cyl(0.05, 0.08, 1, "#8a5a3c", 4.6, 0, 2.4, { seg: 8 }); r.solid(4.6, 2.4, 0.4, 0.4);
      // fabric rolls + swatch wall
      const S = R.sub(-4.8, 0, 0); S.box(3.8, 0.12, 0.7, "#8a5a3c", 0, 0, 0.45); S.box(3.8, 0.12, 0.7, "#8a5a3c", 0, 1.5, 0.45); for (const e of [-1.85, 1.85]) S.box(0.12, 2.3, 0.7, "#8a5a3c", e, 0, 0.45);
      ["#c8683f", "#efe0c2", "#7e9160", "#33506b", "#e2b659", "#a9566a", "#d6c3a0"].forEach((c, i) => S.cyl(0.21, 0.21, 2.5, c, -1.5 + i * 0.5, 0.12, 0.45, { seg: 12 })); r.solid(10.7, -4.8, 0.7, 2);
      const sw = ["#c8683f", "#e9c9a1", "#7e9160", "#5e6b45", "#e2b659", "#a9566a", "#33506b", "#d6c3a0", "#8fb0a9", "#f0dfc6", "#8a5a3c", "#c9a27e"];
      sw.forEach((c, i) => wall.back.box(0.8, 0.8, 0.07, c, -9.6 + (i % 4) * 0.98, 5 - ((i / 4) | 0) * 0.98, 0.02, { shade: 0.03 })); wall.back.box(4.3, 3.35, 0.05, "#fbf4e4", -8.13, 2.85, 0);
      // console with vases below the swatches
      const c = f.sub(-8.1, 0, -D / 2 + 0.75); c.box(4.4, 1.1, 1, "#a87043", 0, 0.25, 0); for (const e of [-1.1, 1.1]) c.box(2.1, 0.9, 0.05, "#bd8353", e, 0.35, 0.51); for (const e of [-2, 2]) c.box(0.12, 0.25, 0.8, "#5a3f2c", e, 0, 0);
      c.cyl(0.16, 0.3, 0.8, "#f3e6cf", -1.4, 1.35, 0); c.ball(0.3, "#c8683f", -0.6, 1.6, 0); c.cyl(0.1, 0.22, 1.1, "#5e6b45", 0.2, 1.35, 0); r.solid(-8.1, -8.2, 2.3, 0.8);
      for (const x of [-6.7, 5.4]) fur.pendant(f.sub(x, 0, 0.6), 5, "#5e6b45", 0.8); fur.plant(f.sub(6.4, 0, -7.8), 1.9, "#d9c09a"); r.solid(6.4, -7.8, 0.7, 0.7);
      // a chair being drawn into existence, and its half-finished siblings, float over the drafting table
      const fl = r.float(5.6, 3.3, 0.2); fur.chair(fl, "#7e9160"); fl.ring(0.9, 0.03, "#ffd98a", 0, -0.1, 0, { rx: Math.PI / 2, glow: true }); const fb = r.float(3.2, 4.3, -1.6); fb.cyl(0.06, 0.02, 1.2, "#ffd98a", 0, 0, 0, { rz: 0.7, seg: 5, glow: true });
      r.staff("Mage", 2.9, -4.9, -0.35, "#c9e0a8");
    },
  },
  maison3: {
    wall: "#6b4f78", accentWall: "#54406a", ceil: "#3a2d4a", trim: "#d9a94a", bg: "#1d1826", panels: "#775a86",
    planks: "#6a5144", light: "#ffe6cc",
    build(r) {
      const { f, wall } = r, L = wall.left, R = wall.right, BK = "#2b2425", G = "#cfa566";
      r.screen(0, 3.45, 6.4, G); r.word(wall.back, art.word("Maison No. 3", "#f0cf8b", SERIF), 5.4, 1.05, 0, 6.28);
      // photo set: paper backdrop, product on plinths, softboxes, camera on tripod
      const p = f.sub(-7.6, 0, -2.6, 0.5); p.box(4.6, 5, 0.08, "#f3b9a8", 0, 0, -1.7, { top: "#f7cdbd", shade: 0 }); p.box(4.6, 0.04, 3.2, "#f3b9a8", 0, 0.01, -0.2, { shade: 0 });
      p.box(5, 0.16, 0.16, BK, 0, 5, -1.7); for (const e of [-2.45, 2.45]) p.cyl(0.05, 0.05, 5.1, BK, e, 0, -1.7, { seg: 6 });
      p.cyl(0.62, 0.62, 1, "#fffaf2", -0.6, 0, -0.5, { seg: 24 }); p.cyl(0.48, 0.48, 1.5, "#f7d9c4", 0.5, 0, -0.8, { seg: 24 });
      p.cyl(0.24, 0.24, 0.7, "#e9a18f", 0.5, 1.5, -0.8); p.cyl(0.11, 0.11, 0.26, G, 0.5, 2.2, -0.8); p.soft(0.5, 0.66, 0.26, "#fff", -0.6, 1, -0.5, { r: 0.06 }); p.cyl(0.1, 0.1, 0.2, BK, -0.6, 1.66, -0.5); r.solid(-7.9, -3.3, 2.3, 1.5);
      for (const [x, z, a] of [[-2.5, 1.1, 0.7], [2.4, 1.3, -0.7]]) { const s = p.sub(x, 0, z, Math.PI + a); s.cyl(0.04, 0.05, 3.3, BK, 0, 0, 0, { seg: 6 }); for (let i = 0; i < 3; i++) s.box(0.05, 0.05, 0.8, BK, Math.sin(i * 2.1) * 0.35, 0.03, Math.cos(i * 2.1) * 0.35, { ry: i * 2.1 }); s.box(1.5, 1.5, 0.3, BK, 0, 2.8, 0, { rx: 0.15 }); s.box(1.38, 1.38, 0.04, "#fff7e6", 0, 2.84, 0.2, { rx: 0.15, glow: true }); }
      const cam = p.sub(0.1, 0, 2.6, Math.PI); for (let i = 0; i < 3; i++) cam.cyl(0.03, 0.04, 1.7, BK, Math.sin(i * 2.09) * 0.32, 0, Math.cos(i * 2.09) * 0.32, { rx: -Math.cos(i * 2.09) * 0.36, rz: Math.sin(i * 2.09) * 0.36, seg: 6 }); cam.soft(0.66, 0.44, 0.34, BK, 0, 1.66, 0, { r: 0.05 }); cam.cyl(0.17, 0.17, 0.4, "#46525c", 0, 1.88, 0.15, { rx: Math.PI / 2 }); r.solid(-6.3, -0.2, 0.5, 0.5);
      // campaign posters
      [["#f3b9a8", BK, "Nº3", "THE LAUNCH"], [BK, "#f3e9dd", "&", "BRAND STORY"], ["#c9b8d8", BK, "Aa", "IDENTITY"]].forEach(([bg, fg, b, s], i) => r.frame(L, -6.2 + i * 2.3, 3.9, 1.8, 2.4, art.poster(bg, fg, b, s), G));
      // campaign planning table with laptops
      const t = f.sub(5.6, 0, 1.2, Math.PI / 2); t.box(5, 0.16, 2.1, BK, 0, 1.22, 0); for (const e of [-1, 1]) t.cyl(0.35, 0.6, 1.22, G, e * 1.5, 0, 0, { seg: 18 });
      for (const [x, z, a] of [[-1.3, 0.45, 0], [1.3, 0.45, 0], [0, -0.45, Math.PI]]) { const l = t.sub(x, 1.38, z, a + Math.PI); l.box(0.95, 0.05, 0.62, "#d9d4cf", 0, 0, -0.1); l.box(0.95, 0.62, 0.05, "#d9d4cf", 0, 0.02, 0.24, { rx: 0.2 }); r.flatV(l, x ? art.chart("#fffaf2", "#e9a18f", BK) : art.poster("#c9b8d8", BK, "Aa", "CAMPAIGN"), 0.85, 0.53, 0, 0.33, 0.255, Math.PI, 0.2); }
      fur.papers(t.sub(1.9, 0, -0.5), 1.38); fur.mug(t.sub(-0.5, 0, -0.6), 1.38, "#f3b9a8"); r.solid(5.6, 1.2, 1.2, 2.6);
      for (const [x, z, a] of [[3.9, -0.1, 1.57], [3.9, 2.5, 1.57], [7.4, 1.2, -1.57]]) { fur.chair(f.sub(x, 0, z, a), "#d8a79a", G); r.solid(x, z, 0.5, 0.5); }
      // content calendar tiles + salon corner
      for (let i = 0; i < 12; i++) R.box(0.98, 0.98, 0.07, ["#f3b9a8", "#2b2425", "#c9b8d8", "#cfa566", "#f7efe4", "#9fb7a5"][(i * 5) % 6], -3.4 + (i % 4) * 1.1, 4.7 - ((i / 4) | 0) * 1.1, 0.02, { shade: 0.04 });
      fur.rug(f.sub(6.8, 0, -5.4), 6, 4, "#d9c4cf", "#a98ba0"); fur.sofa(f.sub(9, 0, -5.4, -Math.PI / 2), 3.6, "#9c7f96", ["#f3b9a8", G]); r.solid(9.1, -5.4, 1, 1.9); fur.round(f.sub(6.7, 0, -5.4), 0.7, 0.8, G); r.solid(6.7, -5.4, 0.6, 0.6); f.cyl(0.1, 0.16, 0.42, "#fff", 6.7, 0.9, -5.4); for (let i = 0; i < 6; i++) f.ball(0.14, "#e9a18f", 6.7 + Math.sin(i) * 0.17, 1.46 + (i % 2) * 0.12, -5.4 + Math.cos(i) * 0.17, { seg: 7 });
      // brass chandelier
      const ch = f.sub(0, 0, 3.4); ch.cyl(0.03, 0.03, 1.4, G, 0, 6, 0, { seg: 6 }); ch.ring(1.3, 0.05, G, 0, 5.9, 0, { rx: Math.PI / 2 }); for (let i = 0; i < 8; i++) { const a = i * 0.785; ch.ball(0.17, "#fff1cf", Math.sin(a) * 1.3, 6.08, Math.cos(a) * 1.3, { glow: true }); ch.box(0.03, 0.03, 1.3, G, Math.sin(a) * 0.65, 5.9, Math.cos(a) * 0.65, { ry: a }); }
      fur.plant(f.sub(-10.2, 0, 6.6), 1.7, "#fffaf2"); r.solid(-10.2, 6.6, 0.6, 0.6); fur.plant(f.sub(10, 0, 6.6), 1.5, "#fffaf2"); r.solid(10, 6.6, 0.6, 0.6);
      // perfume-potion bar for the campaign, and a hat that models itself
      const pb = f.sub(-3.8, 0, -8.2); pb.box(3, 1.2, 0.8, BK); pb.box(3.2, 0.1, 1, G, 0, 1.2, 0); fur.potions(pb, 1.3, 7, 2.7); r.solid(-3.8, -8.2, 1.6, 0.6); const ht = r.float(-7.4, 2.6, -3.1); ht.cyl(0.62, 0.62, 0.06, BK, 0, 0, 0); ht.cyl(0.03, 0.36, 1.1, BK, 0, 0.03, 0, { rz: -0.1 }); ht.cyl(0.37, 0.38, 0.12, G, 0, 0.05, 0);
      r.staff("Mage", 2.7, -5, -0.3, "#e0b8d8");
    },
  },
  razlot: {
    wall: "#8f8a92", accentWall: "#1f4a55", ceil: "#4b4a58", trim: "#3f3338", bg: "#1d1826", stone: true,
    planks: "#7f5f45", light: "#fff0d0",
    build(r) {
      const { f, wall } = r, L = wall.left, R = wall.right, TL = "#1f4a55", GD = "#e0b04c", WD = "#a87043";
      r.screen(0, 3.45, 6.4, GD); r.word(wall.back, art.word("Razlot Accounting", "#f5ecdb", "800 " + SANS), 5.4, 1.05, 0, 6.28);
      // two accountants' desks: spreadsheets, charts, calculators, ledgers
      for (const [x, z, a, k] of [[-6.4, -2.4, Math.PI - 0.12, 0], [6.4, -2.4, Math.PI + 0.12, 1]]) {
        const t = f.sub(x, 0, z, a); fur.desk(t, 4.2, 1.9, WD, TL); r.solid(x, z, 2.2, 1.1);
        for (const e of [-0.75, 0.75]) { const m = t.sub(e, 0, 0.1, Math.PI - e * 0.25); fur.monitor(m, 1.37); r.flatV(m, (e > 0) === !k ? art.sheet(TL) : art.chart("#f7fbfa", "#3f8f9b", GD), 1.24, 0.74, 0, 2.05, 0.055, 0, 0); }
        const back = t.sub(0, 0, 0); back.box(0.42, 0.08, 0.6, "#33424a", 1.65, 1.37, -0.3, { rx: 0 }); back.box(0.34, 0.02, 0.12, "#bfe3c8", 1.65, 1.45, -0.1, { shade: 0 }); for (let i = 0; i < 9; i++) back.box(0.08, 0.03, 0.07, i === 8 ? "#e4695a" : "#f5ecdb", 1.54 + (i % 3) * 0.11, 1.45, -0.26 - ((i / 3) | 0) * 0.1, { shade: 0 });
        back.box(1, 0.05, 0.3, "#d9dedd", 0, 1.37, -0.55, { shade: 0 }); fur.papers(t.sub(-1.6, 0, -0.2), 1.37); fur.mug(t.sub(1.1, 0, 0.6), 1.37, GD);
        for (let i = 0; i < 3; i++) t.box(0.9, 0.14, 0.62, [TL, "#c9573f", "#5f8f8b"][i], -1.55, 1.37 + i * 0.14, 0.55, { ry: i * 0.12 });
        fur.chair(t.sub(0, 0, -1.7), "#3f8f9b"); r.solid(x, z + 1.7, 0.6, 0.6);
      }
      // binder wall and filing cabinets
      fur.shelf(L.sub(-2.2, 0, 0.35), 5.4, 4.6, WD, [TL, "#3f8f9b", "#e0b04c", "#c9573f", "#f5ecdb", "#5f8f8b"], 5); r.solid(-10.9, 2.2, 0.8, 2.8);
      for (let i = 0; i < 4; i++) { const c = R.sub(-1.2 - i * 1.25, 0, 0.55); c.box(1.16, 2.7, 1, i % 2 ? "#5c7c84" : "#6d8d94"); for (let q = 0; q < 4; q++) { c.box(1.02, 0.58, 0.04, i % 2 ? "#6d8d94" : "#7d9ca3", 0, 0.1 + q * 0.65, 0.51, { shade: 0.05 }); c.box(0.36, 0.06, 0.07, GD, 0, 0.42 + q * 0.65, 0.55); } } r.solid(10.6, -3.1, 0.9, 2.6);
      fur.plant(f.sub(10.5, 2.7, -3), 0.8, GD); r.frame(R, -3, 4.75, 3, 1.85, art.chart("#fbf8ef", "#3f8f9b", "#c9573f"), GD);
      // safe with coin stacks
      const s = f.sub(-9.6, 0, -6.9, 0.5); s.soft(2, 2.2, 1.6, "#33424a", 0, 0.1, 0, { r: 0.1 }); s.box(1.6, 1.75, 0.08, "#4a5e68", 0, 0.33, 0.8); s.cyl(0.36, 0.36, 0.14, GD, 0.1, 1.2, 0.88, { rx: Math.PI / 2 }); for (let i = 0; i < 2; i++) s.put(new THREE.BoxGeometry(0.08, 0.95, 0.07), "#f3d27a", 0.1, 1.2, 1, { rz: 0.4 + (i * Math.PI) / 2 }); r.solid(-9.6, -6.9, 1.3, 1.2);
      for (let i = 0; i < 5; i++) for (let q = 0; q <= i; q++) s.cyl(0.2, 0.2, 0.09, q % 2 ? GD : "#f3d27a", -0.8 + i * 0.4, 2.3 + q * 0.095, 0.1, { seg: 14 });
      // meeting table
      fur.rug(f.sub(6.3, 0, 4.6), 5.4, 4.6, "#cfdcd8", "#3f8f9b"); fur.round(f.sub(6.3, 0, 4.6), 1.35, 1.2, WD, TL); r.solid(6.3, 4.6, 1.2, 1.2); fur.papers(f.sub(6, 0, 4.4), 1.31); fur.mug(f.sub(6.9, 0, 4.9), 1.31, "#c9573f");
      for (const a of [0.4, 2.5, 4.6]) { const x = 6.3 + Math.sin(a) * 2.2, z = 4.6 + Math.cos(a) * 2.2; fur.chair(f.sub(x, 0, z, a + Math.PI), "#e0b04c"); r.solid(x, z, 0.5, 0.5); }
      // clocks: three offices, three times
      [-2.6, 0, 2.6].forEach((x, i) => { const c = L.sub(x - 0.2 + 2.8, 5.8, 0); if (i > 1) return; c.cyl(0.62, 0.62, 0.1, GD, 0, 0, 0.05, { rx: Math.PI / 2, seg: 26 }); c.cyl(0.54, 0.54, 0.04, "#fffdf6", 0, 0, 0.14, { rx: Math.PI / 2, seg: 26, shade: 0 }); c.put(new THREE.BoxGeometry(0.05, 0.4, 0.03).translate(0, 0.18, 0), TL, 0, 0, 0.2, { rz: -0.6 - i * 1.7 }); c.put(new THREE.BoxGeometry(0.035, 0.5, 0.03).translate(0, 0.22, 0), "#c9573f", 0, 0, 0.22, { rz: 1.1 }); });
      for (const x of [-6.6, 6.6]) fur.pendant(f.sub(x, 0, -1.4), 5.2, "#e0b04c", 0.7); fur.plant(f.sub(-4.6, 0, -8), 1.6, TL); r.solid(-4.6, -8, 0.6, 0.6);
      // ledgers that balance themselves, scales, and a very full vault
      for (const [x, y, z, k] of [[-3, 3.6, -5.5, "#7a2e3c"], [3.6, 4.2, -6, "#2f4f8a"], [-6.4, 4.2, -2.4, "#4f7a5a"]]) { const b = r.float(x, y, z); for (const e of [-1, 1]) { b.box(0.8, 0.08, 1.1, k, e * 0.38, 0, 0, { rz: e * 0.35 }); b.box(0.7, 0.1, 1, "#efe4c8", e * 0.38, 0.09, 0, { rz: e * 0.32, shade: 0 }); } }
      const sc = f.sub(6.3, 1.31, 4.1); sc.cyl(0.05, 0.22, 0.9, GD, 0, 0, 0); sc.box(1, 0.05, 0.05, GD, 0, 0.88, 0, { rz: 0.12 }); for (const e of [-0.46, 0.46]) { sc.cyl(0.2, 0.08, 0.08, GD, e, 0.42 + e * 0.12, 0); sc.box(0.02, 0.42, 0.02, GD, e, 0.46 + e * 0.12, 0); }
      for (let i = 0; i < 46; i++) f.cyl(0.17, 0.17, 0.05, i % 3 ? GD : "#f3d27a", -8.2 + Math.sin(i * 2.4) * Math.sqrt(i) * 0.17, 0.02 + Math.max(0, 0.5 - i * 0.011), -7.3 + Math.cos(i * 2.4) * Math.sqrt(i) * 0.15, { seg: 9, rx: (i % 5) * 0.1 }); r.solid(-8, -7.4, 0.8, 0.8);
      r.staff("Knight", 2.6, -4.8, -0.3, "#cfe8ec");
    },
  },
  medivoyage: {
    wall: "#a9b8b2", accentWall: "#5f9a92", ceil: "#6f7f80", trim: "#2a6a66", bg: "#1d1826", stone: true,
    floor: () => floors.tiles("#a3b0ab", "#7f918c", 3), light: "#eafcff",
    build(r) {
      const { f, wall } = r, L = wall.left, R = wall.right, TL = "#1fa8a0", ST = "#b9c7ca", WH = "#ffffff";
      const cross = (g, x, y, z, s, c = WH) => { g.box(s * 0.32, s, 0.06, c, x, y - s / 2, z, { shade: 0 }); g.box(s, s * 0.32, 0.06, c, x, y - s * 0.16, z, { shade: 0 }); };
      r.screen(0, 3.45, 6.4, TL); wall.back.cyl(0.62, 0.62, 0.1, "#e4574d", -2.75, 6.25, 0.05, { rx: Math.PI / 2, seg: 26 }); r.word(wall.back, art.word("MediVoyage", "#e6fff4", "800 " + SANS), 5, 0.98, 0.7, 6.25); cross(wall.back, -2.75, 6.68, 0.14, 0.85);
      // coloured guide lines on the floor
      f.box(0.24, 0.02, 11, TL, 0.4, 0.01, 2.6, { shade: 0 }); f.box(0.24, 0.02, 9, "#f0a35c", -0.1, 0.01, 3.6, { shade: 0 }); f.box(7, 0.02, 0.24, "#f0a35c", -3.6, 0.01, -0.8, { shade: 0 }); f.box(7, 0.02, 0.24, TL, 3.9, 0.01, -2.8, { shade: 0 });
      // ward: bed, drip, heart monitor, curtain
      const b = f.sub(-7.6, 0, -4.3, Math.PI / 2); b.box(1.9, 0.14, 4.3, ST, 0, 0.72, 0); for (const x of [-0.8, 0.8]) for (const z of [-1.9, 1.9]) { b.cyl(0.05, 0.05, 0.6, ST, x, 0.14, z, { seg: 6 }); b.ball(0.13, "#46525c", x, 0.13, z, { seg: 8 }); }
      b.soft(1.85, 0.34, 4.2, WH, 0, 0.86, 0); b.soft(1.95, 0.2, 2.7, "#8fd3ce", 0, 1.08, 0.75, { r: 0.09 }); b.soft(1.3, 0.3, 0.8, "#f7fbfb", 0, 1.2, -1.6); b.box(1.9, 1.3, 0.12, "#dfeceb", 0, 0.75, -2.2); b.box(1.9, 0.8, 0.12, "#dfeceb", 0, 0.75, 2.2); r.solid(-7.6, -4.3, 2.4, 1.2);
      const iv = f.sub(-9.7, 0, -2.5); iv.cyl(0.035, 0.035, 3.3, ST, 0, 0, 0, { seg: 6 }); iv.cyl(0.4, 0.4, 0.06, "#46525c", 0, 0, 0); iv.box(0.7, 0.04, 0.04, ST, 0, 3.25, 0); iv.soft(0.36, 0.6, 0.12, "#cdeffa", 0.3, 2.6, 0); r.solid(-9.7, -2.5, 0.4, 0.4);
      const mo = f.sub(-9.9, 0, -6.6, 0.7); mo.cyl(0.05, 0.05, 1.9, ST, 0, 0, 0); mo.cyl(0.42, 0.42, 0.07, "#46525c", 0, 0, 0); mo.soft(1.5, 1.05, 0.24, "#f7fbfb", 0, 1.9, 0, { r: 0.08 }); r.flatV(mo, art.ecg(), 1.34, 0.84, 0, 2.42, 0.13, 0, 0); r.solid(-9.9, -6.6, 0.7, 0.6);
      for (let i = 0; i < 16; i++) f.cyl(0.13, 0.13, 3.9, i % 2 ? "#a9ddd8" : "#c0e8e4", -4.95 + (i % 2) * 0.1, 0.4, -7.9 + i * 0.2, { seg: 8, shade: 0.05 }); f.box(0.07, 0.07, 7, ST, -4.9, 4.35, -5.4); r.solid(-4.9, -6.4, 0.3, 1.7);
      // reception
      const d = f.sub(6.6, 0, -4.4, -0.35); d.soft(4.8, 1.55, 1.2, WH, 0, 0, 0, { r: 0.18 }); d.box(5, 0.12, 1.5, "#cfa27a", 0, 1.55, 0); d.box(4.82, 0.3, 0.05, TL, 0, 0.3, 0.6, { shade: 0 }); d.cyl(0.46, 0.46, 0.06, TL, 0, 1, 0.62, { rx: Math.PI / 2, seg: 22 }); cross(d, 0, 1, 0.68, 0.55); r.solid(6.6, -4.4, 2.5, 1.5);
      const dm = d.sub(-1.2, 0, 0, Math.PI); fur.monitor(dm, 1.67, 1.2); r.flatV(dm, art.sheet(TL), 1.08, 0.64, 0, 2.27, 0.055, 0, 0); d.cyl(0.11, 0.13, 0.34, "#cdeffa", 1.7, 1.67, 0.2); d.cyl(0.03, 0.03, 0.14, TL, 1.7, 2, 0.2, { seg: 6 }); fur.papers(d.sub(0.7, 0, 0.1), 1.67);
      // patients come from everywhere
      r.frame(R, 1.6, 4.2, 6.2, 3.1, art.worldmap(), TL);
      const xr = L.sub(2.6, 0, 0); xr.box(3.7, 2.5, 0.16, ST, 0, 2.9, 0.04); for (const e of [-0.86, 0.86]) r.wallPic(L, art.xray(), 1.6, 2.15, 2.6 + e, 4.15, 0.16, false);
      // waiting area, trolley, cabinet
      for (let i = 0; i < 4; i++) { const c = f.sub(9.7, 0, 0.4 + i * 1.45, -Math.PI / 2); c.soft(1.2, 0.16, 1.1, TL, 0, 0.72, 0); c.soft(1.2, 1, 0.14, TL, 0, 0.95, -0.52, { rx: -0.12 }); c.box(1.45, 0.1, 0.12, ST, 0, 0.6, 0); if (i % 2 === 0) for (const e of [-0.4, 0.4]) c.box(0.08, 0.6, 0.7, ST, e, 0, 0); } r.solid(9.8, 2.6, 0.8, 3);
      fur.round(f.sub(7.4, 0, 2.6), 0.75, 0.8, WH, ST); fur.papers(f.sub(7.4, 0, 2.6), 0.9); r.solid(7.4, 2.6, 0.6, 0.6);
      const w = f.sub(-6.4, 0, 3.4, 0.6); w.soft(1.15, 0.14, 1.05, "#33424a", 0, 0.95, 0); w.soft(1.15, 1.1, 0.12, "#33424a", 0, 1.1, -0.52); for (const e of [-0.66, 0.66]) { w.ring(0.62, 0.06, "#46525c", e, 0.66, -0.2, { ry: Math.PI / 2 }); w.ring(0.2, 0.05, "#46525c", e * 0.85, 0.22, 0.7, { ry: Math.PI / 2 }); w.box(0.1, 0.08, 0.95, ST, e, 1.45, 0); w.box(0.07, 0.07, 0.4, "#46525c", e * 0.85, 2.1, -0.72); } w.box(0.9, 0.05, 0.36, ST, 0, 0.24, 0.95); r.solid(-6.4, 3.4, 0.95, 1);
      const mc = f.sub(-10.4, 0, 6, Math.PI / 2); mc.box(2.6, 3.6, 1, WH, 0, 0, 0, { top: "#e6f3f2" }); for (const e of [-0.64, 0.64]) { mc.box(1.2, 2, 0.05, "#cdebee", e, 1.45, 0.5, { shade: 0 }); mc.box(1.2, 1.2, 0.05, "#dfeceb", e, 0.12, 0.5); } for (let i = 0; i < 12; i++) mc.cyl(0.13, 0.13, 0.32, ["#e4574d", TL, "#f0a35c", WH][i % 4], -1.05 + (i % 6) * 0.42, 1.65 + ((i / 6) | 0) * 0.85, 0.56, { seg: 8 }); r.solid(-10.5, 6, 0.8, 1.5);
      for (const x of [-6, 0, 6]) for (const z of [-4, 3]) f.box(2.8, 0.08, 0.9, "#f6ffff", x, H - 0.12, z, { glow: true });
      fur.plant(f.sub(5.2, 0, -8), 1.6, WH); r.solid(5.2, -8, 0.6, 0.6);
      // the healing part: a simmering draught and shelves of remedies
      for (const y of [2.6, 3.7]) { R.box(4.6, 0.1, 0.6, "#4a2f26", -5.6, y, 0.3); fur.potions(R.sub(-5.6, 0, 0.32), y + 0.1, 10, 4.2); }
      r.staff("Mage", 2.7, -4.9, -0.3, "#b4f5e4");
    },
  },
  treasure: {
    wall: "#6e2a35", accentWall: "#58202a", ceil: "#4a2f34", trim: "#d9b063", bg: "#1d1826", panels: "#7b323e",
    floor: () => floors.marble("#cdbfae", "#8a5a5c", "#6e4f48"), light: "#ffd9a0",
    build(r) {
      const { f, wall } = r, L = wall.left, R = wall.right, G = "#dcb365", M = "#7d2f3a", IV = "#f6eadb";
      r.screen(0, 3.45, 6.4, G); r.word(wall.back, art.word("Treasure Residences", "#ecc987", SERIF), 6, 1.17, 0, 6.28);
      // floor-to-ceiling window over the city, with velvet curtains
      r.window(L, 0, 7.6, 5.2, G, art.skyline(), 3.4); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) L.cyl(0.24, 0.28, 6.2, i % 2 ? "#9c4350" : "#8b3644", e * (4.2 + i * 0.3), 0.1, 0.4, { seg: 8 }); L.box(12, 0.14, 0.14, G, 0, 6.35, 0.4);
      // the development, as an architect's scale model
      const t = f.sub(-4.8, 0, 1.4); t.box(4.6, 1.1, 3.6, "#4a2a26", 0, 0, 0); t.box(4.8, 0.12, 3.8, G, 0, 1.1, 0); t.box(4.5, 0.08, 3.5, "#9cc47d", 0, 1.22, 0, { shade: 0 }); t.box(4.5, 0.02, 0.5, "#a7a1a6", 0, 1.3, 1.2, { shade: 0 }); r.solid(-4.8, 1.4, 2.45, 1.95);
      for (const [x, z, h, w] of [[-1.1, -0.5, 2.1, 0.95], [0.4, -0.8, 1.55, 0.85], [1.5, -0.3, 1.1, 0.85]]) { t.box(w, h, w, M, x, 1.3, z); for (let y = 0.2; y < h - 0.1; y += 0.3) t.box(w + 0.1, 0.05, w + 0.1, IV, x, 1.3 + y, z, { shade: 0 }); t.box(w * 0.35, h + 0.12, w + 0.14, G, x, 1.3, z); }
      t.box(1.1, 0.03, 0.6, "#7fd0de", 0.6, 1.31, 0.45, { shade: 0 }); for (let i = 0; i < 11; i++) t.ball(0.14, LEAF, -2 + i * 0.4, 1.46, i % 2 ? 0.78 : 1.6, { seg: 6, top: LEAF2 });
      // concierge desk with keys
      const d = f.sub(7.2, 0, -4.6, -0.4); d.soft(4.2, 1.5, 1.2, "#4a2a26", 0, 0, 0, { r: 0.1 }); d.box(4.5, 0.14, 1.5, "#fffaf2", 0, 1.5, 0); for (let i = 0; i < 9; i++) d.box(0.05, 1.2, 0.04, G, -1.8 + i * 0.45, 0.14, 0.61, { shade: 0 }); r.solid(7.2, -4.6, 2.2, 1.5);
      d.cyl(0.26, 0.3, 0.05, G, 1.4, 1.64, 0.1); d.ball(0.24, G, 1.4, 1.69, 0.1, { sq: 0.8 }); d.cyl(0.12, 0.17, 0.5, IV, -1.4, 1.64, 0); for (let i = 0; i < 7; i++) d.ball(0.17, i % 2 ? "#d9606c" : "#f3b9a8", -1.4 + Math.sin(i * 0.9) * 0.22, 2.2 + (i % 3) * 0.12, Math.cos(i * 0.9) * 0.22, { seg: 7 });
      const kb = R.sub(-5, 0, 0); kb.box(3, 2.1, 0.12, "#4a2a26", 0, 2.9, 0.03); for (let i = 0; i < 18; i++) { const x = -1.2 + (i % 6) * 0.48, y = 4.5 - ((i / 6) | 0) * 0.62; kb.ball(0.05, G, x, y, 0.14, { seg: 6 }); kb.ring(0.08, 0.02, G, x, y - 0.12, 0.15); kb.box(0.04, 0.2, 0.03, G, x, y - 0.4, 0.15, { shade: 0 }); }
      // apartment plans
      [0, 1].forEach((i) => r.frame(R, -0.2 + i * 3, 4.1, 2.5, 1.9, art.plan("#6e2a35", "#fbf3e4", i), G));
      // lounge
      fur.rug(f.sub(6.8, 0, 3.4), 6.8, 5, "#c99a8a", G); fur.sofa(f.sub(9.4, 0, 3.4, -Math.PI / 2), 4.4, "#efe0c9", [M, G, M]); r.solid(9.5, 3.4, 1, 2.3);
      for (const z of [1.6, 5.2]) { fur.seat(f.sub(5.4, 0, z, z < 3 ? 0.9 : 2.2), "#9c4350", G); r.solid(5.4, z, 0.75, 0.75); } const ct = f.sub(7, 0, 3.4); ct.cyl(1, 1, 0.12, "#fffaf2", 0, 0.7, 0, { seg: 26 }); ct.cyl(0.6, 0.75, 0.7, G, 0, 0, 0, { seg: 22 }); fur.papers(ct.sub(0.1, 0, 0.1, 0.6), 0.82); r.solid(7, 3.4, 0.9, 0.9);
      // chandelier
      const ch = f.sub(0, 0, 3.4); ch.cyl(0.04, 0.04, 1, G, 0, 6.4, 0, { seg: 6 }); for (const [rr, y, n] of [[1.5, 5.6, 14], [1, 6, 10], [0.5, 6.35, 6]]) { ch.ring(rr, 0.05, G, 0, y, 0, { rx: Math.PI / 2 }); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; ch.ball(0.11, "#fff1cf", Math.sin(a) * rr, y + 0.12, Math.cos(a) * rr, { glow: true, seg: 8 }); ch.cyl(0.05, 0.005, 0.34, "#fff8ea", Math.sin(a) * rr, y - 0.4, Math.cos(a) * rr, { seg: 5, shade: 0 }); } }
      for (const [x, z] of [[-9.8, -7.6], [5, -8], [-9.8, 7.4]]) { fur.plant(f.sub(x, 0, z), 1.8, G); r.solid(x, z, 0.7, 0.7); }
      for (const x of [-4.6, 4.6]) { wall.back.box(0.2, 0.7, 0.16, G, x, 3.6, 0.06); wall.back.cyl(0.2, 0.28, 0.5, "#ffe3ac", x, 4.1, 0.3, { glow: true, top: "#fff4d8" }); }
      { const k = r.float(-4.8, 4.2, 1.4); k.cyl(0.28, 0.28, 0.08, G, 0, 1, 0, { rx: Math.PI / 2 }); k.box(0.12, 1, 0.08, G, 0, 0, 0); for (const y of [0.05, 0.3]) k.box(0.34, 0.12, 0.08, G, 0.2, y, 0); } // the key to your next house
      r.staff("Knight", 2.7, -4.9, -0.3, "#f0c9c4");
    },
  },
  zoomedo: { // compare hospitals, meet the coordinator, plan the recovery
    wall: "#aab6d0", accentWall: "#2a4690", ceil: "#5f6a86", trim: "#22356e", bg: "#1d1826", stone: true,
    floor: () => floors.tiles("#a9b2c4", "#8390ad", 3), light: "#eaf0ff",
    build(r) {
      const { f, wall } = r, L = wall.left, R = wall.right, BL = "#2447b0", WH = "#f1f4fb", WD = "#6b4430", BONE = "#efe6d2";
      r.screen(0, 3.45, 6.4, "#4a78f0"); r.word(wall.back, art.word("Zoomedo", "#eaf0ff", SERIF), 4.6, 0.9, 0, 6.3);
      // the comparison wall, with three little hospitals to match
      r.frame(L, 1.2, 4.3, 5.8, 2.9, art.compare(), BL); const c = f.sub(-8.6, 0, -1.2, Math.PI / 2); fur.desk(c, 6, 1.4, WD, WD, 1.1); r.solid(-8.6, -1.2, 0.9, 3.1);
      for (const [i, x] of [-2, 0, 2].entries()) { const h = 0.7 + (i === 1 ? 0.35 : 0); c.box(1.2, h, 0.8, WH, x, 1.22, 0); c.box(1.34, 0.12, 0.94, i === 1 ? "#ffc65c" : BL, x, 1.22 + h, 0); c.box(0.3, 0.09, 0.05, "#d9433f", x, 1.22 + h * 0.62, 0.42); c.box(0.09, 0.3, 0.05, "#d9433f", x, 1.12 + h * 0.62, 0.42); }
      // coordinator's desk
      const d = f.sub(7, 0, -4.6, -0.35); d.soft(4.2, 1.35, 1.2, WH, 0, 0, 0, { r: 0.12 }); d.box(4.3, 0.24, 1.26, BL, 0, 0.5, 0); d.box(4.5, 0.12, 1.5, WD, 0, 1.35, 0); fur.monitor(d.sub(1, 0, 0, Math.PI), 1.47, 1.2); fur.papers(d.sub(-0.8, 0, 0), 1.47); r.solid(7, -4.6, 2.3, 1.3); fur.chair(f.sub(7.7, 0, -6.4, -0.3), BL);
      // a knee joint as tall as you are, on a plinth
      const k = f.sub(-4.6, 0, 3.6); k.cyl(1.1, 1.2, 0.7, WD, 0, 0, 0); k.cyl(0.24, 0.3, 1.3, BONE, 0, 0.7, 0); k.cyl(0.52, 0.3, 0.4, BONE, 0, 1.95, 0); k.cyl(0.52, 0.52, 0.12, "#4a78f0", 0, 2.35, 0); for (const e of [-0.27, 0.27]) k.ball(0.34, BONE, e, 2.7, 0, { seg: 10 }); k.cyl(0.26, 0.34, 1.6, BONE, 0, 2.85, 0, { rx: -0.12 }); k.ball(0.22, "#ffffff", 0, 2.68, 0.42, { seg: 9 }); r.solid(-4.6, 3.6, 1.2, 1.2);
      // recovery corner: recliner, crutches, eye chart
      fur.rug(f.sub(7.6, 0, 3.6), 5.6, 4.8, "#cfd9ee", BL); fur.seat(f.sub(8.4, 0, 3.6, -Math.PI / 2), "#4a78f0", WD); f.soft(1, 0.45, 1.1, "#4a78f0", 6.7, 0.1, 3.6); r.solid(8, 3.6, 1.6, 0.9); for (const z of [5.4, 5.8]) { f.box(0.09, 2.5, 0.09, "#c9a06a", 10.6, 0, z, { rz: -0.14 }); f.box(0.5, 0.12, 0.14, "#4a78f0", 10.95, 2.45, z); }
      r.frame(R, 1.4, 4.4, 1.5, 2.25, art.eyes(), WD); R.box(4.4, 0.1, 0.6, WD, -4.2, 3.1, 0.3); fur.potions(R.sub(-4.2, 0, 0.32), 3.2, 9, 4);
      { const p = r.float(-4.6, 4.8, -4.6); p.cyl(0.34, 0.03, 0.7, "#4a78f0", 0, 0, 0); p.ball(0.36, "#4a78f0", 0, 0.8, 0); p.ball(0.15, "#ffffff", 0, 0.8, 0.28, { glow: true, seg: 7 }); } // you are here
      for (const [x, z] of [[-9.8, -7.4], [-9.8, 7.2], [9.9, 7.4]]) { fur.plant(f.sub(x, 0, z), 1.5, BL); r.solid(x, z, 0.7, 0.7); } for (const x of [-5.4, 5.4]) fur.pendant(f.sub(x, 0, 0.6), 4.7, "#4a78f0");
      r.staff("Mage", 2.7, -4.9, -0.3, "#b9cdfb");
    },
  },
  curiocity: { // books, parcels and a desk worth sitting at
    wall: "#7a4a62", accentWall: "#2a2333", ceil: "#3a2d3c", trim: "#e08a24", bg: "#1d1826",
    planks: "#7f5f45", light: "#ffdcae",
    build(r) {
      const { f, wall } = r, L = wall.left, PK = "#c23f7c", OR = "#e08a24", TL = "#2f6a78", BK = "#2a2333", WD = "#6b4430", C = [PK, OR, TL, "#5a4a94", "#efe4c8", "#7da55a"];
      r.screen(0, 3.45, 6.4, OR); r.word(wall.back, art.word("Curiocty Box", "#ffcf7d", SERIF), 6, 1.17, 0, 6.28);
      for (const x of [-8.6, 8.6]) { fur.shelf(f.sub(x, 0, -8.4), 4.4, 5.4, BK, C, 6); r.solid(x, -8.4, 2.3, 0.8); }
      for (const z of [-3.6, 1.6]) { fur.shelf(f.sub(10.9, 0, z, -Math.PI / 2), 4.6, 5, WD, C, 5); r.solid(10.9, z, 0.7, 2.4); } f.box(0.1, 5.2, 0.12, OR, 9.6, 0, -0.6, { rz: -0.16 }); f.box(0.1, 5.2, 0.12, OR, 9.6, 0, 0.1, { rz: -0.16 }); for (let i = 0; i < 9; i++) f.box(0.08, 0.08, 0.7, OR, 9.68 + i * 0.085, 0.5 + i * 0.52, -0.25); // library ladder
      // reading nook by the fire
      fur.hearth(f.sub(-11.3, 0, 1.4, Math.PI / 2)); r.solid(-11, 1.4, 0.9, 2.3); fur.rug(f.sub(-7.6, 0, 1.4), 5.4, 5.6, "#d9a08a", PK); for (const e of [-1, 1]) { fur.seat(f.sub(-7.4, 0, 1.4 + e * 2.1, e > 0 ? -2.2 : -0.9), e > 0 ? TL : PK, WD); r.solid(-7.4, 1.4 + e * 2.1, 0.8, 0.8); } fur.round(f.sub(-6.4, 0, 1.4), 0.6, 0.75, WD); fur.mug(f.sub(-6.4, 0, 1.4), 0.85, OR); r.solid(-6.4, 1.4, 0.5, 0.5);
      // stationery table: pencils, notebooks, washi tape
      const t = f.sub(5, 0, 2.2, 0.2); fur.desk(t, 4.4, 2, WD, BK, 1.1); r.solid(5, 2.2, 2.3, 1.3); for (let i = 0; i < 3; i++) { t.cyl(0.2, 0.17, 0.42, C[i], -1.7 + i * 0.55, 1.22, -0.5, { seg: 9 }); for (let q = 0; q < 5; q++) t.cyl(0.02, 0.02, 0.75, C[(q + i) % 6], -1.7 + i * 0.55 + Math.sin(q * 1.3) * 0.09, 1.3, -0.5 + Math.cos(q * 1.3) * 0.09, { seg: 4, rz: Math.sin(q * 1.3) * -0.2 }); }
      for (let i = 0; i < 4; i++) t.box(0.75, 0.1, 1, C[i], 0.7, 1.22 + i * 0.1, 0.2, { ry: i * 0.12 }); for (let i = 0; i < 5; i++) t.ring(0.15, 0.06, C[i], 1.65, 1.3 + (i % 2) * 0.12, -0.6 + i * 0.3, { rx: Math.PI / 2 }); t.box(0.9, 0.05, 0.65, "#fffdf6", -0.8, 1.22, 0.5, { shade: 0 }); fur.lamp(f.sub(8, 0, 4.9), OR);
      // boxes ready to post, ribbons and all
      for (const [x, y, z, w, i] of [[-3.8, 0, -5.8, 1.6, 0], [-5.4, 0, -5.4, 1.3, 1], [-4.3, 1.6, -5.7, 1.1, 2]]) { const b = f.sub(x, y, z, i * 0.4); b.box(w, w, w, "#b98a5a"); b.box(w + 0.03, w + 0.03, 0.2, C[i], 0, 0, 0); b.box(0.2, w + 0.03, w + 0.03, C[i], 0, 0, 0); for (const e of [-1, 1]) b.ball(0.2, C[i], e * 0.18, w + 0.12, 0, { seg: 6, sq: 0.6 }); } r.solid(-4.5, -5.7, 1.8, 1);
      for (const [x, y, z, k] of [[-3.6, 4.4, -2.6, PK], [4.2, 4.6, -3, OR], [-7, 4.5, 5.4, TL], [6.6, 4.5, 5.8, "#5a4a94"]]) { const b = r.float(x, y, z); for (const e of [-1, 1]) { b.box(0.8, 0.08, 1.1, k, e * 0.38, 0, 0, { rz: e * 0.35 }); b.box(0.7, 0.1, 1, "#efe4c8", e * 0.38, 0.09, 0, { rz: e * 0.32, shade: 0 }); } }
      L.box(5, 0.1, 0.5, WD, -5.2, 3.4, 0.25); for (let i = 0; i < 12; i++) L.box(0.26, 0.8 + (i % 3) * 0.16, 0.36, C[(i * 5) % 6], -7.2 + i * 0.34, 3.5, 0.25);
      r.staff("Rogue", 2.7, -4.9, -0.3, "#f5c0d6");
    },
  },
  piko: { // a jeweller's salon: glass cases, velvet, a working bench
    wall: "#4a4658", accentWall: "#26232e", ceil: "#2f2c3a", trim: "#c4cbda", bg: "#1d1826", panels: "#565168",
    floor: () => floors.marble("#c9ccd8", "#6e6b7e", "#8d8a9c"), light: "#f3efff",
    build(r) {
      const { f, wall } = r, R = wall.right, SV = "#c4cbda", BK = "#1f1c27", VL = "#6a2f4f", ICE = ["#cfe4ff", "#ffd0e4", "#c9f5e2", "#ffe6a8"], GD = "#e0b45e";
      const gem = (g, x, y, z, s, c) => { g.cyl(s * 0.6, s, s * 0.4, "#ffffff", x, y + s, z, { seg: 8, glow: true }); g.cyl(s, 0.01, s, c, x, y, z, { seg: 8, glow: true, top: "#ffffff" }); };
      const pearls = (g, y, z, w, n, c = "#f6f1ee") => { for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; g.ball(0.055, c, u * w, y + u * u * w * 1.3, z, { seg: 6 }); } };
      r.screen(0, 3.45, 6.4, SV); r.word(wall.back, art.word("Piko Jewelry", "#f1f3fa", SERIF), 5, 0.98, 0, 6.3);
      // glass cases either side of the aisle
      const glass = new THREE.MeshBasicMaterial({ color: "#dcecff", transparent: true, opacity: 0.16, depthWrite: false });
      for (const [x, z, yaw] of [[-5, -2.6, 0.25], [-5, 2.6, -0.1], [5, 2.6, 0.1]]) { const c = f.sub(x, 0, z, yaw); c.box(3.4, 1.1, 1.5, BK); c.box(3.5, 0.08, 1.6, SV, 0, 1.1, 0); c.box(3.2, 0.1, 1.3, VL, 0, 1.18, 0, { shade: 0 }); for (const e of [-1, 1]) for (const k of [-1, 1]) c.box(0.05, 0.8, 0.05, SV, e * 1.68, 1.18, k * 0.73); c.box(3.42, 0.05, 1.52, SV, 0, 1.98, 0); r.solid(x, z, 1.9, 1.05);
        for (let i = 0; i < 5; i++) { const u = -1.25 + i * 0.62; c.ring(0.14, 0.028, i % 2 ? GD : SV, u, 1.44, 0.25); gem(c, u, 1.57, 0.25, 0.09, ICE[i % 4]); gem(c, u, 1.3, -0.3, 0.13, ICE[(i + 1) % 4]); }
        const m = new THREE.Mesh(new THREE.BoxGeometry(3.36, 0.78, 1.46), glass); m.position.set(x, 1.58, z); m.rotation.y = yaw; wall.back._g.parent.add(m); }
      // velvet necks along the right wall
      R.box(8, 0.14, 0.9, SV, -3, 1.7, 0.5); R.box(7.6, 1.6, 0.7, BK, -3, 0.1, 0.4); r.solid(11, -3, 0.9, 4.1); for (let i = 0; i < 4; i++) { const b = R.sub(-5.9 + i * 1.95, 1.84, 0.5); b.cyl(0.3, 0.42, 0.25, VL, 0, 0, 0); b.cyl(0.2, 0.52, 0.7, VL, 0, 0.25, 0, { seg: 12 }); b.cyl(0.17, 0.2, 0.5, VL, 0, 0.95, 0, { seg: 10 }); pearls(b, 0.52, 0.5, 0.32, 11, i % 2 ? SV : "#f6f1ee"); gem(b, 0, 0.3, 0.55, 0.12, ICE[i]); }
      // vanity with a lit mirror, and somewhere to sit
      fur.rug(f.sub(7.6, 0, 5.6), 5, 4, "#8f6a84", SV); const v = f.sub(9.6, 0, 5.8, -Math.PI / 2); fur.desk(v, 3, 1.1, BK, SV, 1.1); v.cyl(0.95, 0.95, 0.08, SV, 0, 2.35, -0.35, { rx: Math.PI / 2, seg: 24 }); v.cyl(0.84, 0.84, 0.1, "#b9c6dc", 0, 2.35, -0.32, { rx: Math.PI / 2, seg: 24, glow: true }); for (let i = 0; i < 12; i++) v.ball(0.07, "#fff1cf", Math.sin(i * 0.524) * 0.95, 2.35 + Math.cos(i * 0.524) * 0.95, -0.26, { seg: 6, glow: true }); r.solid(9.7, 5.8, 0.8, 1.6); f.cyl(0.55, 0.5, 0.7, VL, 7.6, 0, 5.8); r.solid(7.6, 5.8, 0.5, 0.5);
      // the bench where it is made
      const b = f.sub(-9.4, 0, -0.4, Math.PI / 2); fur.desk(b, 4.4, 1.5, "#6b4430", "#4a2f26"); r.solid(-9.4, -0.4, 1, 2.3); b.cyl(0.4, 0.45, 0.35, "#4a2f26", -1.3, 1.37, 0, { seg: 9 }); b.box(0.8, 0.2, 0.3, "#8d8a9c", -1.3, 1.72, 0); b.cyl(0.02, 0.02, 1, SV, 0.1, 1.37, -0.4, { seg: 5, rz: 0.3 }); b.ring(0.32, 0.05, GD, 0.05, 2.4, -0.3); for (let i = 0; i < 7; i++) gem(b, 0.8 + (i % 4) * 0.3, 1.38, (i > 3 ? 0.35 : 0), 0.09, ICE[i % 4]); fur.lamp(f.sub(-10.2, 0, 3), SV);
      const d = f.sub(6.6, 0, -5.4, -0.3); d.box(3.6, 1.4, 1.1, BK); d.box(3.8, 0.1, 1.3, SV, 0, 1.4, 0); pearls(d, 0.75, 0.58, 1.2, 17); d.box(0.8, 0.45, 0.6, VL, -0.9, 1.5, 0); d.box(0.84, 0.08, 0.64, GD, -0.9, 1.68, 0); r.solid(6.6, -5.4, 2, 1);
      { const g = r.float(-4.4, 4.2, -5.6); g.ring(0.62, 0.09, GD, 0, 0, 0); gem(g, 0, 0.62, 0, 0.36, "#cfe4ff"); }
      const ch = f.sub(0, 0, 3); ch.cyl(0.04, 0.04, 1.2, SV, 0, 6.2, 0, { seg: 5 }); for (const [q, y, n] of [[1.3, 5.6, 12], [0.7, 5.95, 7]]) { ch.ring(q, 0.05, SV, 0, y, 0, { rx: Math.PI / 2 }); for (let i = 0; i < n; i++) gem(ch, Math.sin(i * 6.283 / n) * q, y - 0.35, Math.cos(i * 6.283 / n) * q, 0.12, ICE[i % 4]); }
      for (const [x, z] of [[-9.9, -7.5], [-9.9, 7.3]]) { fur.plant(f.sub(x, 0, z), 1.6, SV); r.solid(x, z, 0.7, 0.7); }
      r.staff("Mage", 2.7, -4.9, -0.3, "#d8d4f0");
    },
  },
  hq: { // a workshop-library in the castle, where the builder of all this works
    wall: "#8f8a9c", accentWall: "#6f6a80", ceil: "#4a3a44", trim: "#4a2f26", bg: "#141228", stone: true,
    floor: () => floors.tiles("#7d7789", "#5f596a", 3), light: "#ffdcaa",
    build(r) {
      const { f, wall } = r, L = wall.left, R = wall.right, WD = "#6b4430", G = "#d9a94a", C = ["#7a2e3c", "#23356b", "#2f6a4f", "#a8762f"];
      r.word(wall.back, art.word("Say hi. Let’s build something.", "#f0cf8b", SERIF), 8.4, 1.6, 0, 6.35);
      // great window behind the high table
      for (const [x, h] of [[-2.4, 3], [0, 3.6], [2.4, 3]]) { wall.back.box(2, h + 0.3, 0.12, "#5f596a", x, 1.9, 0.02); wall.back.box(1.7, h, 0.1, "#ffbe5c", x, 2, 0.08, { glow: true, top: "#8fb8ff" }); for (const e of [-0.4, 0.4]) wall.back.box(0.07, h, 0.06, "#5f596a", x + e, 2, 0.16); for (let y = 0.7; y < h; y += 0.7) wall.back.box(1.7, 0.07, 0.06, "#5f596a", x, 2 + y, 0.16); }
      f.box(12, 0.24, 4.2, "#5f596a", 0, 0, -7); const d = f.sub(0, 0.24, -6.5); fur.desk(d, 6.6, 1.7, WD, "#4a2f26"); r.solid(0, -6.9, 6, 2.2);
      for (const [x, a, t] of [[-1.9, 0.3, art.code()], [0, 0, art.board([G, "#b0603f", "#4f8a72", "#5a6fae"])], [1.9, -0.3, art.chart("#1a1830", "#8fe3ff", G)]]) { const m = d.sub(x, 0, -0.2, a); fur.monitor(m, 1.37, 1.6); r.flatV(m, t, 1.5, 0.88, 0, 2.07, 0.055, 0, 0); }
      const q = r.float(2.9, 2.1, -6.1); q.cyl(0.015, 0.03, 1.1, "#efe4c8", 0, 0, 0, { rz: -0.5, seg: 5 }); q.soft(0.24, 0.8, 0.03, "#8fe3ff", 0.4, 0.5, 0, { rz: -0.5, r: 0.01 }); fur.papers(d.sub(2.7, 0, 0.3), 1.37); fur.mug(d.sub(-2.8, 0, 0.4), 1.37, "#7a2e3c"); fur.candle(d.sub(-3, 0, -0.3), 1.37, 0.5);
      // two workbenches covered in things being made
      for (const e of [-1, 1]) {
        const x = e * 6.2, t = f.sub(x, 0, 1.4, (e * -Math.PI) / 2); t.box(7.4, 0.2, 2.2, WD, 0, 1.25, 0); for (const k of [-3.2, 0, 3.2]) for (const z of [-0.8, 0.8]) t.box(0.26, 1.25, 0.26, "#4a2f26", k, 0, z); t.box(7, 0.1, 1.8, "#4a2f26", 0, 0.35, 0); r.solid(x, 1.4, 1.5, 3.9);
        for (let i = 0; i < 5; i++) { t.box(0.9, 0.5, 0.7, ["#6b5a48", "#59636a", "#7a6a55"][i % 3], -2.8 + i * 1.4, 0.45, (i % 2) * 0.3); fur.papers(t.sub(-3 + i * 1.5, 0, 0.55, i), 1.45); }
        if (e < 0) { for (const [k, h, w] of [[-2.2, 0.8, 0.7], [-1.2, 1.2, 0.5], [-0.3, 0.6, 0.9]]) { t.box(w, h, 0.6, "#c9b890", k, 1.45, -0.4, { m: "plaster" }); t.tri(w + 0.14, 0.4, 0.7, "#4b4e57", k, 1.45 + h, -0.4, { m: "slate" }); } const m = t.sub(2, 0, -0.2, 0.3); fur.monitor(m, 1.45, 1.5); r.flatV(m, art.code(), 1.4, 0.82, 0, 2.12, 0.055, 0, 0); } // a model of the town, and the code that runs it
        else { t.cyl(0.05, 0.4, 0.1, "#3a3a40", -2, 1.45, -0.3); t.ball(0.55, "#5a7480", -2, 2.15, -0.3, { seg: 22 }); t.ring(0.62, 0.03, G, -2, 2.15, -0.3, { rx: 0.4 }); for (let i = 0; i < 6; i++) t.cyl(0.05, 0.05, 1.3, "#d9cdb0", 0.2 + (i % 3) * 0.12, 1.5 + ((i / 3) | 0) * 0.1, -0.5, { rz: Math.PI / 2, seg: 8 }); t.box(1.3, 0.12, 0.9, "#3a3a40", 2.1, 1.45, -0.2); t.cyl(0.05, 0.05, 1.1, "#8a8a90", 2.5, 1.5, -0.4); t.box(0.9, 0.08, 0.16, "#8a8a90", 2.1, 2.5, -0.4); }
        for (const k of [-2, 1.6]) { const u = f.sub(x - e * 2.1, 0, 1.4 + k); u.cyl(0.42, 0.42, 0.14, WD, 0, 0.85, 0, { seg: 18 }); for (let q = 0; q < 3; q++) u.cyl(0.04, 0.05, 0.9, "#3a3a40", Math.sin(q * 2.1) * 0.24, 0, Math.cos(q * 2.1) * 0.24, { seg: 6 }); r.solid(x - e * 2.1, 1.4 + k, 0.35, 0.35); }
      }
      fur.rug(f.sub(0, 0, 0.6), 5, 7, "#5a4a44", "#3d3230");
      // plans on the walls, books to the ceiling, a telescope by the window
      for (const w of [L, R]) { r.frame(w, -5.2, 4.6, 2.6, 1.9, art.plan("#3d4f63", "#e9e2d0", w === L ? 0 : 1), "#4a3a2c"); r.frame(w, 5.2, 4.6, 2.6, 1.9, art.board([G, "#8a5a44", "#4f6a5c", "#5a647c"]), "#4a3a2c"); r.window(w, 0, 3.6, 4, "#4a3a2c", art.skyline(), 3.7); }
      for (const x of [-9, -5.4]) { fur.shelf(f.sub(x, 0, -8.4), 3.4, 6, "#4a2f26", [...C, "#c9b48a", "#574a60"], 6); r.solid(x, -8.5, 1.8, 0.7); } const te = f.sub(9, 0, -6.8, -0.6); for (let i = 0; i < 3; i++) te.cyl(0.05, 0.07, 2, WD, Math.sin(i * 2.1) * 0.4, 0, Math.cos(i * 2.1) * 0.4, { seg: 6, rx: -Math.cos(i * 2.1) * 0.35, rz: Math.sin(i * 2.1) * 0.35 }); te.put(new THREE.CylinderGeometry(0.16, 0.24, 2.4, 12).rotateX(0.9), "#8a7040", 0, 2.3, 0); r.solid(9, -6.8, 0.7, 0.7);
      r.staff("Mage", 3.1, -3.4, -0.5, "#b8c4f5");
    },
  },
};

export function hasRoom(id) { return !!THEMES[id]; }

function buildRoom(biz, chars) {
  indoor.on = true; try { return furnish(biz, chars); } finally { indoor.on = false; }
}
function furnish(biz, chars) {
  const th = THEMES[biz.id], scene = new THREE.Scene(), solids = [];
  scene.background = new THREE.Color(th.bg);
  const pile = new Pile(), f = pile.frame(), mixers = [], walls = [];

  // shell: planes face inward only, so the camera may drift behind a wall and still see in
  const plane = (w, h, mat, x, y, z, rx, ry, parent = scene) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m; };
  if (th.planks) { const n = 28, pw = W / n; for (let i = 0; i < n; i++) for (let z = -D / 2 - ((i * 37) % 11) * 0.45, q = 0; z < D / 2; q++) { const l = 4.2 + ((i * 7 + q * 5) % 4) * 0.7, a = Math.max(-D / 2, z), b = Math.min(D / 2, z + l); if (b > a) f.box(pw - 0.025, 0.04, b - a - 0.025, shadeHex(th.planks, 0.82 + ((i * 13 + q * 29) % 10) * 0.035), -W / 2 + (i + 0.5) * pw, -0.04, (a + b) / 2, { m: "wood", shade: 0 }); z += l; } f.put(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), "#17100c", 0, -0.045, 0, { shade: 0 }); }
  else { const tex = th.floor(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(W / 5, D / 5); plane(W, D, new THREE.MeshStandardMaterial({ map: tex, color: "#c4c0ba", roughness: 0.38, envMapIntensity: 0.55 }), 0, 0, 0, -Math.PI / 2, 0); }
  f.put(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), th.ceil, 0, H, 0, { m: "plaster", shade: 0 });
  const wall = {};
  for (const [k, len, x, z, yaw] of [["back", W, 0, -D / 2, 0], ["front", W, 0, D / 2, Math.PI], ["left", D, -W / 2, 0, Math.PI / 2], ["right", D, W / 2, 0, -Math.PI / 2]]) {
    const g = new THREE.Group(), p = new Pile(), w = (wall[k] = p.frame()); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g);
    w.put(new THREE.PlaneGeometry(len, H), k === "back" ? th.accentWall : th.wall, 0, H / 2, 0, { m: biz.id === "hq" ? "stone" : ["thecraftings", "razlot", "curiocity"].includes(biz.id) ? "plaster" : "plain", shade: 0.1 });
    w.box(len, 0.42, 0.12, th.trim, 0, 0, 0.04); w.box(len, 0.24, 0.2, th.trim, 0, H - 0.24, 0.06);
    if (th.panels && k !== "back") for (let i = 0, n = Math.floor(len / 3.6); i < n; i++) { const cx = (i - (n - 1) / 2) * 3.6; w.box(3, 1.3, 0.03, th.panels, cx, 0.65, 0.02, { shade: 0, m: "wood" }); w.box(3, 3.9, 0.03, th.panels, cx, 2.3, 0.02, { shade: 0, m: "wood" }); }
    w._g = g; walls.push({ g, p, nx: Math.sin(yaw), nz: Math.cos(yaw), x, z });
  }
  for (const x of [-7.4, 0, 7.4]) for (const e of [-1, 1]) f.box(0.36, 0.5, D / 2, "#3a2620", x, H - 0.5, (e * D) / 4, { shade: 0 });
  for (const z of [-4.5, 0, 4.5]) f.box(W, 0.3, 0.3, "#3a2620", 0, H - 0.32, z, { shade: 0 });
  const S = new THREE.Vector3();
  const flatAt = (fr, t, w, h, x, y, z, rot) => { // screen / paper placed inside a furniture frame
    const holder = new THREE.Group(); fr.m.decompose(holder.position, holder.quaternion, S); scene.add(holder);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(x, y, z); m.rotation.copy(rot); holder.add(m); return m;
  };
  let staff = null, screenAt = null; const floats = [];
  const r = {
    f, wall,
    solid: (x, z, hw, hd) => solids.push({ x, z, hw, hd }),
    flat: (fr, t, w, h, x, y, z, tilt = 0) => flatAt(fr, t, w, h, x, y, z, new THREE.Euler(-Math.PI / 2 + tilt, 0, 0)),
    flatV: (fr, t, w, h, x, y, z, ry = 0, rx = 0) => flatAt(fr, t, w, h, x, y, z, new THREE.Euler(rx, ry, 0, "YXZ")),
    wallPic: (w, t, pw, ph, x, y, z, lit = true) => picture(w._g, t, pw, ph, x, y, z, 0, lit),
    frame(w, x, y, pw, ph, t, c) { w.box(pw + 0.26, ph + 0.26, 0.12, c, x, y - ph / 2 - 0.13, 0.05); w.box(pw + 0.06, ph + 0.06, 0.03, "#fffdf6", x, y - ph / 2 - 0.03, 0.11, { shade: 0 }); picture(w._g, t, pw - 0.1, ph - 0.1, x, y, 0.14); },
    word: (w, t, pw, ph, x, y) => picture(w._g, t, pw, ph, x, y, 0.08, 0, false),
    window(w, x, ww, hh, c, view = art.skyline(), y = 3.6) {
      w.box(ww + 0.4, hh + 0.4, 0.14, c, x, y - hh / 2 - 0.2, 0.04); picture(w._g, view, ww, hh, x, y, 0.13, 0, false);
      const n = Math.round(ww / 1.9); for (let i = 1; i < n; i++) w.box(0.1, hh, 0.08, c, x - ww / 2 + (i * ww) / n, y - hh / 2, 0.16); w.box(ww, 0.1, 0.08, c, x, y + hh * 0.18, 0.16); w.box(ww + 0.7, 0.14, 0.5, c, x, y - hh / 2 - 0.3, 0.2);
    },
    screen(x, y, w, c) { // the project itself, live on the wall
      const h = (w * 9) / 16; wall.back.soft(w + 0.5, h + 0.5, 0.24, c, x, y - h / 2 - 0.25, 0.14, { r: 0.08 }); wall.back.box(w + 0.1, h + 0.1, 0.05, "#1b1f24", x, y - h / 2 - 0.05, 0.27, { shade: 0 });
      const mat = new THREE.MeshBasicMaterial({ color: biz.accent }), m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, 0.32); wall.back._g.add(m); screenAt = x;
      if (!biz.image) { mat.map = art.titleCard(biz); mat.color.set("#ffffff"); }
      if (biz.image) new THREE.TextureLoader().load(biz.image, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; mat.map = t; mat.color.set("#ffffff"); mat.needsUpdate = true; });
    },
    float() { return new Pile().frame(); }, // shortcut: hovering props are built but not shown, delete their lines when the rooms are next edited
    staff(kind, x, z, yaw, tint) {
      if (!chars[kind]) return;
      const c = makeCharacter(chars[kind], { scale: 1, tint: new THREE.Color(tint), plain: true });
      c.obj.position.set(x, 0, z); c.obj.rotation.y = yaw; scene.add(c.obj); mixers.push(c.mixer);
      c.actions.Idle?.play(); staff = { ...c, x, z, yaw }; solids.push({ x, z, r: 0.7 });
    },
  };
  { // the way out
    const w = wall.front, dc = "#4a2f26";
    w.box(3.3, 3.6, 0.2, "#756f80", 0, 0, 0.06); w.tri(3.3, 1.7, 0.2, "#756f80", 0, 3.6, 0.06); w.box(2.5, 3.5, 0.12, dc, 0, 0, 0.18); w.tri(2.5, 1.2, 0.12, dc, 0, 3.5, 0.18); for (const x of [-0.6, 0, 0.6]) w.box(0.05, 3.5, 0.04, "#2a1a16", x, 0, 0.25, { shade: 0 }); for (const y of [0.8, 2.6]) w.box(2.3, 0.16, 0.06, "#2a2530", 0, y, 0.26, { shade: 0 }); w.ball(0.13, "#e0b04c", 0.95, 1.75, 0.34); for (const [i, x] of [-8.6, -6, 6, 8.6].entries()) r.frame(w, x, 3.7, 1.5, 1.9, art.portrait(i + biz.id.length), "#b98a3c");
    f.box(3.2, 0.04, 1.7, dc, 0, 0.01, D / 2 - 1.2, { shade: 0 }); f.box(2.9, 0.04, 1.4, "#e9d6b4", 0, 0.02, D / 2 - 1.2, { shade: 0 });
  }
  th.build(r);
  pile.finish(scene); for (const w of walls) w.p.finish(w.g, { cast: false });
  for (const q of floats) q.p.finish(q.g);
  // bare bulbs on long flex
  const cp = new Pile(), spots = Array.from({ length: 8 }, (_, i) => [(i % 2 ? 1 : -1) * (3.6 + (i >> 1) * 1.7), 5.1 - (i % 3) * 0.28, -5.4 + (i >> 1) * 3.6]); { const m = cp.frame(); m.ball(0.13, "#ffb762", 0, 0, 0, { seg: 12, glow: true, top: "#ffd9a0" }); m.cyl(0.06, 0.07, 0.16, "#2a2622", 0, 0.1, 0, { seg: 10, m: "plain" }); m.cyl(0.012, 0.012, 2.4, "#2a2622", 0, 0.24, 0, { seg: 4, m: "plain" }); }
  { const src = new THREE.Group(); cp.finish(src, { cast: false }); for (const [x, y, z] of spots) { const g = src.clone(); g.position.set(x, y, z); scene.add(g); } }

  scene.add(new THREE.HemisphereLight("#ffecd6", "#7a6650", 1.55));
  const key = new THREE.DirectionalLight(th.light, 1.7); key.position.set(-7, 15, 9); key.castShadow = true; key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13, near: 1, far: 40 }); key.shadow.normalBias = 0.05; key.shadow.bias = -0.0005; key.shadow.radius = 5; scene.add(key);
  const warm = new THREE.PointLight("#ffb066", 70, 22, 1.7); warm.position.set(0, 4.6, -3.5); scene.add(warm); scene.environment = chars.env ?? null;

  return { scene, solids, walls, mixers, floats, staff, screenAt: screenAt ?? 0 };
}

export class Rooms {
  constructor(chars, glowTex) {
    this.chars = chars; this.cache = new Map(); this.room = null;
    const c = chars.Mage && makeCharacter(chars.Mage, { scale: 1 });
    this.me = { x: 0, z: 0, yaw: Math.PI, px: 0, pz: 0, vx: 0, vz: 0, clip: null, ...c };
    this.camYaw = Math.PI; this.pitch = 0; if (c) { giveWand(c.obj); this.me.cast = 0; }
    this.magic = createMagic(null, { glowTex, indoors: true, floor: () => 0, solids: () => this.walls, onLand: () => this.greet() });
  }
  // the same four spells, indoors: bolts stop at walls and furniture, the trail runs to the project's screen
  cast(id) {
    const m = this.me, a = this.camYaw, s = Math.sin(a), c = Math.cos(a); m.cast = 0.75; m.yaw = a; this.from ??= new THREE.Vector3(); this.dir ??= new THREE.Vector3();
    this.from.set(m.x + s * 1.1 - c * 1.05, 2.35 + (m.y ?? 0), m.z + c * 1.1 + s * 1.05); this.dir.set(s, 0.04 - this.pitch * 0.8, c).normalize();
    if (id === "gale") { m.vy = 7.5; this.gust = 1; } this.magic.cast(id, this.from, this.dir, { x: this.room.screenAt, z: -D / 2 + 1.2 });
  }
  get scene() { return this.room.scene; }
  enter(biz) {
    if (!this.cache.has(biz.id)) this.cache.set(biz.id, buildRoom(biz, this.chars));
    this.room = this.cache.get(biz.id); this.biz = biz;
    Object.assign(this.me, { x: 0, z: D / 2 - 2.6, px: 0, pz: D / 2 - 2.6, yaw: Math.PI, vx: 0, vz: 0 });
    this.camYaw = Math.PI; this.pitch = 0; this.away = false;
    if (this.me.obj) this.room.scene.add(this.me.obj);
    this.magic.clear(); this.room.scene.add(this.magic.root); this.me.y = this.me.vy = 0;
    this.walls = [...this.room.solids.map((b) => ({ ...b, h: 1.5, c: 1, s: 0 })), ...[[0, -D / 2 - 1, W, 1.1], [0, D / 2 + 1, W, 1.1], [-W / 2 - 1, 0, 1.1, D], [W / 2 + 1, 0, 1.1, D]].map(([x, z, hw, hd]) => ({ x, z, hw, hd, h: H + 9, c: 1, s: 0 }))];
    this.clip("Idle");
  }
  clip(name, speed = 1) {
    const a = this.me.actions?.[name]; if (!a) return;
    a.timeScale = speed; if (a === this.me.clip) return;
    a.reset().play(); if (this.me.clip) a.crossFadeFrom(this.me.clip, 0.18, false); this.me.clip = a;
  }
  look(dx, dy) { this.camYaw -= dx; this.pitch = Math.max(-0.25, Math.min(0.55, this.pitch + dy)); }

  // fixed-rate step. Movement is relative to the camera; the view swings round behind you.
  step(dt, input) {
    const m = this.me, fwd = input.throttle - input.brake, side = input.steer, len = Math.hypot(fwd, side), run = input.turbo ? 1.6 : 1;
    m.px = m.x; m.pz = m.z; m.py = m.y; if (m.y > 0 || m.vy > 0) { m.vy -= 19 * dt; m.y = Math.max(0, m.y + m.vy * dt); if (!m.y) m.vy = 0; } // Galesong lifts you
    let tx = 0, tz = 0;
    if (len > 0.12) {
      const k = (Math.min(1, len) / len) * 5.4 * run, s = Math.sin(this.camYaw), c = Math.cos(this.camYaw);
      tx = (s * fwd - c * side) * k; tz = (c * fwd + s * side) * k;
      let d = Math.atan2(tx, tz) - m.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); m.yaw += d * (1 - Math.exp(-11 * dt));
      this.camYaw -= side * 1.35 * dt;
    }
    const e = 1 - Math.exp(-12 * dt); m.vx += (tx - m.vx) * e; m.vz += (tz - m.vz) * e;
    m.x += m.vx * dt; m.z += m.vz * dt;
    m.x = Math.max(-W / 2 + PR + 0.2, Math.min(W / 2 - PR - 0.2, m.x)); m.z = Math.max(-D / 2 + PR + 0.4, Math.min(D / 2 - PR, m.z));
    for (const b of this.room.solids) {
      if (b.r) { const dx = m.x - b.x, dz = m.z - b.z, d = Math.hypot(dx, dz) || 1e-3, o = b.r + PR - d; if (o > 0) { m.x += (dx / d) * o; m.z += (dz / d) * o; } continue; }
      const dx = m.x - b.x, dz = m.z - b.z, ox = b.hw + PR - Math.abs(dx), oz = b.hd + PR - Math.abs(dz);
      if (ox > 0 && oz > 0) { if (ox < oz) m.x += (Math.sign(dx) || 1) * ox; else m.z += (Math.sign(dz) || 1) * oz; }
    }
    const v = Math.hypot(m.vx, m.vz);
    if (v > 0.5) this.clip(v > 6.6 ? "Running_A" : "Walking_A", v > 6.6 ? 1 : v / 3.6); else this.clip("Idle");
    if (m.z < D / 2 - 2) this.away = true; // must step inside before the door can take you out
    const st = this.room.staff;
    return {
      screen: m.z < -D / 2 + 6 && Math.abs(m.x - this.room.screenAt) < 6,
      staff: !!st && Math.hypot(m.x - st.x, m.z - st.z) < 3.6,
      door: this.away && m.z > D / 2 - 0.9 && Math.abs(m.x) < 1.6 && m.vz > 0.5,
    };
  }
  greet() {
    const a = this.room.staff?.actions; if (!a?.Cheer) return;
    a.Cheer.reset().setLoop(THREE.LoopOnce, 1); a.Cheer.clampWhenFinished = true; a.Cheer.crossFadeFrom(a.Idle, 0.2, false).play();
    clearTimeout(this._g); this._g = setTimeout(() => a.Idle.reset().crossFadeFrom(a.Cheer, 0.3, false).play(), a.Cheer.getClip().duration * 1000 - 250);
  }
  // every rendered frame: animate, then pose the camera from blended positions
  render(camera, k, dt, snap = false) {
    LIT.envMapIntensity = 0.22; this.magic.update(dt, innerHeight * Math.min(2, devicePixelRatio || 1) * 0.9);
    const m = this.me, x = m.px + (m.x - m.px) * k, z = m.pz + (m.z - m.pz) * k;
    for (const q of this.room.mixers) q.update(dt);
    this.t = (this.t ?? 0) + dt; for (const q of this.room.floats) { q.g.position.y = q.y + Math.sin(this.t * 1.1 + q.k) * 0.16; q.g.rotation.y = this.t * 0.35 + q.k; }
    if (m.obj) { m.obj.position.set(x, (m.py ?? 0) + (m.y - (m.py ?? 0)) * k, z); m.obj.rotation.y = m.yaw; raiseArm(m, dt, true); m.mixer.update(dt); }
    const st = this.room.staff; if (st) { let d = (Math.hypot(x - st.x, z - st.z) < 5.5 ? Math.atan2(x - st.x, z - st.z) : st.yaw) - st.obj.rotation.y; st.obj.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 4); }
    const tall = innerHeight > innerWidth, dist = tall ? 7.8 : 7, s = Math.sin(this.camYaw), c = Math.cos(this.camYaw), up = 4.1 + this.pitch * 5;
    this.cam ??= new THREE.Vector3(); const e = snap ? 1 : 1 - Math.exp(-10 * dt);
    this.cam.x += (x - s * dist - this.cam.x) * e; this.cam.z += (z - c * dist - this.cam.z) * e; this.cam.y += (Math.min(H - 0.5, up) - this.cam.y) * e;
    camera.position.copy(this.cam); camera.lookAt(x + s * 3.4, 2.1, z + c * 3.4);
    for (const w of this.room.walls) w.g.visible = (this.cam.x - w.x) * w.nx + (this.cam.z - w.z) * w.nz > 0.15;
  }
}
