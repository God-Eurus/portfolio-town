// The map, as pure maths: where roads, lake and open ground are. The village is a
// loop road at the origin; four lanes leave it and meet again at the castle.
import { WORLD } from "./config.js";
import { smooth } from "./geo.js";

const { hx, hz, r } = WORLD.loop;
export const LX = 2 * (hx - r), LZ = 2 * (hz - r), ARC = (Math.PI / 2) * r;
export const LOOP = 2 * (LX + LZ) + 4 * ARC, PLOTS = 16;

// Signed distance to the loop's centreline: negative on the green, positive outside.
export function sd(x, z) {
  const qx = Math.abs(x) - (hx - r), qz = Math.abs(z) - (hz - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}
const pt = (x, z, phi, off) => ({ x: x + Math.sin(phi) * off, z: z + Math.cos(phi) * off, phi });
// Point on the loop, starting south-west and heading east. phi = yaw of the outward normal.
export function loopAt(s, off = 0) {
  s = ((s % LOOP) + LOOP) % LOOP;
  for (const [len, q, sx, sz] of [[LX, 0, -1, 1], [LZ, 1, 1, 1], [LX, 2, 1, -1], [LZ, 3, -1, -1]]) {
    const base = (q * Math.PI) / 2, cx = sx * (hx - r), cz = sz * (hz - r);
    if (s <= len) { const nx = Math.sin(base), nz = Math.cos(base); return pt(cx + nx * r + nz * s, cz + nz * r - nx * s, base, off); }
    s -= len;
    if (s <= ARC) { const a = base + s / r, ex = cx + Math.cos(base) * len, ez = cz - Math.sin(base) * len; return pt(ex + Math.sin(a) * r, ez + Math.cos(a) * r, a, off); }
    s -= ARC;
  }
  return loopAt(0, off);
}

// ---------- lake ----------
export const LAKE = { x: 10, z: -178, rx: 105, rz: 42, y: -5.5 };
export const lakeQ = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz); // < 1 is water

// A second, colder lake out east with the prison on it. Only a broom gets there.
export const TARN = { x: 350, z: -285, rx: 88, rz: 80, y: -5.5 };
export const tarnQ = (x, z) => Math.hypot((x - TARN.x) / TARN.rx, (z - TARN.z) / TARN.rz);
// The castle and its bridge are modelled round their old spot; this moves them north.
export const NORTH = -40;
// ---------- open places ----------
export const AREAS = {
  station: { x: 0, z: 131, r: 17, name: "Platform 9/3.4" },
  glade: { x: -204, z: -56, r: 20, name: "The Standing Stones" },
  pitch: { x: 210, z: -56, r: 36, name: "The Ring Course" },
  court: { x: 0, z: -266, r: 27, name: "The Castle" },
};

