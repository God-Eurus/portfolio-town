// `npm test`: quick self-check of the road maths, collisions and car physics (no browser needed).
import { register } from "node:module";
import assert from "node:assert/strict";
const root = new URL("./vendor/", import.meta.url).href;
register("data:text/javascript," + encodeURIComponent(`export const resolve = (s, c, n) => s === "three" ? { url: "${root}three.module.js", shortCircuit: true, format: "module" } : s.startsWith("three/addons/") ? { url: "${root}addons/" + s.slice(13), shortCircuit: true, format: "module" } : n(s, c);
export const load = (u, c, n) => n(u, u.endsWith(".js") ? { ...c, format: "module" } : c);`));
const { loopAt, LOOP, sd, edge, LANES, TARN, floorAt, lakeQ, groundY } = await import("./land.js"), { touch, stepBroom, buildBroom } = await import("./broom.js"), { FLY, BUSINESSES } = await import("./config.js"), { hasRoom } = await import("./rooms.js"), { SHOPS } = await import("./buildings.js");

for (let s = 0; s < LOOP; s += 1.7) { const p = loopAt(s), q = loopAt(s + 0.01), o = loopAt(s, 5); assert(Math.abs(sd(p.x, p.z)) < 1e-6 && Math.hypot(p.x - q.x, p.z - q.z) < 0.02 && Math.abs(sd(o.x, o.z) - 5) < 1e-6, "road is one continuous loop"); }
const box = { x: 3, z: -2, hw: 4, hd: 2, c: Math.cos(0.7), s: Math.sin(0.7) };
for (let a = 0; a < 6.3; a += 0.2) for (const d of [0.2, 2, 3.9]) { const x = 3 + Math.sin(a) * d, z = -2 + Math.cos(a) * d, n = touch(x, z, 1, box); if (n) assert((touch(x + n.nx * n.pen, z + n.nz * n.pen, 1, box)?.pen ?? 0) < 1e-6, "one push clears a wall"); }
const go = { steer: 0, throttle: 1, brake: 0, climb: 0 }, fly = (at, input, secs, walls = [], each) => { const b = buildBroom(at); for (let i = 0; i < secs * 60; i++) { stepBroom(b, 1 / 60, input, walls, false); each?.(b.state); } return b.state; };
{ const b = buildBroom({ x: 0, z: 0, heading: 0 }); for (let i = 0; i < 600; i++) { b.state.x = b.state.z = 0; stepBroom(b, 1 / 60, go, [], false); } assert(b.state.speed > FLY.max * 0.9 && b.state.speed <= FLY.max + 0.01, "reaches top speed, never past it"); }
const wall = { x: 0, z: -12, hw: 9, hd: 2, c: 1, s: 0, h: 8 };
fly({ x: 0, z: 0, heading: 0.3 }, go, 5, [wall], (s) => assert(s.y > 7 || !touch(s.x, s.z, 0.4, wall), "never flies through a house"));
{ const s = fly({ x: 0, z: -12, heading: 0 }, { ...go, throttle: 0, climb: 1 }, 4); assert(s.y > 30, "climbs"); const b = buildBroom({ x: 0, z: -12, heading: 0 }); b.state.y = 25; for (let i = 0; i < 400; i++) stepBroom(b, 1 / 60, { ...go, throttle: 0, climb: -1 }, [wall], false); assert(Math.abs(b.state.y - 8.9) < 0.3 && Math.abs(b.state.x) < 0.1, "lands on a roof instead of falling in"); }
for (let h = 0; h < 6.3; h += 0.35) fly({ x: 0, z: 60, heading: h }, go, 25, [], (s) => { assert(s.y > floorAt(s.x, s.z) - 0.6, "never sinks into a hill"); assert(Math.hypot(s.x - FLY.cx, s.z - FLY.cz) < FLY.range + 1, "stays on the map"); });
assert(fly({ x: 0, z: 60, heading: 0 }, { ...go, climb: 1 }, 20).y < FLY.ceiling + 2, "sky has a ceiling");
assert(Math.hypot(TARN.x - FLY.cx, TARN.z - FLY.cz) + 40 < FLY.range, "the prison is within reach");
for (const k in LANES) for (const [x, z] of LANES[k]) { assert(edge(x, z) < -2, `${k} lane is open end to end`); if (lakeQ(x, z) > 1.15) assert(groundY(x, z) <= 0.01, `${k} lane is not buried`); }
for (const b of BUSINESSES) assert((SHOPS[b.id] || b.id === "hq") && hasRoom(b.id), `${b.id} has a building and a room`);
{ // on foot: walls stop you, water stops you, jumps come back down
  const { stepWalk } = await import("./walk.js"), stroll = (at, secs, walls, each, input = go) => { const w = { face: 0, vy: 0, grounded: true }, s = { x: at.x, z: at.z, y: floorAt(at.x, at.z) + 1.2, heading: at.heading, vx: 0, vz: 0 }, p = {}; for (let i = 0; i < secs * 60; i++) { stepWalk(w, s, p, 1 / 60, input, walls); each?.(s, w); } return s; };
  stroll({ x: 0, z: 0, heading: 0.3 }, 6, [wall], (s) => assert(!touch(s.x, s.z, 0.3, wall), "never walks through a wall"));
  for (let h = 0; h < 6.3; h += 0.5) stroll({ x: 40, z: -80, heading: h }, 20, [], (s) => assert(floorAt(s.x, s.z) > -1, "never walks into the lake"));
  let top = 0; const s = stroll({ x: 0, z: 60, heading: 0 }, 3, [], (q) => { top = Math.max(top, q.y); }, { ...go, throttle: 0, climb: 1 }); assert(top > 2.4 && top < 4 && s.y < 4, "jumps about head height");
}
{ // every way of answering the wandmaker gives a complete wand
  const { QUESTIONS, choose, describe } = await import("./wands.js"), seen = new Set(); for (let n = 0; n < 4 ** QUESTIONS.length; n++) { const p = QUESTIONS.map((_, q) => Math.floor(n / 4 ** q) % 4), w = choose(p), d = describe(w); assert(d.title && d.heart && d.trait && /^\d+[¼½¾]? inches$/.test(d.size) && !/undefined/.test(Object.values(d).join()), "wand is complete"); seen.add(w.first + w.second); } assert(seen.size >= 12, "answers lead to different wands");
  assert(hasRoom("wands") && hasRoom("boat"), "the hut and wand shop have rooms");
}
console.log("ok");
