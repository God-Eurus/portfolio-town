// The village's houses: crooked timber and stone, steep roofs, candlelit windows.
// Each project gets a building that looks like its trade; filler cottages share one
// generator. All are built at the origin of a frame, front (door side) facing local
// +z, base at y = 0. The Gaurang HQ castle lives in landmarks.js.
import * as THREE from "three";
import { mute } from "./geo.js";

export const STONE = "#8b8782", STONE2 = "#726e6b", TIMBER = "#3b2a27", GOLD = "#d9a94a", CANDLE = "#f5a04a", CANDLE2 = "#ffb762", LEAF = "#4d7a4a";

export function shadeHex(hex, k) {
  const n = parseInt(hex.slice(1), 16), c = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));
  return "#" + ((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, "0");
}
let wn = 0; // walks through the painted rooms so neighbours differ
// lit window on a facade frame (local z = wall surface): deep surround, leaded panes, snow on the sill; point = gothic top
export function win(f, x, y, w = 1.2, h = 1.6, { frame = TIMBER, point, sill = true } = {}) {
  const T = 0.17, D = 0.3, m = frame === STONE || frame === STONE2 ? "stone" : "wood", lit = (wn = (wn + 1) % 7) !== 3, o = lit ? { glow: true, pane: wn % 4 } : { m: "plain", shade: 0 }, c = lit ? CANDLE : "#171a24";
  f.put(new THREE.PlaneGeometry(w, h), c, x, y + h / 2, 0.03, o);
  for (const e of [-1, 1]) f.box(T, h + T, D, frame, x + e * (w / 2 + T / 2), y - T, D / 2, { m });
  if (point) { const H = w * 0.8, L = Math.hypot(w / 2 + T, H + T), a = Math.atan2(w / 2 + T, H + T); f.put(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, H)])), "#8a4f22", x, y + h, 0.03, { glow: true }); for (const e of [-1, 1]) f.box(T, L, D, frame, x + e * (w / 2 + T / 2), y + h, D / 2, { m, rz: e * a }); }
  else f.box(w + T * 2, T, D, frame, x, y + h, D / 2, { m });
  f.box(0.045, h, 0.04, IRON, x, y, 0.06, { shade: 0 }); for (let i = 1; i < Math.max(2, Math.round(h / 0.5)); i++) f.box(w, 0.035, 0.04, IRON, x, y + (i * h) / Math.max(2, Math.round(h / 0.5)), 0.06, { shade: 0 });
  if (sill) { f.box(w + T * 2 + 0.22, 0.13, D + 0.18, frame, x, y - T, (D + 0.18) / 2, { m }); f.drift(w + 0.4, 0.4, 0.12, x, y - T + 0.13, D / 2 + 0.12); }
}
export const IRON = "#24252b";
export function door(f, x, color, { w = 1.7, h = 2.7, frame = STONE2 } = {}) { // planks, iron straps and a ring under a heavy lintel, with a lamp
  const c = shadeHex(color, 0.72), m = frame === STONE || frame === STONE2 ? "stone" : "wood"; for (let i = 0; i < 5; i++) f.box(w / 5 - 0.02, h + 0.2, 0.1, shadeHex(c, 0.92 + (i % 3) * 0.08), x - w / 2 + (i + 0.5) * (w / 5), 0.18, 0.05, { m: "wood" });
  for (const y of [0.7, h - 0.4]) f.box(w * 0.86, 0.1, 0.04, IRON, x, y, 0.12, { shade: 0 }); f.ring(0.11, 0.022, IRON, x + w * 0.33, 1.3, 0.14);
  for (const e of [-1, 1]) f.box(0.34, h + 0.5, 0.42, frame, x + e * (w / 2 + 0.17), 0, 0.2, { m }); f.box(w + 1.1, 0.42, 0.5, frame, x, h + 0.42, 0.24, { m }); f.drift(w + 1, 0.46, 0.14, x, h + 0.84, 0.26);
  f.box(w + 1.4, 0.18, 1.5, STONE, x, 0, 0.75, { m: "stone" }); f.box(w + 0.8, 0.16, 0.9, STONE, x, 0.18, 0.45, { m: "stone" });
  lantern(f, x + w / 2 + 0.75, 2.7, 0.5);
}
export function lantern(f, x, y, z) { // four-sided iron lamp on a bracket
  f.box(0.05, 0.05, 0.6, IRON, x, y + 0.66, z - 0.26); f.cyl(0.03, 0.22, 0.16, IRON, x, y + 0.44, z, { seg: 4, ry: 0.785 }); f.cyl(0.17, 0.13, 0.42, CANDLE2, x, y, z, { seg: 4, ry: 0.785, glow: true }); for (let i = 0; i < 4; i++) f.box(0.025, 0.46, 0.025, IRON, x + (i % 2 ? 0.115 : -0.115), y - 0.02, z + (i > 1 ? 0.115 : -0.115), { shade: 0 }); f.box(0.26, 0.05, 0.26, IRON, x, y - 0.05, z);
}
const wob = (x, y) => Math.sin(x * 1.7 + Math.sin(y * 1.3) * 1.9) * Math.cos(y * 2.1 + x * 0.6);
// old slate roof, ridge along local x: sagging slabs, bargeboards, icicles, and snow lying as real relief that thins to bare slate
export function gable(f, w, d, h, color, y, { over = 0.6, wall = "#cdb994" } = {}) {
  const half = d / 2, a = Math.atan2(h, half), L = (half + over) / Math.cos(a), W = w + over * 2, nx = Math.max(6, Math.round(W * 1.5)), nz = Math.max(5, Math.round(L * 1.7)), dull = mute(color), k = w * 3.1 + y;
  for (const s of [-1, 1]) {
    const S = f.sub(0, 0, 0, s < 0 ? Math.PI : 0), cy = y + h - (L / 2) * Math.sin(a) + 0.05, cz = (L / 2) * Math.cos(a);
    S.put(new THREE.BoxGeometry(W, 0.16, L), dull, 0, cy, cz, { rx: a, m: "slate", shade: 0 });
    const g = new THREE.PlaneGeometry(W + 0.1, L + 0.14, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Z = p.getZ(i), e = Math.min(1, (W / 2 + 0.05 - Math.abs(X)) * 4, (L / 2 + 0.07 - Math.abs(Z)) * 4); p.setY(i, e < 0.01 ? 0.02 : 0.08 + (0.17 + wob(X * 0.7 + k, Z * 0.8 + s) * 0.14 + wob(X * 1.9, Z * 1.7 + k) * 0.06) * e); } g.computeVertexNormals();
    S.put(g, "#e2e8f5", 0, cy, cz, { rx: a, m: "snow", shade: 0 });
    for (const e of [-1, 1]) S.box(0.12, 0.34, L, TIMBER, (e * W) / 2, cy - 0.3, cz, { rx: a, m: "wood" });
    const ey = y + h - L * Math.sin(a), ez = L * Math.cos(a); for (let i = 0; i < W * 1.6; i++) { const l = 0.18 + Math.abs(wob(i * 0.9 + k, s * 2)) * 0.75; S.put(new THREE.ConeGeometry(0.035, l, 4).rotateX(Math.PI), "#c6d6ea", -W / 2 + ((i + 0.5 + wob(i, k) * 0.4) / (W * 1.6)) * W, ey - l / 2 + 0.05, ez, { m: "plain", shade: 0 }); }
  }
  f.sub(0, y, 0, Math.PI / 2).tri(d, h, w - 0.1, wall, 0, 0, 0, { shade: 0.1 }); f.box(W + 0.05, 0.2, 0.34, "#dfe6f4", 0, y + h + 0.02, 0, { m: "snow", shade: 0 });
}
const muted = new THREE.Color(), hs = {};
// tall conical tower roof in slate with a plain iron finial
export function hat(f, x, y, z, r, h, color) {
  const c = mute(color); f.cyl(0.04, r * 1.08, h, c, x, y, z, { seg: 18, shade: 0.12, m: "slate" }); f.cyl(r * 1.08, r * 1.0, 0.22, STONE2, x, y - 0.16, z, { seg: 18, m: "stone" });
  f.cyl(0.02, 0.05, 1.1, IRON, x, y + h - 0.1, z, { seg: 5 }); f.ball(0.1, IRON, x, y + h + 0.35, z, { seg: 6 });
}
export function chimney(f, x, y, z, h = 2.4, n = 2) {
  f.box(0.6 + n * 0.4, h, 0.95, STONE2, x, y, z, { m: "stone" }); f.box(0.85 + n * 0.4, 0.2, 1.2, STONE, x, y + h, z, { m: "stone" });
  for (let i = 0; i < n; i++) f.cyl(0.13, 0.17, 0.6, "#7d5a4c", x + (i - (n - 1) / 2) * 0.42, y + h + 0.2, z, { seg: 9, m: "plain" }); f.drift(0.8 + n * 0.4, 1.1, 0.16, x, y + h + 0.2, z);
}
const planter = (f, x, z) => { f.cyl(0.5, 0.42, 1, "#5a4030", x, 0, z, { seg: 14, m: "wood" }); for (const y of [0.15, 0.75]) f.cyl(0.52, 0.52, 0.07, IRON, x, y, z, { seg: 14 }); f.drift(0.95, 0.95, 0.2, x, 1, z); }; // a rain barrel, frozen over
const sides = (f, w, d) => ({ front: f.sub(0, 0, d / 2, 0), back: f.sub(0, 0, -d / 2, Math.PI), right: f.sub(w / 2, 0, 0, Math.PI / 2), left: f.sub(-w / 2, 0, 0, -Math.PI / 2) });