// places worth a mention that are not part of the road network
export const SIGHTS = {
  gloam: { x: 350, z: -285, r: 62, name: "Azkaban. The Deatheaters dislike visitors: Patronus scatters them" },
  root: { x: -134, z: 96, r: 30, name: "The whomping willow. It throws snowballs" },
  boat: { x: -152, z: 22, r: 16, name: "The Upturned Boat, Hagrid's hut" },
  wands: { x: -24, z: 111, r: 9, name: "Olliwander, wandmaker" },
};
// ---------- lanes: smooth curves through a few points, sampled every ~3 units ----------
export const GATES = { south: 1, east: 5, north: 10, west: 13 }; // plots left empty for a lane
export const gateS = (k) => (GATES[k] + 0.5) * (LOOP / PLOTS);
const via = {
  south: [[0, 112], [0, 131]],
  north: [[-24, -110], [-6, -123], [0, -130], [0, -138], [0, -182], [0, -228], [0, -266]],
  west: [[-138, -8], [-174, -34], [-204, -56], [-216, -118], [-184, -190], [-116, -240], [-50, -262], [0, -266]],
  east: [[138, 4], [174, -26], [210, -56], [228, -120], [200, -194], [126, -242], [52, -262], [0, -266]],
};
export const LANE = 4; // half width
export const LANES = {};
const segs = []; // [ax, az, bx, bz, room at a, room at b]
const room = (x, z) => 3.3 + 8.7 * smooth(1.2, 1.5, lakeQ(x, z)); // how far off the lane you may stray: not at all on the viaduct
for (const k in via) {
  const s = gateS(k), a = loopAt(s), b = loopAt(s, 24), P = [[a.x, a.z], [b.x, b.z], ...via[k]], out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] ?? P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] ?? p2, n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 3);
    for (let j = 0; j < n; j++) { const t = j / n, f = (q) => 0.5 * (2 * p1[q] + (p2[q] - p0[q]) * t + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * t * t + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * t * t * t); out.push([f(0), f(1)]); }
  }
  out.push(P.at(-1)); LANES[k] = out;
  for (let i = 0; i < out.length - 1; i++) segs.push([...out[i], ...out[i + 1], room(...out[i]), room(...out[i + 1])]);
}
// distance to the nearest lane centre; with `free`, how far beyond its verge
export function laneD(x, z, free = false) {
  let best = 1e9;
  for (const [ax, az, bx, bz, ra, rb] of segs) {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t) - (free ? ra + (rb - ra) * t : 0); if (d < best) best = d;
  }
  return best;
}
// Signed distance to the edge of where you can drive: negative inside.
export function edge(x, z) {
  let e = Math.min(sd(x, z) - WORLD.bound, laneD(x, z, true));
  for (const k in AREAS) { const a = AREAS[k]; e = Math.min(e, Math.hypot(x - a.x, z - a.z) - a.r); }
  return e;
}

// ---------- ground ----------
export const PLAZA = 10;
export const onPath = (x, z) => Math.hypot(x, z) < PLAZA || (sd(x, z) < 0 && (Math.abs(x) < 2.6 || Math.abs(z) < 2.6));
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), u = smooth(0, 1, x - xi), v = smooth(0, 1, z - zi);
  return (hash(xi, zi) * (1 - u) + hash(xi + 1, zi) * u) * (1 - v) + (hash(xi, zi + 1) * (1 - u) + hash(xi + 1, zi + 1) * u) * v;
}
export function groundY(x, z) {
  const d = sd(x, z), q = lakeQ(x, z);
  if (Math.abs(d) < WORLD.walk + 0.5) return -0.3; // tucked under road and pavement so nothing z-fights
  if (onPath(x, z)) return -0.3 * smooth(3.4, 1.6, Math.min(Math.abs(x), Math.abs(z), Math.max(0, Math.hypot(x, z) - PLAZA + 2)));
  const e = edge(x, z);
  let y = smooth(5, 90, e) * (6 + 28 * noise(x * 0.018 + 5, z * 0.018 + 9)) + smooth(3, 16, e) * noise(x * 0.08, z * 0.08) * 1.6;
  y += smooth(95, 230, e) * (18 + 105 * noise(x * 0.013 + 31, z * 0.013 + 7) ** 1.4); // mountains
  y = y * smooth(1.12, 1.7, q) - 10 * smooth(1.14, 0.88, q);
  const w = tarnQ(x, z); y = y * smooth(1.08, 1.6, w) - 10 * smooth(1.12, 0.88, w);
  for (const a of [AREAS.station, AREAS.court]) if (Math.hypot(x - a.x, z - a.z) < a.r + 2) y = Math.min(y, -0.2);
  return q > 1.12 && e < 0 ? Math.min(y, -0.2 * smooth(LANE + 3, LANE + 1, laneD(x, z))) : y;
}
// lowest place to hover: ground, water, or the deck of the viaduct
export const floorAt = (x, z) => Math.max(laneD(x, z) < LANE + 1.2 ? 0 : LAKE.y, groundY(x, z));
export function surfaceAt(x, z) {
  if (Math.abs(sd(x, z)) < WORLD.walk || laneD(x, z) < LANE + 0.6) return "road";
  const { station: s, court: c } = AREAS;
  return onPath(x, z) || Math.hypot(x - s.x, z - s.z) < s.r || Math.hypot(x - c.x, z - c.z) < c.r ? "plaza" : "grass";
}
