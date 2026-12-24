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
  beast: (i) => canvasTex(300, 360, (x) => { // the keeper's field notes: ram-ox, long-legged marsh hare, shell-backed newt
    x.fillStyle = "#a89a78"; x.fillRect(0, 0, 300, 360); x.strokeStyle = "#4a3a2a"; x.fillStyle = "#4a3a2a"; x.lineWidth = 3; x.lineCap = "round"; const C = (a, b, r, q = 1) => { x.beginPath(); x.ellipse(a, b, r, r * q, 0, 0, 7); x.stroke(); }, l = (...p) => { x.beginPath(); p.forEach(([a, b], n) => (n ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
    if (i === 0) { C(140, 170, 72, 0.7); C(224, 160, 28); for (const a of [96, 124, 160, 186]) l([a, 214], [a, 268]); for (let q = 0; q < 26; q++) l([84 + (q * 37) % 112, 140 + (q * 23) % 60], [80 + (q * 37) % 112, 154 + (q * 23) % 60]); x.beginPath(); x.arc(222, 138, 18, 2.4, 6.6); x.stroke(); }
    if (i === 1) { C(150, 150, 40, 0.8); C(196, 104, 20); l([190, 88], [178, 34]); l([200, 86], [204, 32]); l([124, 172], [92, 226], [132, 284]); l([170, 176], [180, 232], [162, 286]); }
    if (i === 2) { x.beginPath(); x.arc(150, 180, 66, Math.PI, 0); x.closePath(); x.stroke(); for (let q = 1; q < 5; q++) l([84 + q * 26, 180], [106 + q * 18, 124]); C(234, 172, 20); l([84, 180], [40, 206], [22, 188]); l([110, 182], [98, 216]); l([188, 182], [200, 216]); }
    for (let q = 0; q < 3; q++) l([44, 306 + q * 15], [256 - q * 46, 306 + q * 15]);
  }),
  print: (i, [a, b, c, d]) => canvasTex(300, 390, (x) => { // quiet abstract prints: hills, sun and arches
    x.fillStyle = "#f6f1e7"; x.fillRect(0, 0, 300, 390); x.save(); x.beginPath(); x.rect(28, 28, 244, 334); x.clip(); x.fillStyle = c; x.fillRect(28, 28, 244, 334);
    x.fillStyle = d; x.beginPath(); x.arc(110 + (i % 3) * 42, 128, 44, 0, 7); x.fill(); if (i % 2) for (let q = 0; q < 4; q++) { x.fillStyle = [a, b, d, c][q]; x.beginPath(); x.arc(150, 362, 128 - q * 30, Math.PI, 0); x.fill(); } else [[a, 0], [b, 46], [a, 96]].forEach(([k, y], q) => { x.globalAlpha = q === 2 ? 1 : 0.8; x.fillStyle = k; x.beginPath(); x.moveTo(28, 230 + y); x.bezierCurveTo(100, 170 + y + (i % 5) * 9, 180, 290 + y, 272, 210 + y); x.lineTo(272, 370); x.lineTo(28, 370); x.fill(); }); x.restore();
  }),
  tapestry: (i) => canvasTex(256, 512, (x, w, h) => { // the town's own pictures, woven: lantern, broom and stars, bare oak, rising moon over roofs
    const [bg, a, b] = [["#6f4428", "#e0b870", "#35514f"], ["#2f5552", "#e6cf9c", "#a85a34"], ["#7d6a34", "#efe0b4", "#4a3524"], ["#47505f", "#ecd9ac", "#a06038"]][i % 4]; x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = a; x.lineWidth = 6; x.strokeRect(18, 18, w - 36, h - 36); x.lineWidth = 2; x.strokeRect(29, 29, w - 58, h - 58); x.lineCap = "round"; const ln = (q, ...p) => { x.lineWidth = q; x.beginPath(); p.forEach(([u, v], n) => (n ? x.lineTo(u, v) : x.moveTo(u, v))); x.stroke(); }, dot = (u, v, r, c) => { x.fillStyle = c; x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); };
    if (i % 4 === 0) { dot(128, 262, 72, b); ln(5, [128, 70], [128, 168]); x.fillStyle = a; x.beginPath(); x.moveTo(84, 206); x.lineTo(172, 206); x.lineTo(150, 170); x.lineTo(106, 170); x.fill(); x.fillRect(92, 214, 72, 92); dot(128, 262, 24, "#c8693a"); x.fillRect(84, 312, 88, 12); for (let q = 0; q < 8; q++) { const t = q * 0.785; ln(4, [128 + Math.sin(t) * 86, 262 + Math.cos(t) * 86], [128 + Math.sin(t) * 104, 262 + Math.cos(t) * 104]); } }
    if (i % 4 === 1) { ln(9, [76, 372], [186, 150]); for (let q = 0; q < 9; q++) ln(4, [82, 360], [46 + q * 9, 428 - Math.abs(q - 4) * 3]); for (const [u, v, r] of [[80, 120, 9], [178, 300, 7], [102, 210, 6], [196, 96, 6], [186, 382, 9]]) { dot(u, v, r, a); ln(2, [u - r * 2, v], [u + r * 2, v]); ln(2, [u, v - r * 2], [u, v + r * 2]); } }
    if (i % 4 === 2) { x.strokeStyle = b; const br = (u, v, t, l, q) => { const p = u + Math.sin(t) * l, m = v - Math.cos(t) * l; ln(q * 2.6, [u, v], [p, m]); if (q > 1) for (const e of [-0.55, 0.12, 0.62]) br(p, m, t + e, l * 0.7, q - 1); }; br(128, 420, 0, 100, 4); for (let q = 0; q < 16; q++) dot(60 + ((q * 53) % 140), 110 + ((q * 37) % 130), 5, a); }
    if (i % 4 === 3) { dot(128, 170, 54, a); dot(150, 158, 46, bg); x.fillStyle = b; for (let q = 0; q < 4; q++) { const u = 48 + q * 42, v = 320 - (q % 2) * 34; x.fillRect(u, v, 38, 430 - v); x.beginPath(); x.moveTo(u - 5, v); x.lineTo(u + 19, v - 38); x.lineTo(u + 43, v); x.fill(); x.fillStyle = a; x.fillRect(u + 13, v + 26, 12, 18); x.fillStyle = b; } }
    x.globalAlpha = 0.1; x.strokeStyle = "#000"; for (let q = 0; q < h; q += 3) { x.lineWidth = 1; x.beginPath(); x.moveTo(0, q); x.lineTo(w, q); x.stroke(); }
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
    f.cyl(0.38 * s, 0.38 * s, 0.03, "#2c2119", 0, 0.68 * s, 0, { m: "plain" }); for (let i = 0; i < 17; i++) { // long leaves that arch over and fall
      const a = i * 2.4, L = (0.75 + (i % 4) * 0.2) * s, g = new THREE.PlaneGeometry(0.24 * s, L, 2, 5).rotateX(-Math.PI / 2).translate(0, 0, L / 2), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const u = p.getZ(q) / L; p.setX(q, p.getX(q) * Math.sin(Math.min(1, u * 1.15 + 0.12) * 2.9)); p.setY(q, u * 0.62 * s - u * u * (0.75 + (i % 3) * 0.25) * s - Math.abs(p.getX(q)) * 0.35); } g.computeVertexNormals(); const back = g.clone(); back.index.array.reverse(); back.computeVertexNormals();
      for (const q of [g, back]) f.put(q, i % 3 ? LEAF : "#3f7a45", 0, (0.95 + (i % 6) * 0.13) * s, 0, { ry: a, top: LEAF2, m: "plain" });
    }
  },
  desk(f, w, d, top, leg = top, h = 1.25) { f.box(w, 0.12, d, top, 0, h, 0); for (const x of [-1, 1]) f.box(0.12, h, d - 0.2, leg, x * (w / 2 - 0.16), 0, 0); f.box(w - 0.4, 0.5, 0.06, leg, 0, h - 0.55, d / 2 - 0.12); },
  chair(f, c) { // upholstered task chair on a five-star base, backrest at -z
    const o = { m: "plain" }; for (let i = 0; i < 5; i++) { const a = i * 1.257; f.box(0.09, 0.06, 0.52, "#2c2e33", Math.sin(a) * 0.26, 0.1, Math.cos(a) * 0.26, { ...o, ry: a }); f.ball(0.06, "#1c1d20", Math.sin(a) * 0.5, 0.06, Math.cos(a) * 0.5, { ...o, seg: 8 }); } f.cyl(0.05, 0.06, 0.55, "#8d9096", 0, 0.14, 0, { ...o, seg: 10 });
    f.soft(1, 0.2, 0.96, c, 0, 0.68, 0, { ...o, r: 0.09 }); f.soft(0.92, 1.15, 0.16, c, 0, 1.02, -0.46, { ...o, r: 0.08, rx: -0.1 }); for (const e of [-1, 1]) { f.box(0.07, 0.36, 0.07, "#2c2e33", e * 0.53, 0.76, -0.05, o); f.soft(0.12, 0.07, 0.56, "#2c2e33", e * 0.53, 1.1, 0, { ...o, r: 0.03 }); }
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
  pendant(f, y, c, r = 0.55) { const o = { m: "plain", shade: 0 }; f.cyl(0.014, 0.014, H - y, "#6a5a40", 0, y, 0, { ...o, seg: 6 }); f.cyl(0.14, r * 1.05, r * 0.62, c, 0, y, 0, { ...o, seg: 28 }); f.cyl(r * 0.98, r * 0.98, 0.02, "#ffe9c4", 0, y - 0.012, 0, { seg: 28, glow: true }); f.cyl(0.09, 0.12, 0.12, "#a8813f", 0, y + r * 0.62, 0, { ...o, seg: 12 }); }, // spun-metal dome
  rug(f, w, d, c, edge) { // woven border, a lozenge field, and a fringe
    const o = { shade: 0, m: "plain" }; f.box(w, 0.03, d, edge, 0, 0.01, 0, o); f.box(w - 0.3, 0.03, d - 0.3, c, 0, 0.015, 0, o); f.box(w - 0.62, 0.03, d - 0.62, edge, 0, 0.02, 0, o); f.box(w - 0.74, 0.03, d - 0.74, c, 0, 0.025, 0, o);
    const n = Math.max(2, Math.round((w - 1.2) / 1.15)), m = Math.max(2, Math.round((d - 1.2) / 1.15)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = -(w - 1.2) / 2 + ((i + 0.5) * (w - 1.2)) / n, z = -(d - 1.2) / 2 + ((j + 0.5) * (d - 1.2)) / m; f.box(0.42, 0.03, 0.42, edge, x, 0.03, z, { ...o, ry: 0.785 }); f.box(0.2, 0.03, 0.2, c, x, 0.035, z, { ...o, ry: 0.785 }); }
    for (const e of [-1, 1]) for (let i = 0; i < w * 5; i++) f.box(0.035, 0.015, 0.17, "#d8ccb4", -w / 2 + (i + 0.5) / 5, 0.01, e * (d / 2 + 0.07), o);
  },
  round(f, r, h, top, leg = top) { f.cyl(r, r, 0.1, top, 0, h, 0, { seg: 24 }); f.cyl(0.09, 0.12, h, leg, 0, 0, 0, { seg: 8 }); f.cyl(r * 0.5, r * 0.55, 0.07, leg, 0, 0, 0, { seg: 18 }); },
  mug(f, y, c) { f.cyl(0.09, 0.08, 0.18, c, 0, y, 0, { seg: 10 }); f.cyl(0.075, 0.075, 0.01, "#6b4430", 0, y + 0.18, 0, { seg: 10, shade: 0 }); },
  candle(f, y, h = 0.4) { f.cyl(0.09, 0.1, h, "#efe4c8", 0, y, 0, { seg: 7 }); f.cyl(0.01, 0.06, 0.2, "#ffc24f", 0, y + h, 0, { seg: 5, glow: true, top: "#fff3c4" }); },
  potions(f, y, n, w) { const C = ["#8a5a34", "#6f7f5a", "#a8803e", "#5d7480", "#7a4a44", "#b59a62"]; for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n, c = C[(i * 5) % 6], r = 0.13 + (i % 3) * 0.035; if (i % 3) { f.ball(r, c, x, y + r, 0, { glow: true, seg: 8 }); f.cyl(0.05, 0.06, 0.2, "#dfe9e6", x, y + r * 1.8, 0, { seg: 6 }); } else { f.cyl(0.08, r, 0.36, c, x, y, 0, { seg: 7, glow: true }); f.cyl(0.05, 0.05, 0.12, "#dfe9e6", x, y + 0.36, 0, { seg: 6 }); } f.cyl(0.06, 0.05, 0.08, "#8a5f3c", x, y + (i % 3 ? r * 1.8 + 0.2 : 0.46), 0, { seg: 6 }); } },
  cauldron(f, c = "#7dffc8", s = 1) { f.ball(0.72 * s, "#2a2530", 0, 0.78 * s, 0, { sq: 0.85, seg: 14 }); f.cyl(0.66 * s, 0.6 * s, 0.2 * s, "#3a3444", 0, 1.22 * s, 0); f.cyl(0.56 * s, 0.56 * s, 0.03, c, 0, 1.41 * s, 0, { glow: true }); for (let i = 0; i < 4; i++) f.ball((0.08 + (i % 2) * 0.05) * s, c, Math.sin(i * 1.9) * 0.3 * s, (1.45 + i * 0.16) * s, Math.cos(i * 1.9) * 0.3 * s, { glow: true, seg: 7 }); for (let i = 0; i < 3; i++) f.box(0.12 * s, 0.4 * s, 0.12 * s, "#2a2530", Math.sin(i * 2.1) * 0.5 * s, 0, Math.cos(i * 2.1) * 0.5 * s); for (let i = 0; i < 5; i++) f.cyl(0.01, 0.12 * s, 0.4 * s, "#ff9d3c", Math.sin(i * 1.26) * 0.25 * s, 0.02, Math.cos(i * 1.26) * 0.25 * s, { glow: true, seg: 5 }); },
  hearth(f) { const S = "#e6ddd0", D = "#b7a996"; f.box(4.2, 3.2, 0.9, S, 0, 0, 0.4, { shade: 0.3 }); f.box(2.6, 2, 0.1, "#1a1420", 0, 0.1, 0.86, { shade: 0 }); f.tri(2.6, 0.8, 0.1, "#1a1420", 0, 2.1, 0.86, { shade: 0 }); f.box(4.7, 0.3, 1.2, D, 0, 3.2, 0.5); f.box(3, H - 3.5, 0.6, S, 0, 3.5, 0.25, { shade: 0.1 }); for (let i = 0; i < 3; i++) f.put(new THREE.CylinderGeometry(0.13, 0.13, 1.5, 7).rotateZ(Math.PI / 2), "#5a3a28", 0, 0.24 + i * 0.16, 1 + (i % 2) * 0.12, { ry: i * 0.3 - 0.3 }); for (let i = 0; i < 7; i++) f.cyl(0.01, 0.2 + (i % 3) * 0.06, 0.8 + ((i * 3) % 4) * 0.25, "#ff8a2f", -0.66 + i * 0.22, 0.4, 1, { seg: 6, glow: true, top: "#ffe08a" }); },
  papers(f, y) { f.box(0.5, 0.05, 0.66, "#fffdf6", 0, y, 0, { ry: 0.15, shade: 0 }); f.box(0.5, 0.03, 0.66, "#f3efe4", 0.05, y + 0.05, 0, { ry: -0.12, shade: 0 }); },
};

// ---------- the rooms ----------
// Each gets r: {g group, f floor frame, wall.{back,left,right} frames, pic(), solid(), screen(), staff()}
// ---------- corner pieces: each stands in a frame whose +z looks into the room ----------
const P0 = { m: "plain" }, OAK = { m: "oak" }, BRASS = "#b48a4a", INK = "#2b2d31";
const nook = {
  tree(f, c = "#d8d0c2") { f.cyl(0.62, 0.46, 0.95, c, 0, 0, 0, { ...P0, seg: 24 }); f.cyl(0.57, 0.57, 0.03, "#33271e", 0, 0.92, 0, { ...P0, seg: 20 }); for (const [x, z, h, t] of [[0, 0, 2.7, 0.05], [0.14, 0.08, 2.1, -0.2], [-0.15, 0.05, 2.3, 0.22]]) f.cyl(0.035, 0.055, h, "#6d5238", x, 0.9, z, { m: "bark", seg: 8, rz: t }); for (let i = 0; i < 46; i++) { const a = i * 2.4, y = 2.3 + (i / 46) * 1.9, q = 0.95 * Math.sin(((y - 1.9) / 2.5) * 3) + 0.12, g = new THREE.SphereGeometry(0.24, 8, 5).scale(0.62, 0.1, 1.15); f.put(g, i % 3 ? "#4c7f49" : "#3b6a3e", Math.sin(a) * q, y, Math.cos(a) * q, { ...P0, ry: a, rx: 0.55, top: "#7fae62" }); } },
  clock(f, c = "#6b4a32") { f.box(1.05, 0.5, 0.7, c, 0, 0, 0, OAK); f.box(0.78, 2.7, 0.55, c, 0, 0.5, 0, OAK); f.box(0.5, 1.9, 0.04, "#1d1a1a", 0, 0.85, 0.28, P0); f.cyl(0.17, 0.17, 0.04, BRASS, 0, 1.15, 0.33, { ...P0, rx: Math.PI / 2, seg: 24 }); f.box(0.03, 1.2, 0.02, BRASS, 0, 1.3, 0.32, P0); f.box(1.05, 1.05, 0.7, c, 0, 3.2, 0, OAK); f.cyl(0.4, 0.4, 0.04, "#f3ead8", 0, 3.72, 0.35, { ...P0, rx: Math.PI / 2, seg: 30 }); f.ring(0.41, 0.03, BRASS, 0, 3.72, 0.38, P0); f.box(0.035, 0.28, 0.02, INK, 0, 3.72, 0.41, { ...P0, rz: 0.5 }); f.box(0.03, 0.2, 0.02, INK, 0, 3.72, 0.41, { ...P0, rz: -1.9 }); f.box(1.2, 0.14, 0.85, c, 0, 4.25, 0, OAK); },
  plinth(f, c, piece) { f.box(1.05, 0.14, 1.05, c, 0, 0, 0, P0); f.box(0.84, 1.45, 0.84, c, 0, 0.14, 0, P0); f.box(1, 0.1, 1, c, 0, 1.59, 0, P0); piece(f.sub(0, 1.69, 0)); },
  coats(f, cs) { f.cyl(0.42, 0.48, 0.1, "#4a3426", 0, 0, 0, { ...OAK, seg: 20 }); f.cyl(0.05, 0.065, 3.3, "#5a4030", 0, 0.1, 0, { ...OAK, seg: 12 }); f.ball(0.09, BRASS, 0, 3.45, 0, { ...P0, seg: 12 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; f.cyl(0.02, 0.03, 0.42, "#5a4030", Math.sin(a) * 0.05, 3, Math.cos(a) * 0.05, { ...OAK, seg: 7, rx: Math.cos(a) * 0.95, rz: -Math.sin(a) * 0.95 }); } cs.forEach((k, i) => { const a = i * 1.257 + 0.1, g = new THREE.CylinderGeometry(0.1, 0.36, 1.75, 18, 5), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const v = Math.atan2(p.getX(q), p.getZ(q)), n = 1 + Math.sin(v * 7) * 0.09 * (0.9 - p.getY(q)); p.setX(q, p.getX(q) * n); p.setZ(q, p.getZ(q) * n * 0.6); } g.computeVertexNormals(); f.put(g, k, Math.sin(a) * 0.4, 2.2, Math.cos(a) * 0.4, { ...P0, ry: a }); }); },
  cabinet(f, c, fill) { f.box(1.9, 0.9, 0.8, c, 0, 0, 0, OAK); for (const e of [-1, 1]) { f.box(0.86, 0.68, 0.03, c, e * 0.45, 0.12, 0.41, OAK); f.ball(0.035, BRASS, e * 0.09, 0.5, 0.45, { ...P0, seg: 8 }); } f.box(1.9, 3, 0.06, c, 0, 0.9, -0.37, OAK); for (const e of [-0.92, 0.92]) f.box(0.07, 3, 0.74, c, e, 0.9, 0, OAK); for (let q = 0; q < 4; q++) f.box(1.8, 0.06, 0.7, c, 0, 0.92 + q * 0.95, 0, OAK); f.box(2.05, 0.14, 0.92, c, 0, 3.9, 0, OAK); f.box(1.7, 0.03, 0.05, "#ffe6bd", 0, 3.72, 0.28, { glow: true }); for (let q = 0; q < 3; q++) for (let i = 0; i < 4; i++) fill(f.sub(-0.63 + i * 0.42, 0.98 + q * 0.95, 0.03), q * 4 + i); },
  reading(f, c) { fur.seat(f.sub(0.1, 0, 0.35), c, "#5a4030"); const l = f.sub(-0.95, 0, -0.25); l.cyl(0.28, 0.32, 0.06, INK, 0, 0, 0, { ...P0, seg: 20 }); l.cyl(0.025, 0.03, 3, BRASS, 0, 0.06, 0, { ...P0, seg: 8 }); l.cyl(0.26, 0.44, 0.46, "#f6e2ba", 0, 2.85, 0, { glow: true, seg: 24, top: "#fff2d6" }); },
  stack(f, cs) { cs.forEach((k, i) => { const w = 1.15 - i * 0.2, y = [0, 1, 1.85, 2.5][i], b = f.sub((i % 2) * 0.12 - 0.05, y, 0, i * 0.35); b.box(w, w * 0.86, w, k, 0, 0, 0, P0); b.box(w + 0.015, w * 0.87, 0.13, "#efe4cf", 0, 0, 0, P0); }); },
  bust(f) { const c = "#e9e4da"; f.cyl(0.13, 0.24, 0.16, c, 0, 0, 0, { ...P0, seg: 18 }); f.put(new THREE.SphereGeometry(0.36, 20, 12, 0, 6.3, 0, 1.6).scale(1.1, 0.72, 0.62), c, 0, 0.16, 0, P0); f.cyl(0.11, 0.14, 0.24, c, 0, 0.38, 0, { ...P0, seg: 14 }); f.ball(0.2, c, 0, 0.77, 0.02, { ...P0, seg: 20, sq: 1.25 }); },
  vase(f, c, stems) { f.put(new THREE.LatheGeometry([[0.01, 0], [0.2, 0.01], [0.32, 0.25], [0.29, 0.5], [0.13, 0.72], [0.17, 0.82]].map(([x, y]) => new THREE.Vector2(x, y)), 26), c, 0, 0, 0, P0); for (let i = 0; i < 11; i++) { const a = i * 2.4, t = 0.12 + (i % 4) * 0.1, h = 0.85 + (i % 3) * 0.2; f.cyl(0.008, 0.012, h, "#7d8a5c", 0, 0.7, 0, { ...P0, seg: 4, rx: Math.cos(a) * t, rz: -Math.sin(a) * t }); f.ball(0.085, stems[i % stems.length], Math.sin(a) * Math.sin(t) * h, 0.7 + Math.cos(t) * h, Math.cos(a) * Math.sin(t) * h, { ...P0, seg: 9, sq: 0.75 }); } },
  mannequin(f, c, trim) { f.cyl(0.34, 0.4, 0.07, INK, 0, 0, 0, { ...P0, seg: 22 }); f.cyl(0.035, 0.035, 1.25, BRASS, 0, 0.07, 0, { ...P0, seg: 10 }); f.put(new THREE.LatheGeometry([[0.01, 0], [0.34, 0.02], [0.37, 0.25], [0.24, 0.72], [0.34, 1.12], [0.35, 1.3], [0.12, 1.5], [0.1, 1.72], [0.01, 1.76]].map(([x, y]) => new THREE.Vector2(x, y)), 26).scale(1.1, 1, 0.75), c, 0, 1.25, 0, P0); f.put(new THREE.CylinderGeometry(0.3, 0.72, 1.05, 30, 1, true), trim, 0, 1.42, 0, P0); f.put(new THREE.TorusGeometry(0.2, 0.045, 8, 24).scale(1.1, 0.8, 1), trim, 0, 2.75, 0, { ...P0, rx: Math.PI / 2 }); },
  easel(f, c, draw) { for (const e of [-1, 1]) f.box(0.08, 3.1, 0.08, "#a87c50", e * 0.42, 0, 0.1, { ...OAK, rz: e * 0.11, rx: -0.1 }); f.box(0.08, 3, 0.08, "#a87c50", 0, 0, -0.55, { ...OAK, rx: 0.16 }); f.box(1.25, 0.07, 0.18, "#a87c50", 0, 1.12, 0.12, OAK); const b = f.sub(0, 1.2, 0.02); b.box(1.45, 1.7, 0.06, c, 0, 0, 0, { ...P0, rx: -0.1 }); draw(b); },
  cooler(f) { f.box(0.62, 1.7, 0.6, "#f1f3f5", 0, 0, 0, P0); f.box(0.44, 0.34, 0.04, "#33383d", 0, 1.1, 0.3, P0); for (const [x, k] of [[-0.1, "#4f8fd0"], [0.1, "#d0594f"]]) f.box(0.07, 0.08, 0.1, k, x, 1.36, 0.34, P0); f.cyl(0.24, 0.27, 0.72, "#a8d4ee", 0, 1.76, 0, { ...P0, seg: 24, top: "#d4ecf8" }); f.cyl(0.1, 0.1, 0.1, "#a8d4ee", 0, 1.68, 0, { ...P0, seg: 14 }); f.cyl(0.07, 0.055, 0.5, "#ffffff", 0.42, 1.1, 0.1, { ...P0, seg: 12 }); },
  skeleton(f) { const c = "#efe7d4"; f.cyl(0.4, 0.44, 0.06, INK, 0, 0, 0, { ...P0, seg: 22 }); f.cyl(0.02, 0.02, 3.1, "#9aa0a6", 0, 0.05, -0.16, { ...P0, seg: 8 }); for (let i = 0; i < 13; i++) f.ball(0.055, c, 0, 1.62 + i * 0.085, -0.02, { ...P0, seg: 8, sq: 0.6 }); for (let i = 0; i < 7; i++) f.put(new THREE.TorusGeometry(0.2 + Math.sin((i / 6) * 2.6) * 0.06, 0.017, 6, 22).scale(1.12, 0.78, 1), c, 0, 2.04 + i * 0.085, 0.05, { ...P0, rx: Math.PI / 2 + 0.2 }); f.ball(0.19, c, 0, 2.98, 0.02, { ...P0, seg: 18, sq: 1.1 }); f.box(0.2, 0.11, 0.18, c, 0, 2.74, 0.08, P0); for (const e of [-1, 1]) { f.ball(0.048, "#1d1a18", e * 0.075, 2.97, 0.17, { ...P0, seg: 8 }); f.put(new THREE.TorusGeometry(0.12, 0.04, 6, 14).scale(1, 1.15, 0.5), c, e * 0.13, 1.55, 0, { ...P0, ry: e * 0.4 }); f.box(0.3, 0.035, 0.05, c, e * 0.17, 2.6, 0.02, P0); f.cyl(0.028, 0.028, 0.58, c, e * 0.33, 2.02, 0, { ...P0, seg: 8 }); f.cyl(0.024, 0.024, 0.52, c, e * 0.35, 1.46, 0.03, { ...P0, seg: 8 }); f.cyl(0.036, 0.036, 0.72, c, e * 0.14, 0.8, 0, { ...P0, seg: 8 }); f.cyl(0.03, 0.03, 0.62, c, e * 0.14, 0.17, 0, { ...P0, seg: 8 }); f.ball(0.05, c, e * 0.14, 0.8, 0.01, { ...P0, seg: 8 }); f.box(0.09, 0.05, 0.26, c, e * 0.14, 0.09, 0.07, P0); } },
  safe(f) { f.box(1.3, 1.6, 1.15, "#3c4a4f", 0, 0.08, 0, P0); f.box(1.08, 1.36, 0.05, "#4c5c62", 0, 0.2, 0.59, P0); f.cyl(0.2, 0.2, 0.07, BRASS, 0.05, 0.98, 0.62, { ...P0, rx: Math.PI / 2, seg: 24 }); for (let i = 0; i < 3; i++) f.box(0.6, 0.04, 0.04, BRASS, 0.05, 0.98, 0.7, { ...P0, rz: i * 1.047 }); for (let i = 0; i < 3; i++) f.box(0.8 - i * 0.06, 0.13, 0.55, ["#7a3a34", "#2f5560", "#b48a52"][i], 0, 1.68 + i * 0.13, 0, { ...P0, ry: i * 0.12 }); f.sub(0.15, 2.07, 0).cyl(0.16, 0.2, 0.05, BRASS, 0, 0, 0, { ...P0, seg: 18 }); },
  barrels(f) { for (const [x, y, z, ly] of [[-0.42, 0, 0.1, 0], [0.48, 0, 0, 0], [0.02, 1.12, 0, 1]]) { const g = f.sub(x, y, z), W_ = "#7a5638"; g.put(new THREE.LatheGeometry([[0.36, 0], [0.45, 0.3], [0.47, 0.55], [0.45, 0.8], [0.36, 1.1]].map(([a, b]) => new THREE.Vector2(a, b)), 22), W_, 0, 0, 0, { m: "wood" }); g.cyl(0.35, 0.35, 0.04, shadeHex(W_, 0.8), 0, 1.06, 0, { m: "wood", seg: 22 }); for (const [h, q] of [[0.16, 0.42], [0.5, 0.48], [0.88, 0.43]]) g.cyl(q, q, 0.06, "#3a3632", 0, h, 0, { ...P0, seg: 22 }); } f.cyl(0.03, 0.03, 0.2, BRASS, -0.42, 0.3, 0.6, { ...P0, rx: Math.PI / 2, seg: 8 }); },
  harp(f) { const c = "#8a6238"; f.box(0.9, 0.16, 0.6, c, 0, 0, 0, OAK); f.box(0.2, 2.5, 0.34, c, -0.34, 0.1, 0, { ...OAK, rz: -0.28 }); f.cyl(0.07, 0.09, 2.7, BRASS, 0.42, 0.14, 0, { ...P0, seg: 14 }); for (let q = 0; q < 8; q++) { const t = q / 7; f.ball(0.12, c, -0.0 + t * 0.44 + (t < 0.5 ? 0 : 0), 2.52 + Math.sin(t * 3.14) * 0.2 + t * 0.25, 0, { ...OAK, seg: 10 }); } for (let q = 0; q < 13; q++) { const t = q / 12, x = -0.12 + t * 0.48; f.cyl(0.006, 0.006, 0.55 + t * 1.9, "#efe2bd", x, 2.5 + t * 0.2 - (0.55 + t * 1.9), 0, { ...P0, seg: 4 }); } nook.stool(f.sub(-0.1, 0, 0.95)); },
  stool(f) { f.cyl(0.34, 0.34, 0.1, "#6d4c33", 0, 0.72, 0, { ...OAK, seg: 18 }); for (let q = 0; q < 3; q++) f.cyl(0.04, 0.05, 0.74, "#5a3d28", Math.sin(q * 2.1) * 0.2, 0, Math.cos(q * 2.1) * 0.2, { ...OAK, seg: 7 }); },
  globe(f) { for (let i = 0; i < 3; i++) f.cyl(0.035, 0.05, 1.15, "#5a4030", Math.sin(i * 2.1) * 0.3, 0, Math.cos(i * 2.1) * 0.3, { ...OAK, seg: 8, rx: -Math.cos(i * 2.1) * 0.2, rz: Math.sin(i * 2.1) * 0.2 }); f.ring(0.72, 0.05, "#6b4a32", 0, 1.5, 0, { ...OAK, rx: Math.PI / 2 }); f.ball(0.6, "#7fa3ad", 0, 1.5, 0, { ...P0, seg: 28, top: "#a4c0c4" }); f.put(new THREE.TorusGeometry(0.66, 0.022, 6, 36), BRASS, 0, 1.5, 0, { ...P0, rz: 0.4 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, v = 0.7 + (i % 4) * 0.45; f.ball(0.17, "#b9a873", Math.sin(a) * Math.sin(v) * 0.47, 1.5 + Math.cos(v) * 0.47, Math.cos(a) * Math.sin(v) * 0.47, { ...P0, seg: 9 }); } },
  tower(f) { f.box(1.5, 0.5, 1.5, "#5a3d2a", 0, 0, 0, OAK); [[-0.32, 0.2, 2.3], [0.3, -0.2, 3.1], [0.25, 0.42, 1.4]].forEach(([x, z, h]) => { f.box(0.5, h, 0.5, "#efe6d6", x, 0.5, z, P0); for (let q = 0; q < h * 4 - 1; q++) f.box(0.52, 0.09, 0.42, "#8fb0c0", x, 0.62 + q * 0.25, z, P0); f.box(0.56, 0.06, 0.56, BRASS, x, 0.5 + h, z, P0); }); },
};
const bottle = (cs) => (g, i) => { const c = cs[i % cs.length]; if (i % 3 === 2) { g.box(0.26, 0.3, 0.26, c, 0, 0, 0, P0); g.box(0.28, 0.07, 0.28, "#f3ecdf", 0, 0.3, 0, P0); } else { g.cyl(0.11, 0.12, 0.36 + (i % 2) * 0.12, c, 0, 0, 0, { ...P0, seg: 14 }); g.cyl(0.05, 0.05, 0.12, "#e9e1d2", 0, 0.36 + (i % 2) * 0.12, 0, { ...P0, seg: 10 }); } };
const gems = ["#cfe4ff", "#ffd0e4", "#c9f5e2", "#ffe6a8"], jewels = (g, i) => { g.cyl(0.13, 0.15, 0.1, "#3a2f4a", 0, 0, 0, { ...P0, seg: 16 }); if (i % 2) g.ring(0.1, 0.02, BRASS, 0, 0.23, 0, P0); g.put(new THREE.OctahedronGeometry(i % 2 ? 0.06 : 0.12), gems[i % 4], 0, i % 2 ? 0.37 : 0.26, 0, { glow: true }); };
const shelfBooks = (cs) => (g, i) => { for (let q = 0; q < 5; q++) g.box(0.07, 0.5 + ((i * 3 + q * 5) % 4) * 0.06, 0.4, cs[(i + q * 2) % cs.length], -0.16 + q * 0.078, 0, 0, P0); };
// back left, back right, front left, front right
const CORNERS = {
  thecraftings: [(f) => nook.mannequin(f, "#d8c4a4", "#66755a"), (f) => nook.tree(f, "#c8683f"), (f) => nook.easel(f, "#f6efe2", (b) => { for (const [x, y, w, h, c] of [[-0.4, 1, 0.5, 0.5, "#c8683f"], [0.25, 1.1, 0.6, 0.4, "#7e9160"], [-0.3, 0.3, 0.7, 0.5, "#e2b659"], [0.42, 0.35, 0.4, 0.6, "#33506b"]]) b.box(w, h, 0.03, c, x, y, 0.05 - y * 0.1, { ...P0, rx: -0.1 }); }), (f) => nook.reading(f, "#7e9160")],
  maison3: [(f) => nook.plinth(f, "#f3ebe8", (g) => nook.vase(g, "#cfa763", ["#e6a4b4", "#f7e6e0", "#c97f98"])), (f) => nook.mannequin(f, "#f0e2dc", "#6a4560"), (f) => nook.coats(f, ["#6a4560", "#d9b8b4", "#2f2a35"]), (f) => nook.plinth(f, "#f3ebe8", nook.bust)],
  razlot: [(f) => nook.safe(f), (f) => nook.clock(f), (f) => nook.globe(f), (f) => nook.cabinet(f, "#7a5638", shelfBooks(["#24545d", "#7a3a34", "#b48a52", "#e4dccb"]))],
  medivoyage: [(f) => nook.skeleton(f), (f) => nook.tree(f, "#f3f6f5"), (f) => nook.cabinet(f, "#e9f1ee", bottle(["#7fb8aa", "#d8e6e0", "#e0a090", "#8fb4d0"])), (f) => nook.cooler(f)],
  treasure: [(f) => nook.plinth(f, "#f1e7d8", nook.bust), (f) => nook.tower(f), (f) => nook.clock(f, "#5a3426"), (f) => nook.plinth(f, "#f1e7d8", (g) => nook.vase(g, "#7a2e3a", ["#f3d9b8", "#d9606c", "#f7efe2"]))],
  zoomedo: [(f) => nook.cooler(f), (f) => nook.skeleton(f), (f) => nook.tree(f, "#2f57b4"), (f) => nook.cabinet(f, "#e7edf7", bottle(["#7fa0e0", "#ffffff", "#a8c4ee", "#e08f8f"]))],
  curiocity: [(f) => nook.globe(f), (f) => nook.stack(f, ["#c23f7c", "#d98a35", "#2f6a78", "#5a4a94"]), (f) => nook.coats(f, ["#c23f7c", "#2f6a78", "#d98a35"]), (f) => nook.reading(f, "#2f6a78")],
  piko: [(f) => nook.cabinet(f, "#3a3348", jewels), (f) => nook.plinth(f, "#efecf4", (g) => { g.cyl(0.16, 0.24, 0.12, BRASS, 0, 0, 0, { ...P0, seg: 20 }); g.put(new THREE.OctahedronGeometry(0.42).scale(1, 1.25, 1), "#d8ecff", 0, 0.66, 0, { glow: true, top: "#ffffff" }); }), (f) => nook.mannequin(f, "#e6dfee", "#322c40"), (f) => nook.plinth(f, "#efecf4", (g) => nook.vase(g, "#322c40", ["#f6f1fa", "#c3b7d4"]))],
  hq: [(f) => nook.barrels(f), (f) => nook.harp(f), (f) => nook.barrels(f), (f) => nook.tree(f, "#7a6a55")],
  wands: [(f) => nook.stack(f, ["#7a5a3c", "#5f4a38", "#8a6a48"]), (f) => nook.clock(f, "#3d291c"), (f) => nook.coats(f, ["#4a3a2e", "#5a6a5c"]), (f) => nook.globe(f)],
  boat: [(f) => nook.coats(f, ["#5a5244", "#7a5a3c", "#46524a"]), (f) => nook.stack(f, ["#7a5f42", "#6a5238", "#8a7050"]), (f) => nook.globe(f), (f) => nook.stack(f, ["#6a5238", "#8a7050"])],
};
const THEMES = {
  thecraftings: {
    wall: "#e9e0d0", accentWall: "#66755a", ceil: "#f3ede2", trim: "#c9a77c", bg: "#1d1826", back: "slats", lamp: "drum", shade: "#efe3cc",
    lay: "herringbone", boards: "#b8895a", light: "#fff0da", bright: 1.45,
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
      r.staff("Rogue", 2.9, -4.9, -0.35, "#c9e0a8");
    },
  },
  maison3: {
    wall: "#eee3e0", accentWall: "#6a4560", ceil: "#f6f0ee", trim: "#cfa763", bg: "#1d1826", back: "arches", lamp: "globe",
    floor: () => floors.marble("#f1ebe7", "#e4d8d3", "#c9b3ab"), light: "#fff2e6", bright: 1.45,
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
    wall: "#dde3e1", accentWall: "#24545d", ceil: "#f1f3f1", trim: "#b48a52", bg: "#1d1826", back: "grid", lamp: "bar",
    lay: "herringbone", boards: "#94704e", light: "#fff4e2", bright: 1.45,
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
    wall: "#eff5f2", accentWall: "#3f8a7e", ceil: "#fafcfb", trim: "#8ec4b7", bg: "#1d1826", back: "tile", lamp: "none",
    floor: () => floors.tiles("#e8efec", "#cddbd6", 3), light: "#f6fffb", bright: 1.2,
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
    wall: "#f0e6d8", accentWall: "#7a2e3a", ceil: "#f8f1e6", trim: "#cda45a", bg: "#1d1826", back: "arches", lamp: "none",
    floor: () => floors.marble("#f3eadd", "#dcc7ae", "#bfa386"), light: "#ffeed4", bright: 1.3,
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
    wall: "#eef2f9", accentWall: "#2f57b4", ceil: "#fafbfe", trim: "#a9bfe4", bg: "#1d1826", back: "grid", lamp: "none",
    floor: () => floors.tiles("#e6ebf3", "#cbd5e6", 3), light: "#f8faff", bright: 1.2,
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
      r.staff("Rogue", 2.7, -4.9, -0.3, "#b9cdfb");
    },
  },
  curiocity: { // books, parcels and a desk worth sitting at
    wall: "#f1e3d2", accentWall: "#7c3658", ceil: "#f8f0e4", trim: "#d98a35", bg: "#1d1826", back: "slats", lamp: "drum", shade: "#f0b765",
    lay: "boards", boards: "#c79a68", light: "#fff0da", bright: 1.45,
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
    wall: "#ebe8f0", accentWall: "#322c40", ceil: "#f7f5fa", trim: "#c3b7d4", bg: "#1d1826", back: "arches", lamp: "globe",
    floor: () => floors.marble("#f5f3f8", "#d9d5e2", "#b9b2c8"), light: "#fbf6ff", bright: 1.2,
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
  wands: { // a wand turner's workshop: timber coming in one side, wands going out the other
    wall: "#6f6250", accentWall: "#3c4a48", ceil: "#3a2d26", trim: "#5a3d28", bg: "#17131a", planks: "#7a5a40", light: "#ffd9a4", shade: "#7a4a2a", bright: 2.7,
    build(r) {
      const { f, wall } = r, B = wall.back, L = wall.left, R = wall.right, WD = "#6b4a32", DK = "#3d291c", BR = "#a8813f", WOODS = ["#7a4a30", "#4c5a66", "#9a6a44", "#33291f", "#a88a5c", "#6d4438"];
      // round window over the bench, hills and moon beyond
      B.cyl(1.95, 1.95, 0.06, DK, 0, 4.1, 0.06, { rx: Math.PI / 2, seg: 40 }); r.wallPic(B, art.skyline(), 3.1, 3.1, 0, 4.1, 0.2, false); for (let i = 0; i < 28; i++) B.box(0.62, 0.42, 0.26, i % 2 ? WD : DK, Math.sin(i * 0.2244) * 1.83, 4.1 - 0.21 + Math.cos(i * 0.2244) * 1.83, 0.2, { rz: -i * 0.2244, shade: 0 }); B.box(0.08, 3.2, 0.1, DK, 0, 2.5, 0.26); B.box(3.2, 0.08, 0.1, DK, 0, 4.06, 0.26);
      // drying racks: long blanks leaning in rows, sorted by timber
      for (const e of [-1, 1]) { const x = e * 6.6; for (const y of [2.15, 4.9]) B.box(6.2, 0.14, 0.5, DK, x, y, 0.32); for (let i = 0; i < 30; i++) B.cyl(0.035 + (i % 3) * 0.008, 0.05, 2.5 + ((i * 7) % 5) * 0.1, WOODS[Math.floor(i / 5) % 6], x - 2.9 + i * 0.2, 2.3, 0.34 + (i % 2) * 0.1, { seg: 7, m: "wood", rz: Math.sin(i * 2.3) * 0.02 }); }
      // the turning bench: lathe, half-made wand, curls of shavings
      const b = f.sub(0, 0, -6.7); b.box(6.4, 0.22, 1.7, WD, 0, 1.3, 0); for (const x of [-2.9, 2.9]) for (const z of [-0.6, 0.6]) b.box(0.28, 1.3, 0.28, DK, x, 0, z); b.box(6, 0.12, 1.3, DK, 0, 0.35, 0); b.box(3, 0.16, 0.3, "#3a3d42", 0.2, 1.52, 0); for (const x of [-1.2, 1.6]) { b.box(0.34, 0.6, 0.4, "#3a3d42", x, 1.6, 0); b.cyl(0.07, 0.07, 0.3, BR, x + (x < 0 ? 0.3 : -0.3), 1.98, 0, { rz: Math.PI / 2, m: "plain" }); } b.cyl(0.035, 0.05, 2.1, WOODS[2], 1.25, 2.0, 0, { rz: Math.PI / 2, seg: 10, m: "wood" }); b.cyl(0.42, 0.42, 0.07, DK, -1.45, 2.04, 0, { rz: Math.PI / 2, seg: 22 });
      for (let i = 0; i < 46; i++) { const a = i * 2.4, q = Math.sqrt(i / 46); f.ring(0.07 + (i % 3) * 0.02, 0.014, i % 2 ? "#c9a06a" : "#b98a58", Math.sin(a) * q * 1.9 + 0.4, 0.09 + (i % 4) * 0.02, -5.3 + Math.cos(a) * q * 0.7, { rx: 1.3 + (i % 5) * 0.2, ry: a }); } for (let i = 0; i < 5; i++) { b.box(0.05, 0.05, 0.75, ["#8a8a90", BR][i % 2], 2 + i * 0.17, 1.53, 0.1); b.box(0.08, 0.08, 0.3, WOODS[i], 2 + i * 0.17, 1.52, 0.56); } r.solid(0, -6.7, 3.3, 1);
      // seed-drawer cabinets with brass knobs
      for (const [w, x] of [[L, -4.6], [R, 4.6]]) { w.box(6.4, 5, 0.9, DK, x, 0, 0.48); for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) { const u = x - 2.8 + i * 0.7, v = 0.35 + j * 0.56; w.box(0.62, 0.48, 0.06, shadeHex(WD, 0.86 + ((i * 5 + j * 3) % 7) * 0.05), u, v, 0.95, { shade: 0.08 }); w.ball(0.045, BR, u, v + 0.2, 1.01, { seg: 7, m: "plain" }); w.box(0.24, 0.09, 0.02, "#d8c9a4", u, v + 0.32, 0.985, { shade: 0, m: "plain" }); } } r.solid(-10.9, 4.6, 1, 3.3); r.solid(10.9, 4.6, 1, 3.3);
      // hearts under glass, on a long counter
      const c = f.sub(-6.8, 0, -1.4, 0.25); c.box(5, 1.35, 1.2, WD, 0, 0, 0); c.box(5.2, 0.12, 1.4, DK, 0, 1.35, 0); for (let i = 0; i < 4; i++) c.box(1.1, 0.95, 0.05, shadeHex(WD, 1.12), -1.85 + i * 1.23, 0.2, 0.61); const glass = new THREE.MeshPhysicalMaterial({ color: "#dfeef4", transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false });
      ["#ff9a52", "#cfd8e0", "#ffb84a", "#8fa3b0"].forEach((k, i) => { const x = -1.8 + i * 1.2, h = new THREE.Vector3(x, 1.5, 0).applyMatrix4(c.m); c.cyl(0.36, 0.4, 0.09, DK, x, 1.47, 0, { seg: 20 }); if (i === 0) for (let q = 0; q < 5; q++) c.put(new THREE.ConeGeometry(0.06, 0.55 - q * 0.05, 4).rotateZ(Math.sin(q * 2) * 0.5), k, x + Math.sin(q * 1.3) * 0.08, 1.82, Math.cos(q * 1.3) * 0.08, { glow: true }); if (i === 1) for (let q = 0; q < 4; q++) c.ring(0.2 - q * 0.035, 0.018, k, x, 1.68 + q * 0.09, 0, { rx: Math.PI / 2 + 0.2, m: "plain" }); if (i === 2) c.ball(0.17, k, x, 1.78, 0, { glow: true, seg: 14, top: "#ffe0a0" }); if (i === 3) c.put(new THREE.OctahedronGeometry(0.24).scale(0.6, 1.1, 0.25), k, x, 1.82, 0, { m: "stone", rz: 0.2 });
        const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.42, 6, 20), glass); m.position.copy(h).y += 0.42; m.renderOrder = 3; r.add(m); }); r.solid(-6.8, -1.4, 2.7, 1.2);
      // where wands are tried: a scorched target and a row of candles to aim at
      const t = f.sub(8.2, 0, -3.4, -0.75); for (const e of [-1, 1]) t.box(0.14, 3.2, 0.14, DK, e * 0.9, 0, -0.1, { rz: e * -0.08 }); [["#8d7a5a", 1.15], ["#5a3a34", 0.88], ["#b9a87e", 0.6], ["#3a2a26", 0.3]].forEach(([k, q], i) => t.cyl(q, q, 0.12, k, 0, 2.2, 0.02 + i * 0.05, { rx: Math.PI / 2, seg: 30 })); for (const [x, y, q] of [[0.5, 2.5, 0.2], [-0.3, 1.8, 0.15], [0.12, 2.24, 0.12]]) t.cyl(q, q * 0.6, 0.03, "#120d0b", x, y, 0.3, { rx: Math.PI / 2, seg: 9 }); r.solid(8.2, -3.4, 1.1, 0.9);
      const d = f.sub(5.9, 0, 1.8, -0.35); fur.desk(d, 3.4, 1.4, WD, DK); for (let i = 0; i < 6; i++) { d.box(0.18, 0.05, 1.05, "#4a2430", -1.3 + i * 0.5, 1.37, 0); d.cyl(0.014, 0.026, 0.86, WOODS[i], -1.3 + i * 0.5, 1.46, 0.43, { rx: -Math.PI / 2, seg: 8, m: "wood" }); } r.solid(5.9, 1.8, 1.8, 0.95);
      fur.rug(f.sub(0, 0, 0.6), 6, 4.6, "#6b3f34", "#2e3f42"); fur.seat(f.sub(-3.6, 0, 4.2, 2.6), "#5a6a5c", DK); r.solid(-3.6, 4.2, 0.8, 0.8);
      for (let i = 0; i < 12; i++) f.cyl(0.02, 0.05, 1.5, WOODS[i % 6], -8.5 + (i % 6) * 0.35, 5.5, 1 + (i % 4) * 0.4, { rz: 0.3 * Math.sin(i * 2), rx: 0.3 * Math.cos(i * 3), seg: 5 });
      r.staff("Mage", 1.9, -4.6, -0.2, "#4d5a55", "#8a5a34");
    },
  },
  boat: { // life under an upturned hull, shared with whatever needed looking after
    wall: "#5f564b", accentWall: "#544a40", ceil: "#33291f", trim: "#6a4c32", bg: "#15120f", planks: "#75604a", light: "#ffcf96", shade: "#4a4038", bright: 2.7, lamps: [[-4.6, 4.3, 1.5], [4.4, 4.4, -1.6], [6.8, 4.2, 4.2]],
    build(r) {
      const { f, wall } = r, B = wall.back, L = wall.left, R = wall.right, WD = "#6b4f38", DK = "#38291d", IR = "#2a2b2f", W1 = "#9a8872", W2 = "#7a6a58";
      // the hull: ribs sweeping up to a keel, planking between them
      for (let i = 0; i < 9; i++) { const z = -8 + i * 2; for (const e of [-1, 1]) for (let q = 0; q < 7; q++) { const a = (q / 7) * 1.5, b = ((q + 1) / 7) * 1.5, x0 = Math.cos(a) * 11.1, y0 = 1.2 + Math.sin(a) * 5.9, x1 = Math.cos(b) * 11.1, y1 = 1.2 + Math.sin(b) * 5.9, l = Math.hypot(x1 - x0, y1 - y0); f.put(new THREE.BoxGeometry(l + 0.12, 0.34, 0.3), WD, (e * (x0 + x1)) / 2, (y0 + y1) / 2, z, { rz: e * Math.atan2(y1 - y0, x1 - x0), m: "wood", shade: 0 }); } } f.box(0.6, 0.5, D, DK, 0, 6.75, 0);
      for (const w of [L, R]) for (const x of [-4.4, 0, 4.4]) { w.cyl(1.02, 1.02, 0.06, "#8a6a3a", x, 3.5, 0.08, { rx: Math.PI / 2, seg: 28, m: "plain" }); r.wallPic(w, art.skyline(), 1.5, 1.5, x, 3.5, 0.22, false); w.ring(0.9, 0.16, "#8a6a3a", x, 3.5, 0.24, { m: "plain" }); }
      // iron stove, kettle and a drying line
      const s = f.sub(-6.6, 0, -6.6, 0.45); s.cyl(0.85, 0.95, 1.7, IR, 0, 0.35, 0, { seg: 18, m: "plain" }); s.cyl(1, 1, 0.12, IR, 0, 2.05, 0, { seg: 18, m: "plain" }); s.box(0.8, 0.7, 0.1, "#ff8a3a", 0, 0.8, 0.9, { glow: true, top: "#ffcf70" }); for (let q = 0; q < 4; q++) s.box(0.05, 0.74, 0.06, IR, -0.3 + q * 0.2, 0.78, 0.97, { m: "plain" }); for (let q = 0; q < 4; q++) s.cyl(0.07, 0.05, 0.4, IR, Math.sin(q * 1.57 + 0.78) * 0.7, 0, Math.cos(q * 1.57 + 0.78) * 0.7, { seg: 6, m: "plain" }); s.cyl(0.22, 0.22, 4.6, IR, 0, 2.1, -0.4, { seg: 12, m: "plain" }); s.ball(0.36, "#5f6e74", 0.3, 2.42, 0.25, { seg: 14, m: "plain" }); s.ring(0.26, 0.03, IR, 0.3, 2.7, 0.25, { m: "plain" }); s.cyl(0.04, 0.09, 0.4, "#5f6e74", 0.72, 2.4, 0.25, { rz: -0.8, seg: 7, m: "plain" }); r.solid(-6.6, -6.6, 1.3, 1.3);
      f.box(4.6, 0.12, 3.4, "#7a736a", -6.5, 0.0, -6.4, { m: "stone", shade: 0 }); f.cyl(0.02, 0.02, 7.6, "#b9a37a", -1.6, 5.1, -7.2, { rz: Math.PI / 2, seg: 4 }); [["#8a5a44", 0.9, 1.1], ["#c9bda2", 0.45, 0.8], ["#5a6a5c", 1.1, 1.3], ["#c9bda2", 0.45, 0.8]].forEach(([k, w, h], i) => f.box(w, h, 0.05, k, -8.4 + i * 1.5, 5.05 - h, -7.2, { m: "plain" }));
      // a woolly calf asleep in the straw, nose on hooves
      for (let i = 0; i < 260; i++) { const a = i * 2.4, q = Math.sqrt(i / 260); f.box(0.035, 0.03, 0.75, i % 3 ? "#c9a85c" : "#a88a48", 6.3 + Math.sin(a) * q * 2.7, 0.05 + (1 - q) * 0.22 + (i % 4) * 0.02, 0.8 + Math.cos(a) * q * 2.1, { ry: a * 1.7, rx: Math.sin(i) * 0.2, m: "plain", shade: 0 }); }
      const c = f.sub(6.3, 0.2, 0.8, -0.9); c.ball(1.25, W2, 0, 0.75, 0, { sq: 0.72, seg: 20, top: W1, m: "plain" }); for (let i = 0; i < 230; i++) { const a = i * 2.4, v = 0.15 + (i / 230) * 1.5; c.put(new THREE.ConeGeometry(0.09, 0.42, 4), i % 3 ? W1 : W2, Math.sin(a) * Math.sin(v) * 1.22, 0.75 + Math.cos(v) * 0.88, Math.cos(a) * Math.sin(v) * 1.22, { m: "plain", rx: Math.cos(a) * (v + 0.9), rz: -Math.sin(a) * (v + 0.9) }); }
      c.ball(0.55, W2, 1.25, 0.5, 0.5, { sq: 0.85, seg: 16, m: "plain", top: W1 }); c.ball(0.3, "#5c4c42", 1.68, 0.34, 0.74, { sq: 0.75, seg: 12, m: "plain" }); for (const e of [-1, 1]) { c.ball(0.045, "#1d1613", 1.83 - e * 0.04, 0.38, 0.8 + e * 0.13, { seg: 6 }); c.box(0.17, 0.025, 0.05, "#2a201b", 1.5 - e * 0.13, 0.68, 0.62 + e * 0.22, { ry: 0.5, shade: 0 }); c.put(new THREE.SphereGeometry(0.2, 8, 6).scale(1.5, 0.3, 0.7), W2, 1.05 - e * 0.3, 0.78, 0.5 + e * 0.46, { m: "plain", rz: -0.3 }); c.put(new THREE.TorusGeometry(0.17, 0.055, 7, 14, 4.2), "#b0a080", 1.12 - e * 0.22, 0.95, 0.46 + e * 0.32, { ry: 0.6, m: "plain" }); } r.solid(6.3, 0.8, 2, 1.7);
      // hammock-bed, chest, work table with feed and bandages
      const h = f.sub(8, 0, -6.2, 0.1); for (const e of [-1, 1]) h.box(0.3, 3.2, 0.3, DK, e * 2.6, 0, 0); { const g = new THREE.CylinderGeometry(0.95, 0.95, 4.6, 16, 8, true, Math.PI * 0.5, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), p = g.attributes.position; for (let q = 0; q < p.count; q++) p.setY(q, p.getY(q) + (p.getX(q) / 2.3) ** 2 * 0.8); g.computeVertexNormals(); const g2 = g.clone(); g2.index.array.reverse(); g2.computeVertexNormals(); for (const q of [g, g2]) h.put(q, "#a89472", 0, 1.9, 0, { m: "plain" }); } h.soft(2.6, 0.4, 1.3, "#6d4a42", 0.3, 1.1, 0, { r: 0.18 }); h.soft(0.9, 0.35, 0.9, "#cfc4ac", -1.6, 1.35, 0, { r: 0.16 }); r.solid(8, -6.2, 2.9, 1);
      const t = f.sub(-7.4, 0, 1.6, 0.3); fur.desk(t, 4.2, 1.9, WD, DK, 1.2); for (let i = 0; i < 3; i++) { t.cyl(0.3, 0.24, 0.42, ["#8d8a84", WD, "#8d8a84"][i], -1.4 + i * 0.8, 1.32, -0.35, { seg: 14, m: i % 2 ? "wood" : "plain" }); t.ball(0.27, ["#c9a85c", "#8a6a48", "#7d8f5a"][i], -1.4 + i * 0.8, 1.72, -0.35, { sq: 0.4, seg: 10, m: "plain" }); } for (let i = 0; i < 4; i++) t.cyl(0.13, 0.13, 0.26, "#e6ddc8", 1 + (i % 2) * 0.32, 1.32 + ((i / 2) | 0) * 0.26, -0.3, { seg: 14, m: "plain" }); fur.papers(t.sub(0.2, 0, 0.45), 1.32); fur.mug(t.sub(1.5, 0, 0.5), 1.32, "#5a6a5c"); r.solid(-7.4, 1.6, 2.2, 1.2); f.cyl(0.42, 0.42, 0.12, WD, -5.6, 0.8, 3.4, { seg: 18 }); for (let q = 0; q < 3; q++) f.cyl(0.05, 0.06, 0.82, DK, -5.6 + Math.sin(q * 2.1) * 0.25, 0, 3.4 + Math.cos(q * 2.1) * 0.25, { seg: 6 }); r.solid(-5.6, 3.4, 0.4, 0.4);
      // nets, floats, tack, and the keeper's own field notes
      for (let i = 0; i < 9; i++) for (const e of [-1, 1]) B.box(0.025, 2.9, 0.025, "#8a7a58", 3 + i * 0.35, 3.1, 0.2, { rz: e * 0.62, shade: 0 }); for (let i = 0; i < 5; i++) B.ball(0.2, ["#4f7a70", "#8a4a38"][i % 2], 3.2 + i * 0.75, 3.1 + (i % 2) * 0.35, 0.35, { seg: 12, m: "plain" }); [0, 1, 2].forEach((i) => r.frame(B, -3.6 + i * 1.9, 4.6 - (i % 2) * 0.35, 1.5, 1.8, art.beast(i), WD));
      for (let i = 0; i < 3; i++) { const u = f.sub(2.6 + i * 1.05, 0, -7.9 + (i % 2) * 0.3); u.cyl(0.42, 0.36, 0.95, WD, 0, 0, 0, { seg: 14 }); for (const y of [0.15, 0.7]) u.cyl(0.435, 0.435, 0.07, IR, 0, y, 0, { seg: 14, m: "plain" }); u.ball(0.38, ["#a33e2e", "#c9a85c", "#7d8f5a"][i], 0, 0.95, 0, { sq: 0.45, seg: 12, m: "plain" }); } r.solid(3.6, -7.8, 1.7, 0.7); fur.rug(f.sub(-0.6, 0, 0.4), 5.6, 4.2, "#6f5a44", "#3f4c44");
      r.staff("Rogue", -1.8, -4.4, 0.25, "#5a5244", "#4f5a48");
    },
  },
  hq: { // the castle's banquet hall: a horseshoe of tables round an open fire, music in the gallery
    wall: "#b5a998", accentWall: "#aa9e8d", ceil: "#4a3423", trim: "#8f8474", bg: "#0f0d14", hall: true, lamps: [],
    floor: () => floors.tiles("#a09484", "#6f6558", 4), light: "#ffdcae", bright: 1.9,
    build(r) {
      const { f, wall } = r, B = wall.back, L = wall.left, R = wall.right, WD = "#7a5638", DK = "#5a3d28", IR = "#3a3632", ST = "#a0958a", w0 = { m: "wood" }, st = { m: "stone", shade: 0 }, TOP = 1.42;
      const table = (t, n, both) => { const len = n * 1.45 + 0.4; t.box(len, 0.16, 1.75, WD, 0, TOP - 0.16, 0, w0); t.box(len + 0.02, 0.012, 0.7, "#cdb892", 0, TOP - 0.004, 0, { ...P0, shade: 0 }); for (const e of [-1, 0, 1]) { t.box(0.24, TOP - 0.16, 1.2, DK, (e * (len - 1.2)) / 2, 0, 0, w0); t.box(0.4, 0.14, 1.5, DK, (e * (len - 1.2)) / 2, 0, 0, w0); } t.box(len - 1.2, 0.16, 0.2, DK, 0, 0.42, 0, w0);
        for (let i = 0; i < n; i++) { const x = -len / 2 + 0.93 + i * 1.45; for (const e of both ? [-1, 1] : [-1]) { feast.place(t.sub(x, 0, e * 0.58, e < 0 ? Math.PI : 0), TOP, i + (e > 0 ? 1 : 0)); } feast[["roast", "tree", "bread", "fruit", "pie", "jug"][(i + (both ? 1 : 0)) % 6]](t.sub(x + 0.72 * (i < n - 1 ? 1 : 0), 0, 0), TOP + 0.006); } return len; };
      const bench = (t, len) => { t.box(len, 0.13, 0.56, WD, 0, 0.68, 0, w0); for (const e of [-1, 1]) t.box(0.16, 0.68, 0.48, DK, e * (len / 2 - 0.6), 0, 0, w0); };
      // high table on a step, and a chair with a carved back for each cook, builder and guest
      f.box(15, 0.22, 4, "#8f8476", 0, 0, -6.9, st); const hi = f.sub(0, 0.22, -6.1); table(hi, 7, false); r.solid(0, -6.9, 7.6, 2.15); for (let i = 0; i < 7; i++) { const c = hi.sub(-4.35 + i * 1.45, 0, -1.35), tall = i === 3 ? 0.6 : 0; for (const e of [-1, 1]) { c.box(0.1, 0.78, 0.1, DK, e * 0.4, 0, 0.35, w0); c.box(0.11, 2.3 + tall, 0.11, DK, e * 0.42, 0, -0.35, w0); c.ball(0.09, "#a8813f", e * 0.42, 2.35 + tall, -0.35, { ...P0, seg: 10 }); } c.box(0.9, 0.12, 0.8, WD, 0, 0.74, 0, w0); c.soft(0.76, 0.1, 0.68, "#a0522f", 0, 0.85, 0, { ...P0, r: 0.04 }); for (let q = 0; q < 4; q++) c.box(0.09, 1.2 + tall, 0.05, WD, -0.24 + q * 0.16, 0.95, -0.36, w0); c.box(0.92, 0.3, 0.1, WD, 0, 2.02 + tall, -0.35, w0); }
      // the two arms of the horseshoe
      for (const e of [-1, 1]) { const t = f.sub(e * 6.3, 0, 1.15, Math.PI / 2), len = table(t, 5, true); for (const k of [-1.38, 1.38]) bench(t.sub(0, 0, k), len - 0.4); r.solid(e * 6.3, 1.15, 1.7, len / 2 + 0.1); }
      // open hearth in the middle, ringed with stone, a pot on its chain
      const h = f.sub(0, 0, -0.9); for (let i = 0; i < 16; i++) h.sub(Math.sin(i * 0.3927) * 1.3, 0, Math.cos(i * 0.3927) * 1.3, i * 0.3927).box(0.5, 0.42, 0.4, shadeHex(ST, 0.88 + (i % 3) * 0.08), 0, 0, 0, st); h.cyl(1.12, 1.12, 0.12, "#2a221e", 0, 0, 0, { ...P0, seg: 26 }); for (let i = 0; i < 6; i++) h.put(new THREE.CylinderGeometry(0.11, 0.13, 1.3, 9).rotateZ(Math.PI / 2 - 0.35), "#4a3020", Math.sin(i * 1.047) * 0.28, 0.36, Math.cos(i * 1.047) * 0.28, { m: "bark", ry: i * 1.047 + 1.57 }); for (let i = 0; i < 34; i++) { const a = i * 2.4, q = 0.62 * Math.sqrt(i / 34), t = 1 - q; h.cyl(0.005, 0.1 + t * 0.07, 0.35 + t * 1.05 + (i % 4) * 0.09, "#f07a24", Math.sin(a) * q, 0.28, Math.cos(a) * q, { seg: 7, glow: true, top: "#ffdf8a", rz: Math.sin(a * 3) * 0.12 }); }
      for (const e of [-1, 1]) h.box(0.12, 2.9, 0.12, IR, e * 1.62, 0, 0, P0); h.box(3.4, 0.1, 0.1, IR, 0, 2.86, 0, P0); h.cyl(0.02, 0.02, 0.7, IR, 0, 2.2, 0, { ...P0, seg: 6 }); h.ball(0.4, IR, 0, 1.92, 0, { ...P0, seg: 20, sq: 0.8 }); h.cyl(0.4, 0.36, 0.1, IR, 0, 2.12, 0, { ...P0, seg: 22 }); r.solid(0, -0.9, 1.65, 1.5);
      // candle wheels on long chains
      for (const [x, y, z, q] of [[0, 6.5, 3.4, 1.5], [-5.4, 6.9, -2.6, 1.15], [5.4, 6.9, -2.6, 1.15]]) { const c = f.sub(x, y, z); c.put(new THREE.TorusGeometry(q, 0.075, 8, 40), IR, 0, 0, 0, { ...P0, rx: Math.PI / 2 }); for (let i = 0; i < 4; i++) c.box(q * 2, 0.07, 0.09, IR, 0, -0.03, 0, { ...P0, ry: i * 0.785 }); for (let i = 0; i < 3; i++) c.cyl(0.018, 0.018, 1.9, IR, Math.sin(i * 2.1) * q * 0.5, 0, Math.cos(i * 2.1) * q * 0.5, { ...P0, seg: 5, rx: -Math.cos(i * 2.1) * 0.5 * q * 0.5, rz: Math.sin(i * 2.1) * 0.5 * q * 0.5 }); c.cyl(0.03, 0.03, 4, IR, 0, 1.7, 0, { ...P0, seg: 6 }); for (let i = 0; i < 10; i++) { const a = i * 0.628; c.cyl(0.13, 0.08, 0.06, IR, Math.sin(a) * q, 0.06, Math.cos(a) * q, { ...P0, seg: 12 }); fur.candle(c.sub(Math.sin(a) * q, 0, Math.cos(a) * q), 0.11, 0.3); } }
      // back wall: a wheel window in the gable, tapestries below
      { const g = f.sub(0, 9.1, -D / 2 + 0.05), o = { m: "stone", shade: 0 }; g.put(new THREE.CircleGeometry(1.75, 40), "#c98a45", 0, 0, 0.02, { glow: true, top: "#6f8fc0" }); g.put(new THREE.TorusGeometry(1.8, 0.2, 8, 44), "#c4b8a6", 0, 0, 0.1, o); g.put(new THREE.TorusGeometry(0.55, 0.09, 6, 28), "#c4b8a6", 0, 0, 0.1, o); for (let i = 0; i < 10; i++) { const a = i * 0.628; g.box(0.1, 1.2, 0.12, "#c4b8a6", -Math.sin(a) * 0.55, Math.cos(a) * 0.55, 0.1, { ...o, rz: a }); } }
      const hang = (w, x, y, i, a = 1.9, b = 3.8) => { w.box(a + 0.5, 0.1, 0.1, DK, x, y + 0.03, 0.2, w0); for (const e of [-1, 1]) w.ball(0.1, "#a8813f", x + e * (a / 2 + 0.28), y + 0.08, 0.2, { ...P0, seg: 10 }); r.wallPic(w, art.tapestry(i), a, b, x, y - b / 2, 0.17); for (let q = 0; q < 11; q++) w.cyl(0.02, 0.035, 0.26, "#d8b878", x - a / 2 + (q + 0.5) * (a / 11), y - b - 0.24, 0.18, { ...P0, seg: 5 }); };
      [-8.6, -5.6, 5.6, 8.6].forEach((x, i) => hang(B, x, 6.4, i)); B.box(8, 1.2, 0.14, DK, 0, 5.78, 0.02, w0); B.box(7.7, 0.9, 0.06, "#2f221a", 0, 5.93, 0.12, { ...P0, shade: 0 }); r.wallPic(B, art.word("Say hi. Let’s build something.", "#f6dc9c", SERIF), 7.4, 1.42, 0, 6.38, 0.2, false); for (const x of [-1.6, 1.6]) { B.box(1.7, 3.1, 0.16, "#c4b8a6", x, 2.5, 0.02, st); B.put(new THREE.PlaneGeometry(1.3, 2.7), "#b9773c", x, 4.05, 0.12, { glow: true, top: "#5f7fb4" }); for (let q = 1; q < 4; q++) B.box(1.3, 0.06, 0.06, IR, x, 2.7 + q * 0.67, 0.14, P0); B.box(0.06, 2.7, 0.06, IR, x, 2.7, 0.14, P0); }
      // left: tall windows on the snow. right: the musicians' gallery over an arcade
      for (const z of [-4.6, 0, 4.6]) { L.box(2.5, 4.5, 0.2, "#c4b8a6", z, 2, 0.02, st); r.wallPic(L, art.skyline(), 2.05, 4.05, z, 4.25, 0.14, false); for (const e of [-0.52, 0, 0.52]) L.box(0.07, 4.05, 0.08, IR, z + e, 2.22, 0.18, P0); for (let q = 1; q < 5; q++) L.box(2.05, 0.06, 0.07, IR, z, 2.22 + q * 0.81, 0.18, P0); L.box(2.9, 0.18, 0.6, "#c4b8a6", z, 1.9, 0.2, st); } hang(L, -2.3, 6.2, 1, 1.35, 3.4); hang(L, 2.3, 6.2, 2, 1.35, 3.4);
      R.box(13, 0.24, 1.7, WD, 0, 3.9, 0.85, w0); for (let i = 0; i < 6; i++) { const x = -6 + i * 2.4; R.box(0.34, 3.9, 0.34, DK, x, 0, 1.45, w0); R.box(0.1, 1.15, 0.1, DK, x, 4.14, 1.62, w0); if (i < 5) for (const e of [-1, 1]) R.box(0.9, 0.2, 0.22, DK, x + (e < 0 ? 0.42 : 1.98), 3.35, 1.45, { ...w0, rz: e < 0 ? 0.7 : -0.7 }); } R.box(12.4, 0.13, 0.2, WD, 0, 5.22, 1.62, w0); for (let i = 0; i < 44; i++) R.cyl(0.035, 0.05, 1.05, WD, -6 + i * 0.279, 4.15, 1.62, { ...w0, seg: 6 }); for (let i = 0; i < 5; i++) r.solid(11.5 - 1.45, -6 + i * 3, 0.2, 0.2);
      for (const [x, k] of [[-3.6, 0], [0, 1], [3.6, 2]]) { const g = R.sub(x, 4.14, 0.75); nook.stool(g.sub(0.55, 0, 0)); if (k === 0) { g.cyl(0.52, 0.46, 0.62, "#a0522f", 0, 0.3, 0, { ...P0, seg: 22 }); for (const y of [0.3, 0.86]) g.cyl(0.54, 0.54, 0.07, WD, 0, y, 0, { ...w0, seg: 22 }); g.cyl(0.5, 0.5, 0.02, "#eadfc8", 0, 0.93, 0, { ...P0, seg: 22 }); } if (k === 1) { g.put(new THREE.SphereGeometry(0.34, 18, 12).scale(1, 1.3, 0.5), "#b07a40", 0, 0.75, 0, OAK); g.box(0.1, 0.95, 0.07, DK, 0, 1.05, 0, w0); g.cyl(0.1, 0.1, 0.02, "#2a1c14", 0, 0.8, 0.17, { ...P0, rx: Math.PI / 2, seg: 14 }); } if (k === 2) { for (let q = 0; q < 6; q++) g.cyl(0.05, 0.05, 1.1 - q * 0.11, "#c9a45c", -0.25 + q * 0.1, 0.5, 0, { ...P0, seg: 10 }); g.box(0.7, 0.5, 0.4, WD, 0, 0, 0, w0); } }
      r.staff("Mage", 3.6, -3.7, -0.5, "#b8c4f5");
    },
  },

};