// ---------- one house, many lives: every building in the village comes from here ----------
// front faces +z. ridge "x" shows the roof to the street, "z" shows the gable
export function house(f, { w, d, g = 3.6, floors = 1, up = 3.3, rh = 5, jetty = 0.45, timber = true, wall = "#c9bb9e", base = STONE, roof = "#4d5058", frame = TIMBER, ridge = "x", doorAt = 0, doorCol = "#4b5a4c", shop, point = false, stack = -0.28 }) {
  const j = timber ? jetty : 0, W = w + j, D = d + j * 2, H = floors * up, y = g, top = y + H, t = sides(f, W, D), b = sides(f, w, d), stone = !timber && guessStone(wall);
  f.box(w, g, d, base, 0, 0, 0, { m: base === wall && !stone ? "plaster" : "stone", shade: 0.28 }); f.box(W, H, D, wall, 0, y, 0, { m: stone ? "stone" : "plaster", shade: 0.12 }); f.box(w + 0.24, 0.5, d + 0.24, STONE2, 0, 0, 0, { m: "stone" });
  if (ridge === "x") gable(f, W, D, rh, roof, top, { wall }); else gable(f.sub(0, 0, 0, Math.PI / 2), D, W, rh, roof, top, { wall });
  if (timber) for (const k of ["front", "back", "left", "right"]) {
    const s = t[k], L = k === "front" || k === "back" ? W : D, n = Math.round(L / 1.9);
    for (let q = 0; q < floors; q++) { const Y = y + q * up; s.box(L + 0.16, 0.32, 0.26, TIMBER, 0, Y - 0.06, 0.03, { m: "wood" }); s.box(L + 0.1, 0.22, 0.18, TIMBER, 0, Y + up - 0.26, 0.03, { m: "wood" }); for (let i = 0; i <= n; i++) s.box(0.23, up, 0.18, TIMBER, -L / 2 + 0.11 + (i * (L - 0.22)) / n, Y, 0.02, { m: "wood" }); for (const e of [-1, 1]) s.box(0.18, up * 1.05, 0.12, TIMBER, e * (L / 2 - L / n / 2), Y - 0.02, 0.02, { m: "wood", rz: e * 0.5 }); }
    if ((k === "front") === (ridge === "z") || (k === "back") === (ridge === "z") && k !== "left" && k !== "right") if (ridge === "z" || k === "left" || k === "right") { for (let i = 1; i < 6; i++) { const u = i / 3 - 1; s.box(0.2, rh * (1 - Math.abs(u)) * 0.97, 0.14, TIMBER, (u * L) / 2, top, 0.02, { m: "wood" }); } s.box(L * 0.5, 0.2, 0.14, TIMBER, 0, top + rh * 0.48, 0.03, { m: "wood" }); }
  } else { const n = Math.floor(top / 0.62); for (const e of [-1, 1]) for (let i = 0; i < n; i++) b.front.box(i % 2 ? 0.85 : 0.55, 0.58, 0.14, STONE, e * (w / 2 - (i % 2 ? 0.4 : 0.25)), i * 0.62, 0.02, { m: "stone", shade: 0 }); for (let q = 0; q <= floors; q++) for (const k in b) b[k].box((k === "front" || k === "back" ? w : d) + 0.3, 0.22, 0.24, STONE2, 0, y + q * up - 0.16, 0.05, { m: "stone", shade: 0 }); }
  if (timber) for (let i = 0; i < 6; i++) b.front.box(0.26, 0.28, 0.95, TIMBER, -w / 2 + 0.4 + (i * (w - 0.8)) / 5, g - 0.32, 0.12, { m: "wood" });
  const n = Math.max(2, Math.round(W / 3.2)), z = timber ? 0.06 : 0; for (let q = 0; q < floors; q++) for (let i = 0; i < n; i++) win(t.front.sub(0, 0, z), -W / 2 + ((i + 0.5) * W) / n, y + q * up + 0.85, 1.15, up - 1.65, { frame, point });
  for (const k of ["left", "right"]) for (const e of [-1, 1]) { for (let q = 0; q < floors; q++) win(t[k].sub(0, 0, z), e * D * 0.22, y + q * up + 0.9, 1.05, up - 1.75, { frame, point }); if (e > 0) win(b[k], 0, 1.3, 1.1, 1.5, { frame }); }
  if (ridge === "z") win(t.front.sub(0, 0, z), 0, top + rh * 0.2, 1, 1.4, { frame, point: true });
  door(b.front, doorAt, doorCol, { frame, h: 2.7, w: 1.55 });
  if (shop) for (const [x0, x1] of shop.spans) shopfront(b.front, x0, x1, g, shop.color, shop.pane, frame); else for (const e of [-1, 1]) if (Math.abs(e * w * 0.32 - doorAt) > 2) win(b.front, e * w * 0.32, 1.25, 1.4, 1.5, { frame });
  if (stack !== null) chimney(f, stack * W, top + rh * 0.3, -D * 0.14, rh * 1.0, 2);
  return { w: W + 0.7, d: D + 0.5, h: top + rh * 0.92, top, W, D };
}
const guessStone = (c) => { muted.set(c).getHSL(hs, THREE.SRGBColorSpace); return hs.s < 0.14; };
function shopfront(F, x0, x1, g, color, pane, frame) { // joinery, stall riser and a row of tall panes with goods behind
  const w = x1 - x0, x = (x0 + x1) / 2, n = Math.max(1, Math.round(w / 1.25)), h = g - 2.15, o = { m: "wood", shade: 0.1 }; F.box(w + 0.3, 0.95, 0.5, color, x, 0, 0.25, o); F.box(w + 0.5, 0.14, 0.72, color, x, 0.95, 0.36, o); F.drift(w + 0.3, 0.44, 0.13, x, 1.09, 0.46);
  for (let i = 0; i < n; i++) F.put(new THREE.PlaneGeometry(w / n, h), CANDLE, x0 + ((i + 0.5) * w) / n, 1.05 + h / 2, 0.16, { glow: true, pane }); for (let i = 0; i <= n; i++) F.box(i % n ? 0.1 : 0.24, h, 0.4, color, x0 + (i * w) / n, 1.05, 0.22, o); F.box(w, 0.06, 0.12, color, x, 1.05 + h * 0.72, 0.22, { m: "wood", shade: 0 }); F.box(w + 0.5, 0.95, 0.42, color, x, 1.05 + h, 0.23, o); F.box(w + 0.7, 0.14, 0.7, color, x, 2 + h, 0.36, o);
}
const shopSign = (o, x, z, w, g) => ({ x, y: g - 0.62, z, w, h: 0.8 });

