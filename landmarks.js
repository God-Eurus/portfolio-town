// The big set pieces beyond the village. Each takes a context `c`:
// { pile(), scene, block(x,z,hw,hd,yaw,h), post(x,z,r,h), halo(x,y,z,size,colour), rng }
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { AREAS, SIGHTS, TARN, NORTH, LANES, laneD, groundY } from "./land.js";
import { win, door, gable, hat, lantern, chimney, shadeHex, STONE, STONE2, TIMBER, GOLD, CANDLE, CANDLE2 } from "./buildings.js";

const ROOF = "#434853", WALL = "#8e8a84", IRON = "#24252b";

function tower(f, x, z, r, h, rh, { seg = 12, lights = 3, roof = ROOF, y = 0 } = {}) {
  const t = f.sub(x, y, z);
  t.cyl(r, r * 1.12, h, WALL, 0, 0, 0, { seg, shade: 0.42 }); t.cyl(r * 1.22, r, 1.4, STONE2, 0, h - 1.4, 0, { seg }); t.cyl(r * 1.22, r * 1.22, 2.6, WALL, 0, h, 0, { seg });
  t.cyl(0.05, r * 1.55, rh, roof, 0, h + 2.6, 0, { seg, shade: 0.3 }); t.cyl(0.05, 0.05, 1.8, GOLD, 0, h + 2.4 + rh, 0, { seg: 4 });
  for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.2; slit(t.sub(Math.sin(a) * r * 1.2, h + 0.5, Math.cos(a) * r * 1.2, a), 0, 0, 0.55, 1.4); }
  for (let i = 0; i < lights; i++) for (const o of [-0.5, 0.6]) { const a = o + ((i * 7) % 5) * 0.16; slit(t.sub(Math.sin(a) * r * 1.03, 0, Math.cos(a) * r * 1.03, a), 0, h * (0.28 + (i * 0.6) / lights) + o * 2, 0.6, 1.7); }
}
let sn = 0; const slit = (f, x, y, w, h) => { const o = { m: "stone", shade: 0 }; f.put(new THREE.PlaneGeometry(w, h), CANDLE, x, y + h / 2, 0.08, { glow: true, pane: (sn = (sn + 1) % 4) }); f.put(new THREE.CircleGeometry(w / 2, 10, 0, Math.PI).scale(1, 1.5, 1), "#7a4319", x, y + h, 0.08, { glow: true }); for (const e of [-1, 1]) f.box(0.2, h + 0.1, 0.34, STONE2, x + e * (w / 2 + 0.1), y - 0.1, 0.1, o); f.box(w + 0.7, 0.18, 0.42, STONE2, x, y - 0.22, 0.12, o); f.put(new THREE.TorusGeometry(w / 2 + 0.1, 0.1, 4, 10, Math.PI).scale(1, 1.4, 1.6), STONE2, x, y + h, 0.1, o); if (w > 0.9) f.box(0.07, h + w * 0.6, 0.06, IRON, x, y, 0.11, { shade: 0 }); };
const crenels = (f, w, y, z, col = WALL) => { const n = Math.round(w / 1.8); for (let i = 0; i < n; i++) f.box(1, 0.9, 0.7, col, -w / 2 + (i + 0.5) * (w / n), y, z); };

