// Procedural canvas textures — all wrap-safe (speckles are drawn at ±size offsets
// so every tile edge continues into the opposite edge).
import * as THREE from "three";
import { PALETTE } from "./config.js";

function canvas(size) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")];
}

function wrapDot(ctx, size, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  for (const ox of [-size, 0, size])
    for (const oy of [-size, 0, size]) ctx.fillRect(x + ox, y + oy, w, h);
}

function tex(c, repeatAniso = 4) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = repeatAniso;
  return t;
}

export function makeTextures(rng) {
  const S = 256;

  // --- grass: layered organic mottling — broad tonal patches, dirt, fine grain ---
  const [gc, g] = canvas(S);
  g.fillStyle = PALETTE.grass;
  g.fillRect(0, 0, S, S);
  const greens = [PALETTE.grassDark, "#b7c9a0", "#9eb588", "#aec496"];
  // broad soft patches (big tonal regions)
  for (let i = 0; i < 50; i++) {
    const s = 40 + rng() * 70;
    g.globalAlpha = 0.05 + rng() * 0.05;
    wrapDot(g, S, rng() * S - s / 2, rng() * S - s / 2, s, s, greens[(rng() * greens.length) | 0]);
  }
  // medium clumps
  for (let i = 0; i < 110; i++) {
    const s = 8 + rng() * 22;
    g.globalAlpha = 0.06 + rng() * 0.06;
    wrapDot(g, S, rng() * S - s / 2, rng() * S - s / 2, s, s, greens[(rng() * greens.length) | 0]);
  }
  // faint dirt patches for warmth
  for (let i = 0; i < 10; i++) {
    const s = 10 + rng() * 26;
    g.globalAlpha = 0.05 + rng() * 0.04;
    wrapDot(g, S, rng() * S - s / 2, rng() * S - s / 2, s, s, rng() < 0.5 ? "#bcae8e" : "#c7b48f");
  }
  // fine grain (blades)
  for (let i = 0; i < 240; i++) {
    g.globalAlpha = 0.12 + rng() * 0.1;
    const w = 1, h = 1 + rng() * 3;
    wrapDot(g, S, rng() * S, rng() * S, w, h, rng() < 0.5 ? PALETTE.grassDark : "#aec698");
  }
  g.globalAlpha = 1;
  const grass = tex(gc, 8);

  // --- road: warm charcoal + center dashes along X ---
  const [rc, r] = canvas(S);
  r.fillStyle = PALETTE.road;
  r.fillRect(0, 0, S, S);
  for (let i = 0; i < 220; i++) {
    const x = rng() * S, y = rng() * S, s = 1 + rng() * 2.5;
    wrapDot(r, S, x, y, s, s, rng() < 0.5 ? "#575c67" : "#686d79");
  }
  // edge lines (top/bottom of tile = road edges)
  r.fillStyle = "rgba(246,241,223,0.55)";
  r.fillRect(0, 8, S, 4);
  r.fillRect(0, S - 12, S, 4);
  // center dashes
  r.fillStyle = PALETTE.roadLine;
  for (let x = 0; x < S; x += 64) r.fillRect(x + 8, S / 2 - 3, 36, 6);
  const road = tex(rc);

  // --- plaza pavers ---
  const [pc, p] = canvas(S);
  p.fillStyle = PALETTE.plaza;
  p.fillRect(0, 0, S, S);
  p.strokeStyle = PALETTE.plazaLine;
  p.lineWidth = 3;
  const cell = S / 4;
  for (let i = 0; i <= 4; i++) {
    p.beginPath(); p.moveTo(i * cell, 0); p.lineTo(i * cell, S); p.stroke();
    p.beginPath(); p.moveTo(0, i * cell); p.lineTo(S, i * cell); p.stroke();
  }
  for (let i = 0; i < 120; i++) {
    const x = rng() * S, y = rng() * S, s = 1 + rng() * 3;
    wrapDot(p, S, x, y, s, s, "rgba(180,165,135,0.35)");
  }
  const plaza = tex(pc);

  return { grass, road, plaza };
}

// Striped awning texture in a given accent (per shop).
export function makeAwning(accent) {
  const S = 128;
  const [c, x] = canvas(S);
  x.fillStyle = "#fdf8ee";
  x.fillRect(0, 0, S, S);
  x.fillStyle = accent;
  for (let i = 0; i < S; i += 32) x.fillRect(i, 0, 16, S);
  return tex(c, 2);
}

// Sign board: emoji + business name on cream, accent border.
export function makeSign(biz) {
  const W = 512, H = 192;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.fillStyle = "#fffaf0";
  x.fillRect(0, 0, W, H);
  x.lineWidth = 14;
  x.strokeStyle = biz.accent;
  x.strokeRect(7, 7, W - 14, H - 14);
  x.fillStyle = "#3b3f4a";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.font = "700 64px 'Trebuchet MS', 'Segoe UI', sans-serif";
  const label = `${biz.icon} ${biz.name}`;
  // shrink-to-fit
  let size = 64;
  while (size > 30 && x.measureText(label).width > W - 60) {
    size -= 4;
    x.font = `700 ${size}px 'Trebuchet MS', 'Segoe UI', sans-serif`;
  }
  x.fillText(label, W / 2, H / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Floating emoji badge (sprite) above shop doors — a teardrop map-pin.
export function makeBadge(emoji, accent) {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d");
  const cx = S / 2, cy = S * 0.42, r = S * 0.34;
  // pin tail
  x.beginPath();
  x.moveTo(cx - r * 0.55, cy + r * 0.5);
  x.lineTo(cx, S - 12);
  x.lineTo(cx + r * 0.55, cy + r * 0.5);
  x.closePath();
  x.fillStyle = accent;
  x.fill();
  // head
  x.beginPath();
  x.arc(cx, cy, r, 0, Math.PI * 2);
  x.fillStyle = accent;
  x.fill();
  x.beginPath();
  x.arc(cx, cy, r - 9, 0, Math.PI * 2);
  x.fillStyle = "#fffaf0";
  x.fill();
  x.font = "108px sans-serif";
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(emoji, cx, cy + 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