export const ROOFS = ["#4b4e57", "#554a49", "#474f50", "#5a5048", "#50505a", "#454a55"];
const WALLS = ["#c9b890", "#bdab8c", "#b5a893", "#c6b08c", "#aaa58f"];
export const cottage = (f, rng, i) => {
  const o = house(f, { w: 8.4 + rng() * 1.6, d: 7.4, floors: i % 3 === 0 ? 2 : 1, up: 3 + rng() * 0.3, rh: 4.6 + rng(), timber: i % 4 !== 1, wall: i % 4 === 1 ? "#8d8983" : WALLS[i % 5], roof: ROOFS[i % 6], ridge: i % 2 ? "z" : "x", doorAt: i % 2 ? -1.9 : 0, doorCol: ["#4a3038", "#2f434e", "#3d482e", "#553426"][i % 4], frame: i % 4 === 1 ? STONE : TIMBER });
  planter(f, o.w / 2 - 1.1, o.d / 2 + 0.3); return o;
};

// ---------- project buildings (id → builder). Each returns footprint, sign spot and door x ----------
export const SHOPS = {
  // interior design studio: timber-framed workshop with a wide showroom window
  thecraftings: (f) => { const G = 3.9, o = house(f, { w: 12.4, d: 8.6, g: G, rh: 6.2, roof: "#5a5048", doorAt: 4.4, doorCol: "#46523a", shop: { spans: [[-5.6, 2.6]], color: "#39442f", pane: 4 } }); for (const e of [-1, 1]) dormer(f, e * 3.1, G + 3.3, 4.9, WALLS[0], "#5a5048"); return { ...o, door: 4.4, sign: shopSign(o, -1.5, 4.8, 6.4, G) }; },
  // marketing house: tall, narrow and dark, with gilded shopfront joinery
  maison3: (f) => { const G = 4.1, o = house(f, { w: 9.2, d: 8.4, g: G, floors: 3, up: 3.2, rh: 6, timber: false, wall: "#5d5a60", base: "#4c4a50", roof: "#3f3d47", frame: STONE, ridge: "z", point: true, doorAt: 0, doorCol: "#3b2f45", shop: { spans: [[-4.2, -1.5], [1.5, 4.2]], color: "#3a2f42", pane: 6 } }); for (const e of [-1, 1]) f.sub(0, 0, 4.2).box(0.12, G - 0.4, 0.5, GOLD, e * 1.36, 0, 0.26, { shade: 0 }); return { ...o, sign: shopSign(o, 0, 4.85, 6.6, G) }; },
  // accounting: a counting-house with a columned porch
  razlot: (f) => {
    const w = 12.4, d = 8.4, o = house(f, { w, d, g: 4.4, floors: 1, up: 3.4, rh: 3.6, timber: false, wall: "#98938b", roof: "#474f50", frame: STONE, doorAt: 0, doorCol: "#23424a", stack: 0.36 }), F = f.sub(0, 0, d / 2), L = "#b3ada2";
    for (let i = 0; i < 3; i++) F.box(11.8 - i * 0.6, 0.2, 4 - i * 0.6, STONE, 0, i * 0.2, 1.9 - i * 0.3, { m: "stone" }); for (const x of [-4.3, -1.9, 1.9, 4.3]) { F.cyl(0.4, 0.48, 5.6, L, x, 0.9, 2.3, { seg: 18, m: "plaster" }); F.box(1.15, 0.32, 1.15, L, x, 0.6, 2.3, { m: "plaster" }); F.cyl(0.62, 0.42, 0.3, L, x, 6.4, 2.3, { seg: 18, m: "plaster" }); F.box(1.25, 0.24, 1.25, L, x, 6.7, 2.3, { m: "plaster" }); }
    F.box(11, 1.15, 3.1, L, 0, 6.94, 1.45, { m: "plaster" }); F.box(11.6, 0.22, 3.6, STONE, 0, 8.09, 1.5, { m: "stone" }); F.tri(11.4, 2.5, 3.2, L, 0, 8.3, 1.45, { m: "plaster" }); F.ring(0.6, 0.1, GOLD, 0, 9.1, 3.1); F.box(1.15, 0.1, 0.1, GOLD, 0, 9.05, 3.08); F.drift(10.6, 1.2, 0.2, 0, 8.3, 2.7);
    return { ...o, sign: { x: 0, y: 7.52, z: d / 2 + 3.03, w: 7.4, h: 0.9 }, extra: 3.6 };
  },
  // hospital: a stone infirmary with a clock-tower porch and a physic glasshouse
  medivoyage: (f) => {
    const x0 = -2.4, h = f.sub(x0, 0, 0), o = house(h, { w: 10.8, d: 8.6, g: 3.8, floors: 1, up: 3.5, rh: 5, timber: false, wall: "#a09d94", roof: "#46535a", frame: STONE, point: true, doorAt: -20, stack: 0.36 }), t = h.sub(0, 0, 4.1), TL = "#2c5a55";
    t.box(3.9, 12.6, 3.4, "#a09d94", 0, 0, 0, { m: "stone", shade: 0.25 }); for (const y of [3.9, 7.4, 12.4]) t.box(4.3, 0.26, 3.8, STONE2, 0, y, 0, { m: "stone" }); t.cyl(0.05, 3.1, 5.8, "#46535a", 0, 12.6, 0, { seg: 4, ry: Math.PI / 4, m: "slate" }); const c = t.sub(0, 0, 1.7); door(c, 0, TL, { frame: STONE, w: 1.7 }); win(c, 0, 8, 1.1, 1.3, { point: true, frame: STONE });
    c.cyl(0.95, 0.95, 0.14, "#1d2b2b", 0, 11.2, 0.06, { rx: Math.PI / 2, seg: 24 }); c.box(0.32, 1.2, 0.08, "#8fe0bd", 0, 10.6, 0.16, { glow: true }); c.box(1.2, 0.32, 0.08, "#8fe0bd", 0, 11.04, 0.16, { glow: true });
    const g = f.sub(5.9, 0, 0.4); g.box(5, 0.9, 7.2, STONE, 0, 0, 0, { m: "stone" }); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) g.sub((e * 4.9) / 2, 0, 0, (e * Math.PI) / 2).put(new THREE.PlaneGeometry(1.18, 2.3), "#9fd0a8", -2.95 + i * 1.18, 2.05, 0, { glow: true, pane: 7 }); for (let i = 0; i < 4; i++) g.put(new THREE.PlaneGeometry(1.2, 2.3), "#9fd0a8", -1.8 + i * 1.2, 2.05, 3.55, { glow: true, pane: 7 });
    for (let i = 0; i <= 6; i++) for (const e of [-1, 1]) g.box(0.1, 2.4, 0.1, IRON, e * 2.48, 0.9, -3.54 + i * 1.18, { shade: 0 }); for (let i = 0; i <= 4; i++) g.box(0.1, 2.4, 0.1, IRON, -2.4 + i * 1.2, 0.9, 3.58, { shade: 0 }); gable(g.sub(0, 0, 0, Math.PI / 2), 7.2, 5, 1.9, "#5a6a6c", 3.3, { over: 0.15, wall: "#5a6a6c" });
    return { w: 16.8, d: 11.4, h: 17, door: x0, sign: { x: x0, y: 5.6, z: 5.86, w: 3.7, h: 0.8 }, extra: 0.6 };
  },
  // luxury residences: a brick manor with corner towers and stone balconies
  treasure: (f) => {
    const w = 10.6, d = 8.6, B = "#7d5148", o = house(f, { w, d, g: 4, floors: 2, up: 3.5, rh: 5.4, timber: false, wall: "#8a8078", base: "#8a8078", roof: "#453f49", frame: STONE, point: true, doorAt: 0, doorCol: "#33252a" }), F = f.sub(0, 0, d / 2);
    for (const y of [4.45, 7.95]) { F.box(6.4, 0.22, 1.3, STONE, 0, y - 0.3, 0.65, { m: "stone" }); F.box(6.4, 0.1, 0.14, STONE2, 0, y + 0.72, 1.22, { m: "stone" }); for (let i = 0; i < 13; i++) F.cyl(0.07, 0.1, 0.8, STONE, -3.05 + i * 0.508, y - 0.08, 1.22, { seg: 7, m: "stone" }); F.drift(6.2, 0.3, 0.1, 0, y + 0.82, 1.22); }
    for (const [x, z, hh, r] of [[-w / 2, d / 2, 14.2, 1.7], [w / 2, d / 2, 12.6, 1.7]]) { const t = f.sub(x, 0, z); t.cyl(r, r * 1.08, hh, "#8a8078", 0, 0, 0, { seg: 18, m: "stone", shade: 0.25 }); t.cyl(r * 1.12, r * 1.12, 0.3, STONE2, 0, hh - 0.3, 0, { seg: 18, m: "stone" }); for (const y of [4.6, 8.1, hh - 2.6]) win(t.sub(0, 0, r * 1.04), 0, y, 0.7, 1.4, { point: true, frame: STONE }); hat(t, 0, hh, 0, r * 1.3, 5.4, "#453f49"); }
    return { ...o, w: w + 3.4, d: d + 3, h: 17, sign: { x: 0, y: 3.62, z: d / 2 + 0.58, w: 5, h: 0.8 }, extra: 0.8 };
  },
  // planned surgery: a pale, tidy clinic under a blue slate roof
  zoomedo: (f) => { const G = 3.8, o = house(f, { w: 11.4, d: 8.4, g: G, rh: 5.4, timber: false, wall: "#d6d0c0", base: "#d6d0c0", roof: "#41506e", frame: "#3c4f78", doorAt: 0, doorCol: "#30508a", shop: { spans: [[-5.2, -1.6], [1.6, 5.2]], color: "#2f4676", pane: 7 }, stack: 0.36 }); dormer(f, 0, G + 3.3, 4.4, "#d6d0c0", "#41506e"); return { ...o, sign: shopSign(o, 0, 4.86, 5.4, G) }; },
  // books and stationery: a deep-jettied corner shop, books in every pane
  curiocity: (f) => { const G = 4, o = house(f, { w: 10.2, d: 8.2, g: G, floors: 2, up: 3, rh: 5.8, jetty: 0.8, ridge: "z", wall: "#b7a07c", roof: "#4b4550", doorAt: 0, doorCol: "#6e3148", shop: { spans: [[-4.8, -1.5], [1.5, 4.8]], color: "#4a2438", pane: 5 } }); const H = f.sub(4.2, 0, 4.9); H.box(0.07, 0.07, 1.5, IRON, 0, 6.6, 0.7); const q = H.sub(0, 5.1, 1, Math.PI / 2); for (const e of [-1, 1]) q.box(0.62, 0.95, 0.1, "#8a3a52", e * 0.32, 0.3, 0, { ry: e * 0.4, m: "wood" }); return { ...o, sign: shopSign(o, 0, 5.02, 5.4, G) }; },
  // jewellery: a small dark-fronted boutique with a round corner turret
  piko: (f) => { const G = 4, o = house(f, { w: 8.6, d: 7.8, g: G, floors: 1, up: 3.3, rh: 5, timber: false, wall: "#94908c", roof: "#40434e", frame: STONE, point: true, doorAt: 0, doorCol: "#23242c", shop: { spans: [[-3.9, -1.45], [1.45, 3.9]], color: "#22232b", pane: 6 }, stack: 0.3 }), t = f.sub(-4.1, 0, 3.6); t.cyl(1.7, 0.5, 1.8, STONE2, 0, 2.6, 0, { seg: 18, m: "stone" }); t.cyl(1.7, 1.7, 5.4, "#94908c", 0, 4.4, 0, { seg: 18, m: "stone" }); for (const a of [-0.9, 0, 0.9]) win(t.sub(Math.sin(a - 0.5) * 1.7, 0, Math.cos(a - 0.5) * 1.7, a - 0.5), 0, 6.4, 0.75, 1.6, { point: true, frame: STONE }); hat(t, 0, 9.8, 0, 2.1, 4.8, "#40434e"); return { ...o, w: o.w + 1.4, sign: shopSign(o, 0, 4.48, 5, G) }; },
};
function dormer(f, x, y, z, wall, roof) { const m = f.sub(x, y, z - 1.6); m.box(1.9, 1.9, 2.4, wall, 0, 0, 0, { m: "plaster" }); win(m.sub(0, 0, 1.2), 0, 0.42, 0.95, 1, {}); gable(m.sub(0, 0, 0, Math.PI / 2), 2.6, 1.9, 1.5, roof, 1.9, { wall, over: 0.3 }); }