// ---------- the castle: Gaurang HQ ----------
const moved = (c) => ({ ...c, block: (x, z, ...q) => c.block(x, z + NORTH, ...q), post: (x, z, ...q) => c.post(x, z + NORTH, ...q), halo: (x, y, z, ...q) => c.halo(x, y, z + NORTH, ...q), pile: () => { const p = c.pile(), f = p.frame.bind(p); p.frame = (x = 0, y = 0, z = 0, yaw = 0) => f(x, y, z + NORTH, yaw); return p; } });
export function castle(c0) {
  const c = moved(c0);
  const p = c.pile(), W = p.frame(), f = p.frame(0, 0, -264), A = { ...AREAS.court, z: AREAS.court.z - NORTH };
  // rock it stands on
  for (let i = 0; i < 26; i++) { const x = -78 + i * 6.2, z = -18 - 16 * Math.sin((i / 25) * Math.PI) + (i % 3) * 4; f.put(new THREE.IcosahedronGeometry(9 + (i % 4) * 2.5, 1).scale(1.2, 0.9, 1), "#5d5a58", x, -2 + (i % 5), z, { shade: 0.4 }); }
  // entrance keep
  f.box(24, 19, 18, WALL, 0, 0, 0, { shade: 0.35 }); f.box(25, 1, 19, STONE2, 0, 19, 0); crenels(f, 24, 20, 9); const F = f.sub(0, 0, 9);
  F.box(9, 13, 2.4, WALL, 0, 0, 0.6, { shade: 0.3 }); F.tri(10.4, 6.5, 2.8, ROOF, 0, 13, 0.6); F.tri(7.8, 4.8, 0.3, WALL, 0, 13, 2);
  const D = F.sub(0, 0.5, 1.85); door(D, 0, "#4a2f2a", { w: 4.2, h: 4.4, frame: GOLD }); F.box(9, 0.3, 4.4, STONE, 0, 0, 3.4); F.box(10.4, 0.18, 5.6, STONE, 0, 0, 3.6);
  D.cyl(1.7, 1.7, 0.2, STONE2, 0, 13.2, 0.05, { rx: Math.PI / 2, seg: 20 }); D.cyl(1.45, 1.45, 0.2, CANDLE, 0, 13.2, 0.12, { rx: Math.PI / 2, seg: 20, glow: true }); for (let i = 0; i < 6; i++) D.put(new THREE.BoxGeometry(0.12, 2.9, 0.1), IRON, 0, 13.2, 0.25, { rz: i * 0.524 });
  for (const e of [-1, 1]) { for (const y of [3, 11]) for (const x of [6.6, 9.8]) slit(F, e * x, y, 1.1, 4.2); F.box(1.7, 7.5, 0.12, "#39474b", e * 8.2, 8.6, 0.2, { shade: 0.2 }); F.tri(1.7, 1.2, 0.12, GOLD, e * 8.2, 16, 0.24); }
  // great hall, west: tall lancets between buttresses
  const G = f.sub(-32, 0, -1); G.box(40, 15, 15, WALL, 0, 0, 0, { shade: 0.35 }); gable(G, 40, 15, 11, ROOF, 15, { wall: WALL, over: 0.8 });
  for (let i = 0; i < 8; i++) { const x = -15 + i * 4.6, g = G.sub(0, 0, 7.5); if (i < 7) { g.box(2.2, 8.6, 0.14, STONE2, x + 2.3, 3.6, 0.02); for (let q = 0; q < 3; q++) g.put(new THREE.PlaneGeometry(1.8, 2.67), CANDLE, x + 2.3, 5.23 + q * 2.67, 0.15, { glow: true, pane: (i + q) % 4 }); g.tri(1.8, 2, 0.1, "#7a4319", x + 2.3, 11.9, 0.08, { glow: true }); g.box(0.12, 9, 0.1, STONE2, x + 2.3, 3.9, 0.16); for (const y of [6.4, 9]) g.box(1.8, 0.12, 0.1, STONE2, x + 2.3, y, 0.16); } g.box(0.9, 13, 1.6, STONE, x, 0, 0.6); g.cyl(0.02, 0.7, 3, STONE, x, 13, 0.8, { seg: 4 }); }
  // east wing and its cloister
  const E = f.sub(29, 0, -1); E.box(34, 20, 14, WALL, 0, 0, 0, { shade: 0.35 }); gable(E, 34, 14, 9, "#4a4263", 20, { wall: WALL }); for (let i = 0; i < 7; i++) for (const y of [2.4, 8.4, 14.4]) slit(E.sub(0, 0, 7.05), -13.5 + i * 4.5, y, 1.1, 2.6); chimney(E, 6, 26, -2, 6, 3); chimney(E, -8, 26, -2, 5, 2);
  // towers, front to back, getting taller
  for (const [x, z, r, h, rh, lights] of [[-12.5, 8, 2.8, 24, 11, 3], [12.5, 8, 2.8, 27, 11, 3], [-53, 5, 4, 22, 12, 3], [47, 6, 4.4, 28, 14, 3], [-34, -14, 4.4, 34, 15, 4], [24, -13, 4.6, 41, 17, 4], [-14, -15, 3.4, 47, 14, 4], [6, -20, 6.4, 58, 22, 6], [38, -17, 3, 36, 12, 3], [-62, -10, 5.4, 31, 16, 3], [60, -9, 3.6, 21, 11, 2]]) { tower(f, x, z, r, h, rh, { lights }); c.post(x, z - 264, r * 1.2, h + 3); }
  tower(f, 13.4, -19, 2.1, 9, 8, { y: 42, lights: 1 }); f.cyl(2.2, 0.2, 3.4, STONE2, 13.4, 38.8, -19, { seg: 10 }); // turret hung on the side of the great tower
  f.sub(-24, 27, -14.5).box(18, 2.4, 2.6, WALL).tri(18, 0.01, 0.01, WALL); for (let i = 0; i < 4; i++) f.box(1.4, 1.4, 0.2, CANDLE, -30 + i * 4, 27.6, -13.1, { glow: true }); // covered bridge between towers
  // gatehouse and curtain wall facing the viaduct
  const g = W.sub(0, 0, -197); for (const e of [-1, 1]) { tower(g, e * 7.6, 0, 2.6, 13, 8, { lights: 2 }); c.post(e * 7.6, -197, 3.1, 13); const w = g.sub(e * 18, 0, 1.5); w.box(18, 7, 2.4, WALL, 0, 0, 0, { shade: 0.35 }); crenels(w, 18, 7, 0.8); c.block(e * 18, -195.5, 9, 1.3, 0, 7); tower(g, e * 28, 2, 2.4, 10, 7, { lights: 1 }); c.post(e * 28, -195, 2.9, 10); }
  g.box(11, 3.4, 2.6, WALL, 0, 9, 0); crenels(g, 10, 12.4, 0.8); for (let i = 0; i < 7; i++) g.box(0.16, 2, 0.16, IRON, -4 + i * 1.33, 7.2, 0.3);
  // courtyard: paving, braziers, statues
  W.cyl(A.r + 0.6, A.r + 0.6, 0.3, "#76726e", A.x, -0.29, A.z, { seg: 48, shade: 0 });
  for (let i = 0; i < 150; i++) { const a = c.rng() * 6.283, r = Math.sqrt(c.rng()) * 25.5; W.box(1.5, 0.03, 1, i % 3 ? "#7c7873" : "#6b6864", Math.sin(a) * r, 0.0, A.z + Math.cos(a) * r, { ry: a, shade: 0 }); }
  for (const [x, z] of [[-9, -243], [9, -243], [-20, -234], [20, -234], [-15, -210], [15, -210]]) { const b = W.sub(x, 0, z); b.cyl(0.9, 1.1, 1.2, STONE2, 0, 0, 0, { seg: 8 }); b.cyl(0.9, 0.5, 0.7, IRON, 0, 1.2, 0, { seg: 8 }); b.cyl(0.02, 0.65, 1.7, "#ff9d3c", 0, 1.8, 0, { seg: 6, glow: true, top: "#ffe08a" }); c.post(x, z, 1.1, 2); c.halo(x, 2.6, z, 9, "#ff9d4a"); }
  c.block(0, -264, 16, 11.4, 0, 30); c.block(-34, -264, 24, 9, 0, 26); c.block(32, -264, 22, 9, 0, 28);
  for (const y of [14.4]) c.halo(0, y, -251, 12, "#ffbf66"); c.halo(6, 60, -276, 26, "#ffc777");
  p.finish(c.scene);
  return { x: 0, y: 8.1, z: -252.1 + NORTH, w: 7.4, h: 1.5 }; // sign spot
}