export function hasRoom(id) { return !!THEMES[id]; }

let gloomMat, blobMat; const fadeTex = (draw) => { const c = document.createElement("canvas"); c.width = c.height = 64; draw(c.getContext("2d")); return new THREE.CanvasTexture(c); }, shadeMat = (map, opacity) => new THREE.MeshBasicMaterial({ color: "#0a0608", alphaMap: map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
let gloomSoft; const gloom = (deep) => { gloomMat ??= shadeMat(fadeTex((x) => { const g = x.createLinearGradient(0, 64, 0, 0); g.addColorStop(0, "#fff"); g.addColorStop(0.35, "#666"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }), 0.5); gloomSoft ??= (() => { const m = gloomMat.clone(); m.opacity = 0.2; return m; })(); return deep ? gloomMat : gloomSoft; };
const blob = () => blobMat ??= shadeMat(fadeTex((x) => { x.fillStyle = "#000"; x.fillRect(0, 0, 64, 64); x.filter = "blur(6px)"; x.fillStyle = "#fff"; x.fillRect(13, 13, 38, 38); if (!("filter" in x)) { const g = x.createRadialGradient(32, 32, 6, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } }), 0.62);
const RIDGE = 13; // the banquet hall's roof, open to the rafters
function openRoof(f) {
  const TB = "#5a3d28", TB2 = "#6d4c33", half = W / 2, rise = RIDGE - H, len = Math.hypot(half, rise), a = Math.atan2(rise, half), o = { m: "wood", shade: 0 };
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) f.box(len / 9 + 0.02, 0.08, D, shadeHex("#4a3423", 0.86 + ((i * 5) % 4) * 0.08), e * (half - ((i + 0.5) / 9) * half), H + ((i + 0.5) / 9) * rise, 0, { ...o, rz: -e * a });
  for (const z of [-8.4, -4.2, 0, 4.2, 8.4]) { for (const e of [-1, 1]) { f.box(len, 0.42, 0.4, TB, (e * half) / 2, H + rise / 2 - 0.36, z, { ...o, rz: -e * a }); // principal rafter, then a curved brace down to a stone corbel
      for (let q = 0; q < 6; q++) { const t = q / 6, u = (q + 1) / 6, p = (v) => [half - 0.3 - Math.sin(v * 1.45) * 5.4, H - 2 + (1 - Math.cos(v * 1.45)) * 4.6 + v * 1.1], [x0, y0] = p(t), [x1, y1] = p(u); f.box(Math.hypot(x1 - x0, y1 - y0) + 0.12, 0.34, 0.34, TB2, (e * (x0 + x1)) / 2, (y0 + y1) / 2 - 0.17, z, { ...o, rz: e * Math.atan2(y1 - y0, x1 - x0) }); }
      f.box(0.75, 0.55, 0.7, "#a59a8a", e * (half - 0.36), H - 2.5, z, { m: "stone", shade: 0 }); } f.box(9.4, 0.4, 0.38, TB, 0, H + 3, z, o); f.box(0.36, RIDGE - H - 3.2, 0.36, TB2, 0, H + 3.2, z, o); }
  f.box(0.5, 0.5, D, TB, 0, RIDGE - 0.6, 0, o); for (const e of [-1, 1]) for (const t of [0.33, 0.66]) f.box(0.26, 0.26, D, TB2, e * half * (1 - t), H + rise * t - 0.3, 0, o);
  const g = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]); for (const e of [-1, 1]) f.put(new THREE.ShapeGeometry(g).rotateY(e < 0 ? 0 : Math.PI), "#a89c8b", 0, H, e * (D / 2 - 0.02), { m: "stone", shade: 0.1 });
}
const feast = { // what is on the tables; y = table top
  bread: (f, y) => { f.cyl(0.34, 0.32, 0.05, "#7a5638", 0, y, 0, { ...OAK, seg: 20 }); for (const [x, z, a] of [[-0.1, 0.03, 0.3], [0.12, -0.06, 1.2]]) { f.put(new THREE.SphereGeometry(0.17, 14, 9).scale(1.35, 0.72, 0.85), "#c08a4a", x, y + 0.15, z, { ...P0, ry: a, top: "#d9a968" }); for (let i = 0; i < 3; i++) f.box(0.03, 0.02, 0.16, "#e8cf9c", x - 0.08 + i * 0.08, y + 0.255, z, { ...P0, ry: a + 0.5 }); } },
  pie: (f, y) => { f.cyl(0.36, 0.28, 0.13, "#8f8a84", 0, y, 0, { ...P0, seg: 24 }); f.put(new THREE.SphereGeometry(0.34, 20, 8, 0, 6.3, 0, 1.57).scale(1, 0.38, 1), "#cf9a52", 0, y + 0.12, 0, { ...P0, top: "#e2b770" }); for (let i = 0; i < 12; i++) f.ball(0.045, "#c08a45", Math.sin(i * 0.524) * 0.34, y + 0.14, Math.cos(i * 0.524) * 0.34, { ...P0, seg: 7 }); for (let i = 0; i < 3; i++) f.box(0.05, 0.015, 0.2, "#7a4a22", 0, y + 0.245, 0, { ...P0, ry: i * 2.1 }); },
  roast: (f, y) => { f.put(new THREE.CylinderGeometry(0.5, 0.42, 0.06, 26).scale(1.25, 1, 0.8), "#b8b2a8", 0, y + 0.03, 0, P0); f.put(new THREE.SphereGeometry(0.27, 18, 12).scale(1.3, 0.85, 1), "#a8642e", 0, y + 0.27, 0, { ...P0, top: "#c98343" }); for (const e of [-1, 1]) { f.put(new THREE.SphereGeometry(0.12, 12, 8).scale(1.5, 0.8, 0.8), "#b06d34", 0.22, y + 0.2, e * 0.22, { ...P0, ry: e * 0.5 }); f.cyl(0.02, 0.025, 0.2, "#efe4cc", 0.38, y + 0.2, e * 0.31, { ...P0, seg: 7, rz: -1.3 }); } for (let i = 0; i < 11; i++) f.ball(0.07, i % 3 ? "#d8b06a" : "#c4602f", Math.sin(i * 0.571) * 0.5, y + 0.1, Math.cos(i * 0.571) * 0.3, { ...P0, seg: 8 }); },
  fruit: (f, y) => { f.put(new THREE.LatheGeometry([[0.12, 0], [0.09, 0.09], [0.16, 0.16], [0.36, 0.27], [0.39, 0.33]].map(([x, v]) => new THREE.Vector2(x, v)), 24), "#a8813f", 0, y, 0, P0); for (let i = 0; i < 13; i++) { const q = i < 8 ? 0.23 : 0.1, a = i * (i < 8 ? 0.785 : 1.257); f.ball(0.1, ["#b8432f", "#d98a35", "#8f9a3f", "#7a2e4a"][i % 4], Math.sin(a) * q, y + (i < 8 ? 0.34 : 0.47), Math.cos(a) * q, { ...P0, seg: 11 }); } },
  jug: (f, y) => { f.put(new THREE.LatheGeometry([[0.01, 0], [0.14, 0], [0.2, 0.16], [0.17, 0.34], [0.1, 0.46], [0.13, 0.56]].map(([x, v]) => new THREE.Vector2(x, v)), 22), "#7f6a52", 0, y, 0, P0); f.ring(0.12, 0.025, "#7f6a52", 0.2, y + 0.33, 0, P0); },
  tree: (f, y) => { f.cyl(0.13, 0.17, 0.05, "#3a3632", 0, y, 0, { ...P0, seg: 16 }); f.cyl(0.02, 0.03, 0.62, "#3a3632", 0, y, 0, { ...P0, seg: 8 }); f.box(0.62, 0.035, 0.05, "#3a3632", 0, y + 0.45, 0, P0); for (const [x, h] of [[-0.29, 0.48], [0, 0.62], [0.29, 0.48]]) { f.cyl(0.05, 0.03, 0.04, "#3a3632", x, y + h, 0, { ...P0, seg: 10 }); fur.candle(f.sub(x, 0, 0), y + h + 0.03, 0.2); } },
  place: (f, y, i) => { f.cyl(0.24, 0.19, 0.035, i % 2 ? "#b8aa92" : "#a39a8c", 0, y, 0, { ...P0, seg: 22 }); f.cyl(0.08, 0.05, 0.13, "#a8813f", 0.32, y + 0.12, -0.14, { ...P0, seg: 14 }); f.cyl(0.018, 0.065, 0.13, "#a8813f", 0.32, y, -0.14, { ...P0, seg: 10 }); f.box(0.022, 0.012, 0.26, "#c9c4ba", 0.29, y, 0.08, P0); f.box(0.15, 0.02, 0.2, ["#8a4a34", "#4f6a6a", "#a8813f"][i % 3], -0.33, y, 0.02, { ...P0, ry: 0.2 }); },
};
function buildRoom(biz, chars) {
  indoor.on = true; try { return furnish(biz, chars); } finally { indoor.on = indoor.fine = false; }
}
function furnish(biz, chars) {
  const th = THEMES[biz.id], scene = new THREE.Scene(), solids = [];
  scene.background = new THREE.Color(th.bg);
  const hall = !!th.hall, rustic = !!th.planks || hall, pile = new Pile(), f = pile.frame(), mixers = [], walls = []; indoor.fine = !rustic;

  // shell: planes face inward only, so the camera may drift behind a wall and still see in
  const plane = (w, h, mat, x, y, z, rx, ry, parent = scene) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, "YXZ"); m.receiveShadow = true; parent.add(m); return m; };
  if (th.lay === "herringbone") { const a = 0.52, l = a * 5, o = { m: "oak", shade: 0 }; for (let i = -40; i < 41; i++) for (let j = -9; j < 10; j++) for (const e of [0, 1]) { const u = i * a + j * l + (e ? a / 2 : l / 2), v = i * a - j * l + (e ? a + l / 2 : a / 2), x = (u - v) * 0.7071, z = (u + v) * 0.7071; if (Math.abs(x) < W / 2 - 0.7 && Math.abs(z) < D / 2 - 0.7) f.box(e ? a - 0.014 : l - 0.014, 0.03, e ? l - 0.014 : a - 0.014, shadeHex(th.boards, 0.9 + (((i + 40) * 7 + (j + 9) * 13 + e * 5) % 9) * 0.022), x, -0.03, z, { ...o, ry: -0.7854 }); } for (const [x, z, w, d] of [[0, D / 2 - 0.6, W, 1.2], [0, -D / 2 + 0.6, W, 1.2], [W / 2 - 0.6, 0, 1.2, D - 2.4], [-W / 2 + 0.6, 0, 1.2, D - 2.4]]) f.box(w, 0.034, d, shadeHex(th.boards, 0.8), x, -0.032, z, o); f.put(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), shadeHex(th.boards, 0.55), 0, -0.04, 0, { shade: 0, m: "oak" }); }
  else if (th.lay === "boards") { const n = 17, pw = W / n; for (let i = 0; i < n; i++) for (let z = -D / 2 - ((i * 37) % 11) * 0.6, q = 0; z < D / 2; q++) { const l = 5.4 + ((i * 7 + q * 5) % 4) * 0.8, a = Math.max(-D / 2, z), b = Math.min(D / 2, z + l); if (b > a) f.box(pw - 0.018, 0.04, b - a - 0.018, shadeHex(th.boards, 0.9 + ((i * 13 + q * 29) % 8) * 0.025), -W / 2 + (i + 0.5) * pw, -0.04, (a + b) / 2, { m: "oak", shade: 0 }); z += l; } f.put(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), shadeHex(th.boards, 0.5), 0, -0.045, 0, { shade: 0, m: "oak" }); }
  else if (th.planks) { const n = 28, pw = W / n; for (let i = 0; i < n; i++) for (let z = -D / 2 - ((i * 37) % 11) * 0.45, q = 0; z < D / 2; q++) { const l = 4.2 + ((i * 7 + q * 5) % 4) * 0.7, a = Math.max(-D / 2, z), b = Math.min(D / 2, z + l); if (b > a) f.box(pw - 0.025, 0.04, b - a - 0.025, shadeHex(th.planks, 0.82 + ((i * 13 + q * 29) % 10) * 0.035), -W / 2 + (i + 0.5) * pw, -0.04, (a + b) / 2, { m: "wood", shade: 0 }); z += l; } f.put(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), "#17100c", 0, -0.045, 0, { shade: 0 }); }
  else { const tex = th.floor(); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(W / 5, D / 5); plane(W, D, new THREE.MeshStandardMaterial({ map: tex, color: "#c9c5bf", roughness: 0.16, envMapIntensity: 0.4 }), 0, 0, 0, -Math.PI / 2, 0); }
  if (!hall) f.put(new THREE.PlaneGeometry(W, D).rotateX(Math.PI / 2), th.ceil, 0, H, 0, { m: rustic ? "plaster" : "plain", shade: 0 });
  const wall = {};
  for (const [k, len, x, z, yaw] of [["back", W, 0, -D / 2, 0], ["front", W, 0, D / 2, Math.PI], ["left", D, -W / 2, 0, Math.PI / 2], ["right", D, W / 2, 0, -Math.PI / 2]]) {
    const g = new THREE.Group(), p = new Pile(), w = (wall[k] = p.frame()); g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g);
    w.put(new THREE.PlaneGeometry(len, H), k === "back" ? th.accentWall : th.wall, 0, H / 2, 0, { m: hall ? "stone" : biz.id === "wands" ? "plaster" : "plain", shade: 0.1 });
    w.box(len, 0.42, 0.12, th.trim, 0, 0, 0.04); w.box(len, 0.24, 0.2, th.trim, 0, H - 0.24, 0.06);
    if (hall) w.box(len, 0.2, 0.3, th.trim, 0, H - 0.2, 0.1, { shade: 0 });
    else if (rustic) { const c = shadeHex(k === "back" ? th.accentWall : th.wall, 0.72), n = Math.round(len / 1.15); w.box(len, 1.55, 0.05, c, 0, 0.3, 0.02, { m: "wood", shade: 0 }); w.box(len, 0.1, 0.14, th.trim, 0, 1.85, 0.06, { shade: 0 }); for (let i = 0; i <= n; i++) w.box(0.12, 1.5, 0.05, shadeHex(c, 1.12), -len / 2 + (i * len) / n, 0.35, 0.055, { m: "wood", shade: 0 }); w.box(len, 0.07, 0.1, th.trim, 0, H - 0.95, 0.04, { shade: 0 }); } // wainscot and picture rail
    else { // painted joinery: a deep cornice, and mouldings or a feature finish on the back wall
      const base = k === "back" ? th.accentWall : th.wall, hi = shadeHex(base, 1.1), lo = shadeHex(base, 0.86), o = { m: "plain", shade: 0 }, oak = { m: "oak", shade: 0 }, ring = (x, y, a, b, c) => { for (const e of [-1, 1]) { w.box(0.055, b, 0.05, c, x + (e * a) / 2, y, 0.03, o); w.box(a + 0.055, 0.055, 0.05, c, x, y + (e > 0 ? b - 0.055 : 0), 0.03, o); } };
      w.box(len, 0.16, 0.42, th.ceil, 0, H - 0.18, 0.2, o); w.box(len, 0.14, 0.26, th.ceil, 0, H - 0.34, 0.12, o); w.box(len, 0.05, 0.05, "#ffe3b4", 0, H - 0.42, 0.24, { glow: true });
      if (k !== "back" || !th.back) { const n = Math.max(3, Math.round(len / 3.7)), pw = len / n; w.box(len, 0.07, 0.1, th.trim, 0, 1.95, 0.05, o); for (let i = 0; i < n; i++) { const x = -len / 2 + (i + 0.5) * pw; ring(x, 0.68, pw - 0.6, 1.0, lo); ring(x, 2.3, pw - 0.6, H - 3.2, lo); } }
      else if (th.back === "slats") { for (let i = 0; i < len / 0.34; i++) w.box(0.27, H - 0.9, 0.03, i % 2 ? hi : shadeHex(base, 0.94), -len / 2 + 0.17 + i * 0.34, 0.42, 0.008, oak); }
      else if (th.back === "grid") { for (let i = 0; i <= 8; i++) w.box(0.07, H - 0.8, 0.05, lo, -len / 2 + (i * len) / 8, 0.42, 0.03, o); for (let q = 1; q < 4; q++) w.box(len, 0.07, 0.05, lo, 0, 0.42 + (q * (H - 0.8)) / 4, 0.03, o); }
      else if (th.back === "tile") { for (let q = 0; q < 9; q++) for (let i = 0; i < 26; i++) w.box(0.84, 0.27, 0.035, shadeHex(base, 0.96 + ((i * 7 + q * 5) % 6) * 0.03), -len / 2 + ((i + (q % 2) * 0.5) * len) / 26 + 0.2, 0.45 + q * 0.3, 0.02, o); w.box(len, 0.09, 0.1, th.trim, 0, 3.16, 0.05, o); }
      else { for (let i = 0; i < 7; i++) { const x = -len / 2 + ((i + 0.5) * len) / 7; if (Math.abs(x) < 3.6) continue; const a = 2.3, b = 3.6; for (const e of [-1, 1]) w.box(0.09, b, 0.07, th.trim, x + (e * a) / 2, 0.75, 0.04, o); w.box(a, 0.09, 0.07, th.trim, x, 0.75, 0.04, o); w.put(new THREE.TorusGeometry(a / 2, 0.045, 6, 28, Math.PI), th.trim, x, 0.75 + b, 0.075, o); w.put(new THREE.PlaneGeometry(a - 0.1, b), hi, x, 0.75 + b / 2, 0.02, o); w.put(new THREE.CircleGeometry(a / 2 - 0.05, 24, 0, Math.PI), hi, x, 0.75 + b, 0.02, o); } }
    }
    { const sh = gloom(rustic); for (const [w_, h_, x_, y_, rot] of [[len, 1.5, 0, 0.75, 0], [len, 1.7, 0, H - 0.85, Math.PI], [H, 1.5, -len / 2 + 0.75, H / 2, -Math.PI / 2], [H, 1.5, len / 2 - 0.75, H / 2, Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w_, h_), sh); m.position.set(x_, y_, 0.075); m.rotation.z = rot; m.renderOrder = 1; g.add(m); } } // corners gather shade
    w._g = g; walls.push({ g, p, nx: Math.sin(yaw), nz: Math.cos(yaw), x, z });
  }
  if (rustic && !hall) for (const x of [-7.4, 0, 7.4]) for (const e of [-1, 1]) f.box(0.36, 0.5, D / 2, "#3a2620", x, H - 0.5, (e * D) / 4, { shade: 0 });
  if (hall) openRoof(f);
  else if (rustic) for (const z of [-4.5, 0, 4.5]) f.box(W, 0.3, 0.3, "#3a2620", 0, H - 0.32, z, { shade: 0 });
  else { const c = shadeHex(th.ceil, 0.95), o = { m: "plain", shade: 0 }; for (const x of [-7.6, 0, 7.6]) f.box(0.44, 0.24, D, c, x, H - 0.24, 0, o); for (const z of [-3.2, 3.2]) f.box(W, 0.22, 0.44, c, 0, H - 0.22, z, o); for (const x of [-3.8, 3.8]) for (const z of [-6.1, 0, 6.1]) { f.cyl(0.24, 0.24, 0.03, "#fff4dc", x, H - 0.035, z, { seg: 20, glow: true }); f.ring(0.26, 0.03, th.trim, x, H - 0.03, z, { ...o, rx: Math.PI / 2 }); } } // light coffers with recessed lamps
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
    add: (m) => scene.add(m),
    float() { return new Pile().frame(); }, // shortcut: hovering props are built but not shown, delete their lines when the rooms are next edited
    staff(kind, x, z, yaw, tint, apron) {
      if (!chars[kind]) return;
      const c = makeCharacter(chars[kind], { scale: 1, tint: new THREE.Color(tint), plain: true });
      c.obj.position.set(x, 0, z); c.obj.rotation.y = yaw; scene.add(c.obj); mixers.push(c.mixer);
      c.actions.Idle?.play(); staff = { ...c, x, z, yaw };
      if (apron) { const p = new Pile(), a = p.frame(), g = new THREE.Group(), o = { m: "plain", shade: 0.12 }, bend = (w, h, x0, y) => { const q = new THREE.PlaneGeometry(w, h, 10, 4), v = q.attributes.position; for (let k = 0; k < v.count; k++) v.setZ(k, -((v.getX(k) / 0.34) ** 2) * 0.2 + Math.max(0, -v.getY(k)) * 0.05 + Math.sin(v.getX(k) * 34) * 0.008); q.computeVertexNormals(); a.put(q, apron, x0, y, 0.262, o); }; bend(0.58, 0.95, 0, 1.24); bend(0.36, 0.46, 0, 1.93); bend(0.6, 0.05, 0, 1.7); for (const e of [-1, 1]) a.box(0.035, 0.36, 0.02, shadeHex(apron, 0.7), e * 0.13, 2.14, 0.225, { ...o, rx: -0.3, rz: e * -0.12 }); p.finish(g); c.obj.add(g); } solids.push({ x, z, r: 0.7 });
    },
  };
  { // the way out
    const w = wall.front, dc = "#4a2f26";
    if (rustic) { w.box(3.3, 3.6, 0.2, "#756f80", 0, 0, 0.06); w.tri(3.3, 1.7, 0.2, "#756f80", 0, 3.6, 0.06); w.box(2.5, 3.5, 0.12, dc, 0, 0, 0.18); w.tri(2.5, 1.2, 0.12, dc, 0, 3.5, 0.18); for (const x of [-0.6, 0, 0.6]) w.box(0.05, 3.5, 0.04, "#2a1a16", x, 0, 0.25, { shade: 0 }); for (const y of [0.8, 2.6]) w.box(2.3, 0.16, 0.06, "#2a2530", 0, y, 0.26, { shade: 0 }); w.ball(0.13, "#e0b04c", 0.95, 1.75, 0.34); for (const [i, x] of [-8.6, -6, 6, 8.6].entries()) r.frame(w, x, 3.7, 1.5, 1.9, art[hall ? "tapestry" : "portrait"](i + biz.id.length), "#b98a3c"); }
    else { // a pair of glazed doors in a painted frame, and prints in the shop's own colours
      const c = shadeHex(th.accentWall, 0.92), o = { m: "plain", shade: 0 }; w.box(3.9, 4.5, 0.12, th.trim, 0, 0, 0.04, o); w.box(3.5, 4.25, 0.12, "#f4efe6", 0, 0, 0.08, o); w.box(4.2, 0.16, 0.3, th.trim, 0, 4.5, 0.12, o);
      for (const e of [-1, 1]) { const x = e * 0.8; w.box(1.52, 4, 0.1, c, x, 0.04, 0.15, o); w.put(new THREE.PlaneGeometry(1.06, 2.3), "#4a5878", x, 2.45, 0.206, { glow: true, top: "#8a86a8" }); for (const y of [2.05, 2.8]) w.box(1.06, 0.05, 0.03, c, x, y, 0.215, o); w.box(0.05, 2.3, 0.03, c, x, 1.3, 0.215, o); w.box(1.06, 0.75, 0.03, shadeHex(c, 1.14), x, 0.32, 0.2, o); w.cyl(0.03, 0.03, 0.62, BRASS, e * 0.13, 1.5, 0.27, { ...o, seg: 10 }); }
      for (const [i, x] of [-8.4, -5.4, 5.4, 8.4].entries()) r.frame(w, x, 4.5, 1.7, 2.2, art.print(i + biz.id.length, [th.accentWall, th.trim, th.wall, biz.accent]), th.trim);
    }
    { const mat = rustic ? [dc, "#e9d6b4"] : [shadeHex(th.accentWall, 0.7), th.accentWall], o = { m: "plain", shade: 0 }; f.box(3.4, 0.04, 1.8, mat[0], 0, 0.01, D / 2 - 1.2, o); f.box(3.1, 0.04, 1.5, mat[1], 0, 0.02, D / 2 - 1.2, o); }
  }
  th.build(r);
  CORNERS[biz.id]?.forEach((make, i) => { // slide along the wall until there is room, nearest the corner first
    const sx = i % 2 ? 1 : -1, sz = i < 2 ? -1 : 1, clear = (x, z) => !solids.some((b) => Math.abs(b.x - x) < (b.r ?? b.hw) + 1.0 && Math.abs(b.z - z) < (b.r ?? b.hd) + 0.95), spots = []; for (let d = 0; d < 3.2; d += 0.2) spots.push([sx * 10.15, sz * (7.65 - d)], [sx * (10.15 - d), sz * 7.65]);
    const at = spots.find(([x, z]) => clear(x, z)); if (!at) { (scene.userData.full ??= []).push(i); return; } make(f.sub(at[0], 0, at[1], Math.atan2(-at[0] * 0.8, -at[1]))); solids.push({ x: at[0], z: at[1], r: 0.95 });
  });
  pile.finish(scene); for (const w of walls) w.p.finish(w.g, { cast: false });
  for (const q of floats) q.p.finish(q.g);
  // enamel shades on long flex, each with its own pool of light
  const cp = new Pile(), spots = th.lamps ?? Array.from({ length: 6 }, (_, i) => [(i % 2 ? 1 : -1) * (4.4 + (i >> 1) * 1.6), 4.95 - (i % 3) * 0.2, -4.8 + (i >> 1) * 4]); { const m = cp.frame(), o = { m: "plain", shade: 0 }, kind = rustic ? "enamel" : th.lamp;
    if (kind === "enamel") { const m = cp.frame(), o = { m: "plain" }; m.cyl(0.09, 0.46, 0.3, th.shade ?? "#2f4a42", 0, 0, 0, { ...o, seg: 20 }); m.cyl(0.42, 0.42, 0.02, "#ffe2b0", 0, -0.012, 0, { seg: 20, glow: true }); m.ball(0.11, "#fff0cc", 0, -0.02, 0, { seg: 10, glow: true }); m.cyl(0.07, 0.09, 0.12, "#a8813f", 0, 0.29, 0, { ...o, seg: 10 }); m.cyl(0.012, 0.012, 2.4, "#1d1a18", 0, 0.4, 0, { seg: 4, ...o }); }
    else if (kind === "globe") { m.ball(0.3, "#ffe9c6", 0, 0, 0, { glow: true, seg: 20 }); m.cyl(0.1, 0.13, 0.14, th.trim, 0, 0.26, 0, { ...o, seg: 14 }); m.cyl(0.014, 0.014, 2.4, th.trim, 0, 0.4, 0, { ...o, seg: 6 }); }
    else if (kind === "drum") { m.cyl(0.52, 0.52, 0.46, th.shade, 0, 0, 0, { glow: true, seg: 26, top: shadeHex(th.shade, 1.12) }); for (const y of [0, 0.44]) m.cyl(0.53, 0.53, 0.035, th.trim, 0, y, 0, { ...o, seg: 26 }); m.cyl(0.014, 0.014, 2.4, "#4a4038", 0, 0.46, 0, { ...o, seg: 6 }); }
    else if (kind === "bar") { m.box(2.5, 0.1, 0.16, "#2a2d30", 0, 0.03, 0, o); m.box(2.4, 0.035, 0.12, "#fff2d8", 0, 0, 0, { glow: true }); for (const e of [-1, 1]) m.cyl(0.01, 0.01, 2.4, "#2a2d30", e * 1.05, 0.12, 0, { ...o, seg: 5 }); } }
  { const src = new THREE.Group(); cp.finish(src, { cast: false }); const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: chars.glowTex, color: "#7a4a20", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), spots.length), M = new THREE.Matrix4(); pools.renderOrder = 2; if (th.lamp !== "none") spots.forEach(([x, y, z], q) => { const g = src.clone(); g.position.set(x, y, z); scene.add(g); pools.setMatrixAt(q, M.makeTranslation(x, 0.07, z)); }); if (chars.glowTex && rustic && spots.length) scene.add(pools); }
  { // soft contact shadows, so furniture sits on the floor
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blob(), solids.length + 4), M = new THREE.Matrix4(); solids.forEach((b, q) => { const w = (b.r ?? b.hw) * 2, d = (b.r ?? b.hd) * 2; m.setMatrixAt(q, M.makeScale(w * 1.55 + 0.5, 1, d * 1.55 + 0.5).setPosition(b.x, 0.055, b.z)); }); [[0, -D / 2 + 0.7, W, 2.6], [0, D / 2 - 0.7, W, 2.6], [-W / 2 + 0.7, 0, 2.6, D], [W / 2 - 0.7, 0, 2.6, D]].forEach(([x, z, w, d], q) => m.setMatrixAt(solids.length + q, M.makeScale(w * 1.3, 1, d * 1.3).setPosition(x + Math.sign(x) * 0.9, 0.052, z + Math.sign(z) * 0.9))); m.renderOrder = 1; scene.add(m);
  }
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(70 * 3).map((_, q) => (Math.random() - (q % 3 === 1 ? 0 : 0.5)) * [W - 3, 5, D - 3][q % 3]), 3)), new THREE.PointsMaterial({ map: chars.glowTex, color: "#ffdca8", size: 0.09, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); scene.add(motes); // dust in the lamplight

  scene.add(new THREE.HemisphereLight(rustic ? "#ffecd6" : "#fffaf2", rustic ? "#7a6650" : "#b9aa98", th.bright ?? 1.75));
  const key = new THREE.DirectionalLight(th.light, rustic ? 1.7 : th.lay ? 1.35 : 1.0); key.position.set(-7, 15, 9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.autoUpdate = false;
  Object.assign(key.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13, near: 1, far: 40 }); key.shadow.normalBias = 0.05; key.shadow.bias = -0.0005; key.shadow.radius = 5; scene.add(key);
  const warm = new THREE.PointLight(rustic ? "#ffb873" : "#ffe2ba", rustic ? 62 : 16, 24, 1.6); warm.position.set(0, 3.7, -2.6); scene.add(warm); scene.environment = chars.env ?? null;

  return { scene, key, solids, walls, mixers, floats, staff, motes, rustic, screenAt: screenAt ?? 0 };
}

export class Rooms {
  constructor(chars, glowTex) {
    this.chars = chars; this.cache = new Map(); this.room = null;
    const c = chars.Mage && makeCharacter(chars.Mage, { scale: 1 });
    this.me = { x: 0, z: 0, yaw: Math.PI, px: 0, pz: 0, vx: 0, vz: 0, clip: null, ...c };
    this.camYaw = Math.PI; this.pitch = 0; if (c) { giveWand(c.obj); this.me.cast = 0; }
    this.magic = createMagic(null, { glowTex, indoors: true, floor: () => 0, solids: () => this.walls, onLand: () => this.greet() });
  }
  showWand(color) { const m = this.me; m.cast = 0.75; this.magic.flourish(new THREE.Vector3(m.x, 2.4, m.z), color); this.greet(); }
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
    for (const q of this.room.mixers) q.update(dt); this.room.motes.rotation.y += dt * 0.012; this.room.motes.position.y = Math.sin((this.t ?? 0) * 0.25) * 0.25;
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