// ---------- stone viaduct over the lake ----------
export function viaduct(c0) {
  const c = moved(c0);
  const p = c.pile(), z0 = -90, bays = 8, L = 12.2, f = p.frame(0, 0, z0, Math.PI / 2); // local +x runs north along the bridge
  for (let i = 0; i < bays; i++) {
    const s = new THREE.Shape(); s.moveTo(0, -0.12); s.lineTo(L, -0.12); s.lineTo(L, -14); s.lineTo(L - 1.5, -14); s.lineTo(L - 1.5, -6); s.absarc(L / 2, -6, L / 2 - 1.5, 0, Math.PI, false); s.lineTo(1.5, -14); s.lineTo(0, -14); s.closePath();
    f.put(new THREE.ExtrudeGeometry(s, { depth: 10.4, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -5.2), WALL, i * L, 0, 0, { shade: 0.45 });
  }
  const len = bays * L; for (const e of [-1, 1]) {
    f.box(len + 1, 1.05, 0.5, STONE, len / 2, -0.1, e * 4.95); f.box(len + 1, 0.16, 0.8, STONE2, len / 2, 0.95, e * 4.95);
    for (let i = 0; i <= bays; i++) { f.box(1.3, 1.7, 1.3, STONE, i * L, -0.1, e * 4.95); const x = e * 4.95, z = z0 - i * L; lampTop(p.frame(x, 1.6, z), c, x, z); }
  }
  p.finish(c.scene);
}
export function lampTop(f, c, x, z, h = 2.2) { // iron post, four glass sides, a snow cap
  f.cyl(0.06, 0.085, h, IRON, 0, 0, 0, { seg: 8 }); f.cyl(0.14, 0.2, 0.5, IRON, 0, 0, 0, { seg: 8 }); f.cyl(0.11, 0.11, 0.09, IRON, 0, h * 0.42, 0, { seg: 8 }); f.box(0.7, 0.05, 0.05, IRON, 0, h - 0.35, 0);
  f.cyl(0.24, 0.15, 0.62, "#ffa84e", 0, h, 0, { seg: 4, ry: 0.785, glow: true, top: "#ffd48a" }); for (let i = 0; i < 4; i++) f.box(0.035, 0.66, 0.035, IRON, i % 2 ? 0.15 : -0.15, h - 0.02, i > 1 ? 0.15 : -0.15, { shade: 0 }); f.cyl(0.05, 0.32, 0.3, IRON, 0, h + 0.62, 0, { seg: 4, ry: 0.785 }); f.drift(0.4, 0.4, 0.12, 0, h + 0.78, 0); c.halo(x, f.m.elements[13] + h + 0.3, z, 4, "#ff9d4a", true);
}

// ---------- railway station: where every visitor arrives ----------
export function station(c) {
  const p = c.pile(), A = AREAS.station, f = p.frame(A.x, 0, A.z), Z = 21, GR = "#29443f", PL = "#4a3238";
  f.cyl(A.r + 0.4, A.r + 0.4, 0.3, "#76726e", 0, -0.29, 0, { seg: 44, shade: 0 }); for (let i = 0; i < 90; i++) { const a = c.rng() * 6.283, r = Math.sqrt(c.rng()) * 16; f.box(1.4, 0.03, 0.9, i % 3 ? "#7c7873" : "#6b6864", Math.sin(a) * r, 0, Math.cos(a) * r, { ry: a, shade: 0 }); }
  f.box(74, 1, 5.4, STONE, 0, -0.1, 15.6); f.box(74, 0.1, 0.5, "#e8d9a8", 0, 0.9, 18); c.block(0, A.z + 15.6, 37, 2.7, 0, 1);
  // station house with clock, canopy on iron posts
  const h = f.sub(-13, 0.9, 14.6, Math.PI); h.box(13, 4, 4.4, "#857069", 0, 0, 0, { shade: 0.3 }); gable(h, 13, 4.4, 3.4, "#474d58", 4, { wall: "#857069", rows: 5 }); door(h.sub(0, 0, 2.2), 0, GR); for (const x of [-4.4, 4.4]) win(h.sub(0, 0, 2.2), x, 1, 1.7, 1.9, { point: true, frame: "#e3d3ae" }); chimney(h, 4, 6, 0, 3, 2); c.block(-13, A.z + 14.6, 6.6, 2.4, 0, 8);
  const t = f.sub(3, 0.9, 15, Math.PI); t.box(2.6, 11, 2.6, "#857069", 0, 0, 0, { shade: 0.3 }); t.box(3, 0.4, 3, "#e3d3ae", 0, 7.4, 0); hat(t, 0, 11, 0, 2.3, 5, "#474d58", 0.05); for (const k of [0, Math.PI]) { const q = t.sub(0, 9.3, 0, k); q.cyl(1.05, 1.05, 0.1, CANDLE2, 0, 0, 1.28, { rx: Math.PI / 2, seg: 18, glow: true }); q.put(new THREE.BoxGeometry(0.1, 0.75, 0.06).translate(0, 0.35, 0), IRON, 0, 0, 1.42, { rz: 0.9 }); q.put(new THREE.BoxGeometry(0.08, 0.95, 0.06).translate(0, 0.45, 0), IRON, 0, 0, 1.42, { rz: -0.5 }); } c.halo(3, 10.2, A.z + 13, 9, "#ffd98f");
  for (let i = 0; i < 6; i++) { const x = 8 + i * 4.6; f.cyl(0.1, 0.14, 3.8, IRON, x, 0.9, 14.6, { seg: 6 }); lantern(f, x, 3.4, 14.3); c.halo(x, 3.6, A.z + 14.3, 5, "#ffb95e"); } f.box(27, 0.2, 4.4, GR, 19.5, 4.7, 15.4, { rx: 0.12 });
  // luggage waiting for its owner
  for (const [x, z, r] of [[8, 11.4, 0.3], [9.6, 11.8, -0.2]]) { const b = f.sub(x, 0, z, r); b.box(1.5, 0.9, 0.9, "#6b4430"); b.box(1.54, 0.12, 0.94, GOLD, 0, 0.36, 0); b.box(1.1, 0.5, 0.7, "#7a2e3c", 0.05, 0.9, 0); c.post(x, A.z + z, 0.9); }
  // track and train
  f.box(420, 0.5, 5, "#4b4552", 0, -0.42, Z); for (let i = 0; i < 90; i++) f.box(0.5, 0.14, 3.4, "#4a342c", -89 + i * 2, 0.06, Z, { shade: 0 }); for (const e of [-0.95, 0.95]) f.box(420, 0.16, 0.14, "#a7a3b3", 0, 0.18, Z + e, { shade: 0 });
  const wheel = (g, x, r) => { for (const e of [-1.1, 1.1]) { g.cyl(r, r, 0.2, IRON, x, 0.34 + r, e, { rx: Math.PI / 2, seg: 14 }); g.cyl(r * 0.4, r * 0.4, 0.24, GOLD, x, 0.34 + r, e, { rx: Math.PI / 2, seg: 8 }); } };
  const ep = c.pile(), e = ep.frame(A.x - 24, 0, A.z + Z); e.box(9.4, 0.5, 2.3, IRON, 0, 1.2, 0); e.put(new THREE.CylinderGeometry(1.15, 1.15, 6.4, 16).rotateZ(Math.PI / 2), GR, -1.2, 2.9, 0, { top: "#38564f" }); e.put(new THREE.CylinderGeometry(1.2, 1.2, 0.5, 16).rotateZ(Math.PI / 2), IRON, -4.5, 2.9, 0);
  for (const x of [-3, -0.8, 1.2]) e.put(new THREE.CylinderGeometry(1.19, 1.19, 0.16, 16).rotateZ(Math.PI / 2), GOLD, x, 2.9, 0); e.cyl(0.5, 0.3, 1.5, IRON, -3.4, 3.8, 0, { seg: 10 }); e.ball(0.5, GOLD, -0.6, 4.1, 0); e.box(2.6, 3.3, 2.5, GR, 3.2, 1.6, 0); e.box(3, 0.24, 2.9, IRON, 3.1, 4.9, 0); for (const k of [-1.27, 1.27]) e.box(1.2, 1.1, 0.06, CANDLE, 3.3, 3.2, k, { glow: true }); e.cyl(0.35, 0.35, 0.3, CANDLE2, -4.75, 4.2, 0, { rz: Math.PI / 2, seg: 10, glow: true });
  for (const x of [-2.2, 0, 2.2]) wheel(e, x, 0.8); wheel(e, -4, 0.42); e.put(new THREE.ConeGeometry(1.4, 1.3, 4).rotateY(Math.PI / 4).rotateZ(Math.PI / 2), IRON, -5.2, 0.9, 0); c.halo(-29, 4.3, A.z + Z, 12, "#ffe0a0");
  for (let k = 0; k < 4; k++) { const g = f.sub(-11.6 + k * 13, 0, Z); g.box(12, 0.4, 2.3, IRON, 0, 1.1, 0); g.box(12, 2.9, 2.6, PL, 0, 1.5, 0, { top: "#573c42" }); g.box(12.02, 0.16, 2.66, GOLD, 0, 2.3, 0); g.soft(12.2, 0.6, 2.8, "#3a3444", 0, 4.2, 0, { r: 0.25 }); for (let i = 0; i < 7; i++) for (const s of [-1.32, 1.32]) g.box(1, 1, 0.05, CANDLE, -4.8 + i * 1.6, 2.75, s, { glow: true, top: CANDLE2 }); for (const x of [-4, 4]) wheel(g, x, 0.5); }
  c.swap.engine = new THREE.Group(); ep.finish(c.swap.engine); c.scene.add(c.swap.engine);
  p.finish(c.scene);
  // smoke puffs, recycled
  const mat = new THREE.SpriteMaterial({ map: c.soft(), color: "#9a97a3", transparent: true, opacity: 0.4, depthWrite: false }), puffs = Array.from({ length: 12 }, () => { const m = new THREE.Sprite(mat); c.scene.add(m); return m; });
  return (t) => puffs.forEach((m, i) => { const k = (t * 0.1 + i / 12) % 1, q = (1.2 + k * 9) * Math.min(1, (1 - k) * 5, k * 12); m.scale.setScalar(Math.max(0.01, q)); m.position.set(A.x - 27.4 + k * 10 + Math.sin(i * 2.4) * k, 5.6 + k * 13, A.z + Z); });
}

// ---------- standing stones in the dark forest ----------
export function glade(c) {
  const p = c.pile(), A = AREAS.glade, BL = "#7fd8ff";
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * 6.283, x = A.x + Math.sin(a) * 15, z = A.z + Math.cos(a) * 15; if (laneD(x, z) < 6.5) continue;
    const h = 5 + ((i * 5) % 4), f = p.frame(x, -0.4, z, a + Math.PI); f.put(new THREE.CylinderGeometry(0.8, 1.2, h, 5).translate(0, h / 2, 0), "#6c6966", 0, 0, 0, { rz: ((i % 3) - 1) * 0.07, shade: 0.35 });
    for (let q = 0; q < 3; q++) f.put(new THREE.TorusGeometry(0.24, 0.05, 4, q + 3), BL, 0, 1.8 + q * 0.95, 1.02 - q * 0.06, { glow: true }); c.post(x, z, 1.3, h); c.halo(x - Math.sin(a), 2.7, z - Math.cos(a), 7, "#4fb8ff", true);
  }
  for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 8 + (i % 7); p.frame(A.x + Math.sin(a) * r, 0.02, A.z + Math.cos(a) * r, a).box(0.5, 0.04, 0.5, i % 4 ? "#5d5a70" : BL, 0, 0, 0, { glow: i % 4 === 0, shade: 0 }); }
  p.finish(c.scene);
}

// ---------- the ring course: hoops to fly through between timber watchtowers ----------
export function pitch(c) {
  const p = c.pile(), A = AREAS.pitch, rings = [], C = ["#5e2c35", "#8f7746", "#33425c", "#8d8b92", "#35503f", "#93865f", "#463a58", "#8a6440"];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283, x = A.x + Math.sin(a) * 42, z = A.z + Math.cos(a) * 42; if (laneD(x, z) < 11) continue;
    const y = Math.max(-1, groundY(x, z) - 1), f = p.frame(x, y, z, a + Math.PI), k = (i % 4) * 2, h = 9 + (i % 3) * 3;
    for (const [q, w] of [[-2, 0], [2, 0]]) for (const d of [-2, 2]) f.box(0.4, h, 0.4, TIMBER, q, w, d); for (const z of [-2, 2]) for (let y = 0; y < h - 2; y += 3) for (const e of [-1, 1]) f.box(0.16, 5, 0.12, TIMBER, e * 1.98, y, z + e * 0.07, { rz: e * 0.92 }); for (const e of [-2, 2]) for (let y = 0; y < h - 2; y += 3) f.sub(e, 0, 0, Math.PI / 2).box(0.16, 5, 0.12, TIMBER, 1.98, y, 0, { rz: 0.92 });
    f.box(5, 0.4, 5, TIMBER, 0, h, 0); for (const z of [-2.4, 2.4]) { f.box(5, 0.12, 0.12, TIMBER, 0, h + 1.4, z); for (let q = 0; q < 6; q++) f.box(0.1, 1.1, 0.1, TIMBER, -2.4 + q * 0.96, h + 0.3, z); } gable(f, 5, 5, 2.2, "#4b4e57", h + 4, { over: 0.4, wall: "#6a5a4a" }); for (const e of [-2.2, 2.2]) for (const d of [-2.2, 2.2]) f.cyl(0.1, 0.1, 4, TIMBER, e, h, d, { seg: 5 }); f.box(0.06, 2.4, 0.06, IRON, 0, h + 6, 0); f.box(1.5, 0.7, 0.04, C[k + 1], 0.78, h + 7.6, 0, { m: "plain", dry: true }); c.halo(x, y + h + 2, z, 8, "#ffb95e");
  }
  p.finish(c.scene);
  const at = [], E = LANES.east; for (const i of [11, 21, 31]) at.push([...E[i], Math.atan2(E[i + 1][0] - E[i][0], E[i + 1][1] - E[i][1])]);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.5; at.push([A.x + Math.sin(a) * 21, A.z + Math.cos(a) * 21, a + Math.PI / 2]); }
  const geo = new THREE.TorusGeometry(3.1, 0.2, 6, 26);
  for (const [x, z, yaw] of at) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#d9a94a" })); const y = rings.length < 3 ? 4 : 5 + ((rings.length * 4) % 11); m.position.set(x, y, z); m.rotation.y = yaw; c.scene.add(m); rings.push({ x, y, z, m, lit: false }); }
  return rings;
}

// ---------- brooms overhead ----------
export function riders(c) {
  const C = ["#7a2e3c", "#23356b", "#2f7a5a", "#8a6a2f"], out = C.map((col, i) => {
    const p = c.pile(), f = p.frame(), g = new THREE.Group(); // flies toward +z
    f.put(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 5).rotateX(Math.PI / 2), "#8a5f3c", 0, 0, 0.2); f.put(new THREE.ConeGeometry(0.4, 1.3, 7).rotateX(Math.PI / 2), "#b98a4a", 0, 0, -1.7);
    f.cyl(0.24, 0.5, 1.1, col, 0, 0, -0.1, { seg: 7, rx: 0.45 }); f.ball(0.3, "#e3b48f", 0, 1.3, 0.45, { seg: 8 }); f.cyl(0.55, 0.55, 0.05, col, 0, 1.46, 0.42, { seg: 9 }); f.cyl(0.02, 0.3, 0.9, col, 0, 1.48, 0.4, { seg: 7, rx: -0.3 }); f.put(new THREE.BoxGeometry(0.8, 0.05, 1.5), shadeHex(col, 0.7), 0, 0.75, -0.9, { rx: 0.25 });
    p.finish(g, { cast: false, receive: false }); g.scale.setScalar(1.5); c.scene.add(g); return g;
  });
  return (t) => out.forEach((g, i) => {
    const w = 0.16 + i * 0.02, a = t * w + i * 1.7, [cx, cz, rx, rz, y] = i < 2 ? [10, -205, 78, 55, 30] : [AREAS.pitch.x, AREAS.pitch.z, 34, 26, 12], b = a + 0.02, P = (q) => [cx + Math.sin(q) * rx, y + i * 3 + Math.sin(q * 3) * 4, cz + Math.cos(q) * rz], [x, h, z] = P(a), [x2, h2, z2] = P(b);
    g.position.set(x, h, z); g.rotation.set(-Math.atan2(h2 - h, Math.hypot(x2 - x, z2 - z)), Math.atan2(x2 - x, z2 - z), 0, "YXZ"); g.rotateZ(-0.3);
  });
}

// ---------- Gloamhold: a half-drowned drum of iron inside a crown of leaning basalt ----------
export function gloamhold(c) {
  const p = c.pile(), { x: X, z: Z } = TARN, f = p.frame(X, 0, Z), B = "#343845", B2 = "#4a5060", RUST = "#6e4636", TEAL = "#5fe0c8";
  for (let i = 0; i < 11; i++) { const a = i * 0.571, r = 12 + (i % 3) * 4; f.put(new THREE.IcosahedronGeometry(7 + (i % 4) * 1.6, 0).scale(1.2, 0.55, 1), B2, Math.sin(a) * r, -5, Math.cos(a) * r, { ry: i, shade: 0.5 }); }
  f.cyl(8.4, 9.6, 34, B, 0, -4, 0, { seg: 9, shade: 0.5 }); f.cyl(9.4, 8.6, 2.4, B2, 0, 29.4, 0, { seg: 9 }); for (const y of [4, 12, 20, 27]) f.cyl(9.5 - y * 0.03, 9.6 - y * 0.03, 0.9, RUST, 0, y, 0, { seg: 9 });
  for (let i = 0; i < 27; i++) { const a = ((i % 9) + 0.5) * 0.698, y = 7 + ((i / 9) | 0) * 8; if ((i * 7) % 5 === 1) continue; const g = f.sub(Math.sin(a) * 8.55, y, Math.cos(a) * 8.55, a); g.box(1.5, 0.7, 0.3, i % 4 ? "#14161e" : TEAL, 0, 0, 0, { glow: i % 4 === 0, shade: 0 }); } // slits, a few still lit
  const tops = []; for (let i = 0; i < 7; i++) { // the crown
    const a = i * 0.898 + 0.3, h = 26 + ((i * 5) % 7) * 3, r = 19, g = f.sub(Math.sin(a) * r, -5, Math.cos(a) * r, a), lean = i % 2 ? -0.2 : 0.13;
    g.cyl(1.2, 3, h, B, 0, 0, 0, { seg: 6, rx: lean, shade: 0.5 }); g.cyl(0.05, 1.25, 5, B2, 0, h * Math.cos(lean) - 0.2, h * Math.sin(lean), { seg: 6, rx: lean }); tops.push([Math.sin(a) * (r + h * Math.sin(lean) * 0.7), h * 0.7 - 5, Math.cos(a) * (r + h * Math.sin(lean) * 0.7)]); c.post(X + Math.sin(a) * r, Z + Math.cos(a) * r, 2.4, h - 8);
  }
  const V = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), e = new THREE.Euler();
  tops.forEach(([x, y, z], i) => { const a = Math.atan2(x, z), bx = Math.sin(a) * 8.6, bz = Math.cos(a) * 8.6; V.set(x - bx, y - 24, z - bz); const L = V.length(); e.setFromQuaternion(q.setFromUnitVectors(up, V.normalize())); f.cyl(0.22, 0.22, L, RUST, bx, 24, bz, { seg: 4, rx: e.x, ry: e.y, rz: e.z }); if (i % 2) f.box(1.8, 2.6, 1.8, IRON, (x + bx) / 2, (y + 24) / 2 - 3, (z + bz) / 2); }); // chains and hanging cages
  f.ball(2.3, TEAL, 0, 35.5, 0, { glow: true, seg: 10 }); for (let i = 0; i < 9; i++) f.cyl(0.14, 0.14, 7, IRON, Math.sin(i * 0.698) * 3.6, 31.6, Math.cos(i * 0.698) * 3.6, { seg: 4 }); f.cyl(0.6, 4, 2.2, IRON, 0, 38.4, 0, { seg: 9 });
  c.halo(X, 35.5, Z, 46, "#3fd8bc"); c.post(X, Z, 9.6, 32); p.finish(c.scene);

  // Ghosts of the prison. Model: "A hyperrealistic ghostly" by info.vedvyas (see assets/real/CREDITS.md),
  // restyled here: black cloth and legs lost in mist; the face is left as its author made it. Up close
  // each uses the detailed mesh; further off, one a tenth of the size.
  const clock = { value: 0 }, flock = []; let asked = false;
  const haunt = (src, open, seed) => {
    const m = src.clone(); m.transparent = true; m.color.set("#ffffff"); m.envMapIntensity = 0.3; m.roughness = 0.95; m.metalness = 0; m.side = THREE.DoubleSide;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uT: clock, uOpen: open, uSeed: { value: seed } });
      sh.vertexShader = "uniform float uT, uOpen, uSeed; varying vec3 vO;\n" + sh.vertexShader.replace("#include <begin_vertex>", `vec3 transformed = position; vO = position;
        { float k = smoothstep(.35, -1., position.y); transformed.x += sin(uT * 1.6 + position.y * 4. + uSeed) * .11 * k; transformed.z += (cos(uT * 1.2 + position.y * 3.4 + uSeed) * .08 - .30 - uOpen * .3) * k * k;
          float arm = smoothstep(.2, .5, abs(position.x)) * smoothstep(-.3, .1, position.y); transformed.y += arm * uOpen * .22; transformed.z += arm * uOpen * .2; } // hands come up as it lunges`);
      sh.fragmentShader = "uniform float uT, uOpen, uSeed; varying vec3 vO;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
        float lum = dot(diffuseColor.rgb, vec3(.3, .59, .11)), head = smoothstep(.150, .125, length((vO.xy - vec2(.003, .755)) * vec2(1.35, 1.))) * step(-.09, vO.z); // the face stays exactly as modelled
        diffuseColor.rgb = mix(vec3(lum) * vec3(.10, .11, .13), diffuseColor.rgb, max(head, smoothstep(.42, .47, abs(vO.x)))); // only the cloth is blackened`)
        .replace("#include <opaque_fragment>", `{ float rim = pow(clamp(1. - abs(dot(normalize(vViewPosition), normal)), 0., 1.), 2.6); outgoingLight += vec3(.10, .15, .18) * rim * (1. - head); if (!(dot(outgoingLight, vec3(1.)) < 1e4)) outgoingLight = vec3(0.); } // a cold edge, so black still reads at night
        #include <opaque_fragment>
        gl_FragColor.a = smoothstep(-.86, -.30, vO.y + sin(vO.x * 22. + uT * 1.4) * .05);`);
    }; m.customProgramCacheKey = () => "haunt" + !!src.map; return m;
  };
  const wake = async () => { // fetched only once someone flies this way
    asked = true; try {
      const L = new GLTFLoader(), mesh = async (n) => { let m; (await L.loadAsync("./assets/real/" + n)).scene.traverse((o) => { if (o.isMesh) m ??= o; }); return m; }, [near, far] = await Promise.all([mesh("ghost.glb"), mesh("ghost_far.glb")]);
      for (let i = 0; i < 7; i++) { const o = new THREE.Group(), open = { value: 0 }, a = new THREE.Mesh(near.geometry, haunt(near.material, open, i * 1.7)), b = new THREE.Mesh(far.geometry, haunt(far.material, open, i * 1.7)); a.visible = false; for (const m of [a, b]) { m.position.y = 1.55; m.scale.setScalar(1.75); m.renderOrder = 4; o.add(m); } c.scene.add(o); flock.push({ o, a, b, open, k: i, x: X + Math.sin(i) * 30, y: 8, z: Z + Math.cos(i) * 30, flee: 0 }); }
    } catch { /* an empty prison is still a prison */ }
  };
  let cool = 0;
  return {
    scatter(x, z) { for (const n of flock) if (Math.hypot(n.x - x, n.z - z) < 45) n.flee = 6; },
    update(t, dt, me) {
      const near = me ? Math.hypot(me.x - X, me.z - Z) : 1e9; let ev = null; cool -= dt; clock.value = t; if (!asked && near < 300) wake();
      for (const n of flock) {
        n.o.visible = near < 320 || !me; if (!n.o.visible) continue;
        const a = t * (0.13 + n.k * 0.008) + n.k * 0.898, r = 29 + (n.k % 3) * 6; let tx = X + Math.sin(a) * r, tz = Z + Math.cos(a) * r, ty = 3 + n.k * 3.6, v = 7;
        if ((n.flee -= dt) > 0) { tx = X + Math.sin(a) * 75; tz = Z + Math.cos(a) * 75; ty = 22; v = 26; } else if (near < 58) { tx = me.x + Math.sin(n.k * 0.9) * 2; ty = me.y - 1; tz = me.z + Math.cos(n.k * 0.9) * 2; v = 10; }
        const dx = tx - n.x, dy = ty - n.y, dz = tz - n.z, d = Math.hypot(dx, dy, dz) || 1, s = Math.min(1, (v * dt) / d); n.x += dx * s; n.y += dy * s; n.z += dz * s;
        n.o.position.set(n.x, n.y + Math.sin(t * 1.6 + n.k) * 0.5, n.z); n.o.rotation.set(0, Math.atan2(dx, dz), Math.sin(t * 0.9 + n.k * 2) * 0.09); const gap = me ? Math.hypot(me.x - n.x, me.y - n.y, me.z - n.z) : 1e9, want = near < 58 && n.flee <= 0 ? Math.min(1, Math.max(0, 1.5 - gap / 16)) : 0; n.open.value += (want - n.open.value) * Math.min(1, dt * 5); n.a.visible = gap < 26; n.b.visible = !n.a.visible;
        if (me && cool <= 0 && n.flee <= 0 && Math.hypot(me.x - n.x, me.y - n.y - 1, me.z - n.z) < 3.4) { cool = 3; ev = { kind: "warden", x: n.x, z: n.z }; }
      }
      return ev;
    },
  };
}

// ---------- Old Grumbleroot: a copper oak with a temper and a good throwing arm ----------
export function grumbleroot(c) {
  const { x: X, z: Z } = SIGHTS.root, Y = groundY(X, Z) - 0.3, p = c.pile(), f = p.frame(X, Y, Z, Math.atan2(-X, 101 - Z)), BK = "#5b4a40", BK2 = "#66544a", CU = ["#d08050", "#c98a55", "#b06a48"];
  f.cyl(2.2, 3.3, 7.5, BK, 0, 0, 0, { seg: 16, shade: 0.35, m: "bark" }); f.cyl(2, 2.2, 2.4, BK2, 0, 7.3, 0, { seg: 16, m: "bark" }); for (let i = 0; i < 7; i++) f.cyl(0.25, 1.1, 5, BK, Math.sin(i * 0.9) * 2.4, 0.3, Math.cos(i * 0.9) * 2.4, { seg: 5, rx: Math.cos(i * 0.9) * 1.25, rz: -Math.sin(i * 0.9) * 1.25 });
  for (const e of [-1, 1]) { f.ball(0.62, "#2a1c18", e * 1.05, 5.4, 2.05, { seg: 8 }); f.ball(0.17, "#ffa53d", e * 1.02, 5.4, 2.58, { seg: 8, glow: true }); f.box(1.7, 0.5, 0.6, BK2, e * 1.05, 6, 2.35, { rz: e * 0.38 }); } f.cyl(0.35, 0.6, 1.6, BK2, 0, 4.1, 2.6, { seg: 6, rx: 0.35 }); f.box(2.3, 0.4, 0.5, "#2a1c18", 0, 3.1, 2.65); for (const e of [-1, 1]) f.box(0.7, 0.4, 0.5, "#2a1c18", e * 1.3, 2.85, 2.5, { rz: e * 0.7 }); // brows, nose, scowl
  for (let i = 0; i < 9; i++) { const a = i * 0.698, o = i % 2 ? 0.75 : 0.35; f.cyl(0.25, 0.75, 5.5, BK, Math.sin(a) * 1.4, 8.6, Math.cos(a) * 1.4, { seg: 7, m: "bark", rx: Math.cos(a) * o, rz: -Math.sin(a) * o }); const v = new THREE.Vector3(Math.sin(a) * (1.6 + o * 3.4), 11.6 + (1 - o) * 2, Math.cos(a) * (1.6 + o * 3.4)).applyMatrix4(f.m); c.boughs.push({ x: v.x, y: v.y, z: v.z, s: 1.15 + (i % 3) * 0.2, rot: a, c: CU[i % 3] }); }
  p.finish(c.scene); c.post(X, Z, 3.6, Y + 15, 4);
  const q = c.pile(), a = q.frame(); a.cyl(0.45, 0.8, 5, BK, 0, 0, 0, { seg: 7 }); a.ball(0.7, BK2, 0, 5, 0, { seg: 7 }); a.cyl(0.3, 0.5, 3.4, BK2, 0, 5, 0, { seg: 6, rx: 0.9 }); for (let i = 0; i < 4; i++) a.cyl(0.05, 0.18, 1.5, BK, (i - 1.5) * 0.3, 7, 2.6, { seg: 4, rx: 0.7 + (i % 2) * 0.4, rz: (1.5 - i) * 0.3 }); 
  const src = new THREE.Group(); q.finish(src); const face = f.m, arms = [-1, 1].map((e) => { const o = src.clone(), h = new THREE.Group(); h.applyMatrix4(face.clone().multiply(new THREE.Matrix4().makeTranslation(e * 2.3, 6.2, 0.6))); o.rotation.z = -e * 0.85; h.add(o); c.scene.add(h); return { o, k: 0 }; });
  const geo = new THREE.IcosahedronGeometry(0.55, 1), mat = new THREE.MeshLambertMaterial({ color: "#eef3ff" }), balls = [0, 1, 2].map(() => { const m = new THREE.Mesh(geo, mat); m.visible = false; c.scene.add(m); return { m, t: 9, a: new THREE.Vector3(), b: new THREE.Vector3() }; });
  let next = 0, n = 0;
  return (t, dt, me) => {
    const d = me ? Math.hypot(me.x - X, me.z - Z) : 1e9; if (d > 170) return null;
    if (d < 34 && me.y < Y + 26 && t > next) { next = t + 1.5; const b = balls[n % 3], arm = arms[n++ % 2]; arm.k = 1; b.t = 0; arm.o.localToWorld(b.a.set(0, 7.5, 3)); b.b.set(me.x + me.vx * 0.9, me.y, me.z + me.vz * 0.9); b.m.visible = true; } // leads its target
    for (const [i, r] of arms.entries()) { r.k = Math.max(0, r.k - dt * 1.4); r.o.rotation.x = Math.sin(t * 0.9 + i * 2) * 0.12 - 0.5 * Math.sin(r.k * Math.PI) + r.k * 1.1; }
    let ev = null;
    for (const b of balls) { if (b.t > 1.2) { b.m.visible = false; continue; } b.t += dt; const k = b.t / 0.9; b.m.position.lerpVectors(b.a, b.b, k); b.m.position.y += Math.sin(Math.min(1, k) * Math.PI) * 4 - Math.max(0, k - 1) * 14; if (me && b.t > 0.3 && b.m.position.distanceTo(me) < 1.7) { b.t = 9; b.m.visible = false; ev = { kind: "snowball", x: b.a.x, z: b.a.z }; } }
    return ev;
  };
}

// ---------- the beastkeeper lives under a boat ----------
export function upturnedBoat(c) {
  const { x, z } = SIGHTS.boat, y = Math.max(0, groundY(x, z)) - 0.1, yaw = 2.5, p = c.pile(), f = p.frame(x, y, z, yaw), H = "#5a5148", H2 = "#6b6156", WD = "#6b4a35";
  f.box(10.5, 2.3, 5, "#8d8796", 0, 0, 0, { shade: 0.35 }); f.put(new THREE.SphereGeometry(1, 16, 7, 0, 6.2832, 0, Math.PI / 2).scale(7.6, 3.6, 3.7), H, 0, 2.1, 0, { shade: 0.35, top: H2, m: "wood" }); f.box(12.5, 0.45, 0.4, WD, 0, 5.4, 0); f.cyl(0.02, 0.5, 2.6, WD, 7, 3.2, 0, { seg: 4, rz: -0.5 });
  for (const e of [-1, 1]) f.box(14, 0.28, 0.3, "#d9c9a0", 0, 2.15, e * 3.45); f.box(1.7, 0.7, 0.12, "#3a6a70", -5, 2.9, 2.72);
  door(f.sub(0, 0, 2.55), 0, "#a8562f", { w: 1.8, h: 2.1 }); for (const x_ of [-3.2, 3.2]) { f.cyl(0.62, 0.62, 0.14, GOLD, x_, 1.3, 2.52, { rx: Math.PI / 2, seg: 14 }); f.cyl(0.48, 0.48, 0.16, CANDLE, x_, 1.3, 2.55, { rx: Math.PI / 2, seg: 14, glow: true }); }
  f.cyl(0.28, 0.32, 2.6, IRON, 3.4, 4.4, -0.8, { seg: 7 }); f.cyl(0.24, 0.28, 1.5, IRON, 3.6, 6.8, -0.8, { seg: 7, rz: -0.4 }); f.cyl(0.5, 0.5, 0.2, IRON, 4.15, 8.15, -0.8, { seg: 7 });
  const b = f.sub(-6.2, 0, 6.2, 0.7), W = "#8a7a68", W2 = "#6e6053"; b.ball(2.1, W2, 0, 1.2, 0, { sq: 0.72, seg: 18, top: W, m: "plain" }); for (let i = 0; i < 90; i++) { const a = i * 2.4, v = 0.1 + (i / 90) * 1.35; b.put(new THREE.ConeGeometry(0.2, 0.75, 4), i % 2 ? W2 : W, Math.sin(a) * Math.sin(v) * 2, 1.2 + Math.cos(v) * 1.42, Math.cos(a) * Math.sin(v) * 2, { m: "plain", rx: Math.cos(a) * (v + 1.2), rz: -Math.sin(a) * (v + 1.2) }); } b.ball(1.15, W, 1.9, 0.9, 1, { sq: 0.85, seg: 14, m: "plain" }); b.ball(0.5, "#6a5a68", 2.6, 0.65, 1.7, { seg: 8 }); for (const e of [-1, 1]) { const k = b.sub(1.9 + e * 0.75, 1.2, 1 - e * 0.55); k.ring(0.5, 0.15, "#8a7460", 0, 0.2, 0, { ry: 0.6 }); b.ball(0.5, W2, e * 0.9 + 0.4, 0.35, 1.7, { seg: 7 }); } b.ball(0.8, W2, -1.9, 0.6, -0.9, { seg: 8 }); // a woolly ram-ox, fast asleep
  for (let i = 0; i < 4; i++) f.cyl(0.4, 0.4, 0.9, "#8a5f3c", 5.8 + (i % 2) * 0.9, 0, 3.6 + ((i / 2) | 0) * 0.9, { seg: 9 }); c.swap.boat = new THREE.Group(); p.finish(c.swap.boat); c.scene.add(c.swap.boat);
  c.block(x, z, 5.6, 3.2, yaw, y + 5.6); const g = f.sub(0, 2, 4).m.elements; c.halo(g[12], y + 1.8, g[14], 9, "#ffb95e", true); const o = f.sub(-6.2, 0, 6.2).m.elements; c.post(o[12], o[14], 2.2, y + 2.4);
}

// ---------- Thistle & Rune ----------
export function wandShop(c, board) {
  const { x, z } = SIGHTS.wands, yaw = Math.PI / 2, p = c.pile(), f = p.frame(x, 0, z, yaw), T1 = "#7d7872", T2 = "#a89a80", CR = "#4a3a30";
  f.cyl(4.1, 4.2, 4.6, T1, 0, 0, 0, { seg: 6, ry: Math.PI / 6, shade: 0.3, m: "stone" }); f.cyl(4.4, 4.2, 0.4, CR, 0, 4.6, 0, { seg: 6, ry: Math.PI / 6 }); f.cyl(3.9, 4, 3.4, T2, 0, 5, 0, { seg: 6, ry: Math.PI / 6, shade: 0.2, m: "plaster" }); for (let i = 0; i < 6; i++) f.sub(Math.sin(i * 1.047) * 3.98, 0, Math.cos(i * 1.047) * 3.98, i * 1.047).box(0.28, 3.4, 0.3, TIMBER, 0, 5, -0.05); f.cyl(0.4, 4.9, 4.8, "#4b4e57", 0, 8.4, 0, { seg: 6, ry: Math.PI / 6, m: "slate" });
  const F = f.sub(0, 0, 3.55); door(F, 0, "#8a5a2f", { w: 1.5, h: 2.5, frame: GOLD });
  for (const e of [-1, 1]) { const s = f.sub(e * 3.15, 0, 1.75, e * 1.047); s.box(2.9, 2.5, 0.3, CR, 0, 0.9, 0.42); for (const q of [-0.65, 0.65]) s.put(new THREE.PlaneGeometry(1.3, 2.2), CANDLE, q, 2.15, 0.66, { glow: true, pane: 7 }); for (let i = 0; i < 6; i++) { s.cyl(0.03, 0.07, 1.3, ["#5a3a28", "#2a2530", "#8a5f3c"][i % 3], -1 + i * 0.4, 1.35, 0.72, { seg: 5, rz: (i % 2 ? 0.16 : -0.12) }); s.ball(0.08, ["#7a2e3c", "#23356b"][i % 2], -1 + i * 0.4, 1.32, 0.74, { seg: 5 }); } s.box(2.6, 0.08, 0.1, CR, 0, 2.1, 0.7); } // wands on show
  for (const a of [0.524, 1.571, -0.524, -1.571]) win(f.sub(Math.sin(a) * 3.56, 0, Math.cos(a) * 3.56, a), 0, 5.8, 1.2, 1.5, { frame: CR });
  const w = f.sub(0, 0, 4.1); w.box(0.07, 0.07, 1.5, IRON, 0, 6.7, 0.6); w.cyl(0.035, 0.1, 2.3, "#5a4030", 0, 4.3, 1.1, { seg: 7, rz: -0.35, m: "wood" }); w.ball(0.1, "#ffcf8a", 0.8, 6.5, 1.1, { seg: 7, glow: true }); // the shop sign is a wand on a bracket
  p.finish(c.scene); board("Olliwanders", 5, 0.95, x + 4.35, 4.05, z, yaw); c.post(x, z, 4.6, 12); c.halo(x + 5, 2.6, z, 9, "#ffb95e", true);
}

// ---------- The Moon Gate: a pair of stone rings, station to castle ----------
export function moonGates(c, board) {
  const p = c.pile(), geo = new THREE.CircleGeometry(2.55, 28), out = [], S = AREAS.station, K = AREAS.court;
  const at = [[S.x - 12.5, S.z - 3, 0.9, "The Moon Gate", { x: 0, z: K.z + 12, h: 0 }], [K.x + 13, K.z + 12, -2.3, "To the Station", { x: 0, z: S.z + 2, h: 0 }]];
  for (const [x, z, yaw, name, to] of at) {
    const f = p.frame(x, 0, z, yaw); f.box(6.4, 0.5, 1.9, STONE2, 0, 0, 0); for (let i = 0; i < 18; i++) { const a = i * 0.349; f.put(new THREE.BoxGeometry(1.02, 0.72, 0.9), STONE, Math.sin(a) * 2.9, 3.3 + Math.cos(a) * 2.9, 0, { rz: -a, shade: 0 }); } for (const e of [-1, 1]) f.cyl(0.5, 0.8, 2, STONE2, e * 2.7, 0.4, 0, { seg: 6 });
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#6f9fc4", transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })); m.position.set(x, 3.3, z); m.rotation.y = yaw; c.scene.add(m); c.halo(x, 3.3, z, 6, "#5f9ccc", true);
    f.box(4.3, 1, 0.16, TIMBER, 0, 6.6, 0); board(name, 4.1, 0.84, x + Math.sin(yaw) * 0.1, 7.1, z + Math.cos(yaw) * 0.1, yaw); for (const e of [-1, 1]) c.post(x + Math.cos(yaw) * 3.1 * e, z - Math.sin(yaw) * 3.1 * e, 0.5, 6);
    out.push({ x, z, m, to });
  }
  p.finish(c.scene); return out;
}
