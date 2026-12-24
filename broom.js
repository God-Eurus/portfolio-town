// The player's broom: free flight with a soft floor (ground, water, rooftops) and
// slide-along-walls collisions. Stepped at a fixed rate; the renderer blends the last
// two states so motion stays smooth at any refresh rate.
import * as THREE from "three";
import { FLY } from "./config.js";
import { Pile } from "./geo.js";
import { floorAt } from "./land.js";
import { makeCharacter } from "./characters.js";
import { giveWand } from "./magic.js";

const NOSE = 0.9; // two collision circles, front and back
export const HOVER = 1.2;

function broomShell() { // modelled facing +z
  const shell = new THREE.Group(), p = new Pile(), f = p.frame();
  f.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -1.3], [0.02, 0.03, -0.5], [-0.02, -0.01, 0.3], [0.02, 0.03, 1.1], [0, 0.09, 1.9]].map((v) => new THREE.Vector3(...v))), 24, 0.05, 8), "#6a4e36", 0, 0, 0, { m: "wood", shade: 0, dry: true }); f.ball(0.05, "#6a4e36", 0, 0.09, 1.9, { seg: 8, m: "wood", dry: true }); // hand-cut ash, never quite straight
  for (let i = 0; i < 46; i++) { const a = i * 2.4, q = Math.sqrt(i / 46), w = 0.16 + q * 0.1; f.put(new THREE.CylinderGeometry(0.009, 0.014, 1.25 + (i % 5) * 0.06, 3).rotateX(Math.PI / 2), i % 3 ? "#7a6040" : "#5e4830", Math.sin(a) * q * w, Math.cos(a) * q * w, -1.75, { m: "plain", dry: true, shade: 0, rx: Math.cos(a) * q * 0.12, ry: -Math.sin(a) * q * 0.12 }); } for (const z of [-1.2, -1.36]) f.ring(0.115, 0.022, "#8a6a3a", 0, 0, z, { m: "plain", dry: true });
  f.box(0.03, 0.34, 0.03, "#24252b", 0, -0.36, 1.75, { dry: true }); f.cyl(0.13, 0.1, 0.26, "#ffa84e", 0, -0.6, 1.75, { seg: 6, glow: true }); f.cyl(0.03, 0.17, 0.12, "#24252b", 0, -0.35, 1.75, { seg: 6, dry: true }); // lantern on the handle
  p.finish(shell, { receive: false });
  return shell;
}
function seat(shell, gltf, o) { const c = makeCharacter(gltf, { scale: 0.8, cut: "ride", ...o }); c.obj.position.set(0, -1.12, -0.35); shell.add(c.obj); c.actions.Sit_Chair_Idle?.play(); return c; }

export function buildBroom(start, gltf) {
  const group = new THREE.Group(), body = new THREE.Group(), shell = broomShell();
  let mixer = null, rider = null;
  if (gltf) { rider = seat(shell, gltf, { tint: "#6e2f3c" }); rider.cast = 0; rider.tip = giveWand(rider.obj); mixer = rider.mixer; }
  shell.rotation.y = Math.PI; body.add(shell); group.add(body); // modelled facing +z, flies toward -z
  const state = { x: start.x, y: HOVER, z: start.z, heading: start.heading, vx: 0, vy: 0, vz: 0, speed: 0, steer: 0 };
  return { group, body, mixer, rider, state, prev: { ...state }, view: { ...state }, pitch: 0, roll: 0 };
}

export function teleport(b, x, z, heading) {
  Object.assign(b.state, { x, z, y: floorAt(x, z) + HOVER, heading, vx: 0, vy: 0, vz: 0, speed: 0, steer: 0 });
  Object.assign(b.prev, b.state);
}

// push a circle out of one collider; returns {nx, nz, pen} or null
export function touch(x, z, rad, c) {
  const dx = x - c.x, dz = z - c.z;
  if (c.r !== undefined) {
    const d = Math.hypot(dx, dz), pen = rad + c.r - d;
    return pen > 0 ? { nx: d ? dx / d : 1, nz: d ? dz / d : 0, pen } : null;
  }
  const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c; // into the box's own axes
  const px = Math.max(-c.hw, Math.min(c.hw, lx)), pz = Math.max(-c.hd, Math.min(c.hd, lz));
  let ox = lx - px, oz = lz - pz, d = Math.hypot(ox, oz), pen;
  if (d > 0) { pen = rad - d; ox /= d; oz /= d; if (pen <= 0) return null; }
  else { // centre is inside: leave through the nearest face
    const ex = c.hw - Math.abs(lx), ez = c.hd - Math.abs(lz);
    if (ex < ez) { ox = Math.sign(lx) || 1; oz = 0; pen = ex + rad; } else { ox = 0; oz = Math.sign(lz) || 1; pen = ez + rad; }
  }
  return { nx: ox * c.c + oz * c.s, nz: -ox * c.s + oz * c.c, pen };
}

export function stepBroom(b, dt, input, colliders, unlocked) {
  const s = b.state, ev = { bump: 0, turbo: false };
  Object.assign(b.prev, s);
  let sin = Math.sin(s.heading), cos = Math.cos(s.heading), vf = s.vx * sin - s.vz * cos, vr = s.vx * cos + s.vz * sin;
  s.steer += (input.steer - s.steer) * (1 - Math.exp(-(input.steer ? 7 : 9) * dt));
  const turbo = unlocked && input.turbo && input.throttle > 0, top = FLY.max + (turbo ? FLY.boost : 0);
  ev.turbo = turbo && vf > FLY.max - 3;
  if (input.throttle > 0) vf += FLY.accel * (turbo ? 1.7 : 1) * Math.max(0.1, 1 - Math.max(0, vf) / (top * 1.12)) * input.throttle * dt;
  if (input.brake > 0) vf -= (vf > 0.3 ? FLY.brake : FLY.reverse) * input.brake * dt;
  const coast = !input.throttle && !input.brake;
  vf -= vf * (0.08 + (coast ? 0.7 : 0)) * dt;
  if (vf > top) vf += (top - vf) * (1 - Math.exp(-2.5 * dt)); // ease down, never snap
  vf = Math.max(-FLY.maxReverse, vf); if (coast && Math.abs(vf) < 0.12) vf = 0;
  vr *= Math.exp(-FLY.grip * dt);
  s.heading += FLY.turn * s.steer * (0.6 + 0.4 * Math.min(1, Math.abs(vf) / 8)) * dt;
  s.vx = sin * vf + cos * vr; s.vz = -cos * vf + sin * vr;
  s.vy += ((input.climb || 0) * FLY.climb - s.vy) * (1 - Math.exp(-4.5 * dt));
  s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt;

  const hit = (n, along) => {
    s.x += n.nx * n.pen; s.z += n.nz * n.pen; const vn = s.vx * n.nx + s.vz * n.nz;
    if (vn < 0) { s.vx -= n.nx * vn * 1.12; s.vz -= n.nz * vn * 1.12; ev.bump = Math.max(ev.bump, -vn); }
    s.heading += (n.nx * Math.cos(s.heading) + n.nz * Math.sin(s.heading)) * Math.min(n.pen, 0.3) * along * 0.45; // nudge the nose along the wall
  };
  sin = Math.sin(s.heading); cos = Math.cos(s.heading);
  let floor = Math.max(floorAt(s.x, s.z), floorAt(s.x + s.vx * 0.3, s.z + s.vz * 0.3)) + HOVER; // look ahead, so hills lift you early
  for (const c of colliders) {
    const reach = (c.r ?? c.hw + c.hd) + 3; if (Math.abs(s.x - c.x) > reach || Math.abs(s.z - c.z) > reach) continue;
    const h = c.h ?? 5;
    if (s.y > h - 0.8) { if (touch(s.x, s.z, 0.5, c)) floor = Math.max(floor, h + 0.9); continue; } // over it: the roof is a floor
    for (const k of [1, -1]) { const n = touch(s.x + sin * NOSE * k, s.z - cos * NOSE * k, FLY.radius, c); if (n) hit(n, k); }
  }
  if (s.y < floor) { s.y += (floor - s.y) * (1 - Math.exp(-14 * dt)); s.vy = Math.max(0, s.vy); }
  if (s.y > FLY.ceiling && s.y > floor) { s.y += (Math.max(FLY.ceiling, floor) - s.y) * (1 - Math.exp(-6 * dt)); s.vy = Math.min(0, s.vy); }
  const ox = s.x - FLY.cx, oz = s.z - FLY.cz, d = Math.hypot(ox, oz); // edge of the sky
  if (d > FLY.range) hit({ nx: -ox / d, nz: -oz / d, pen: d - FLY.range }, 1);
  s.speed = s.vx * Math.sin(s.heading) - s.vz * Math.cos(s.heading);
  return ev;
}

// blend the last two physics states (k = 0..1), lean into turns and bob gently
export function poseBroom(b, k, dt, t) {
  const { prev: p, state: s, view: v } = b;
  for (const f of ["x", "y", "z", "heading", "speed", "steer", "vy"]) v[f] = p[f] + (s[f] - p[f]) * k;
  const go = Math.min(1, Math.abs(v.speed) / 14), e = 1 - Math.exp(-6 * dt);
  b.group.position.set(v.x, v.y + Math.sin(t * 2.1) * 0.09 * (1 - go * 0.6), v.z); b.group.rotation.y = -v.heading;
  b.pitch += (v.vy * 0.045 - go * 0.05 - b.pitch) * e; b.roll += (-v.steer * (0.16 + 0.38 * go) - b.roll) * e;
  b.body.rotation.set(b.pitch, 0, b.roll); b.mixer?.update(dt); stream(b.rider, go, t, dt);
}

// the cape hangs when you hover and streams out as you pick up speed
function stream(c, go, t, dt) { const w = c?.obj.userData.lean; if (!w) return; const want = 0.02 + go * 0.62 + Math.sin(t * (2 + go * 5)) * (0.03 + go * 0.035); w.rotation.x += (want - w.rotation.x) * Math.min(1, dt * 5); w.rotation.z = Math.sin(t * 1.7) * 0.03; }

// other people out flying: the same riders and brooms as yours, each on a lazy circuit
export function buildFlyers(scene, people, { castle, course }) {
  if (!people[0]) return () => {};
  const all = ["#34506e", "#3f5f4c", "#6a5132", "#574468"].map((tint, i) => { const shell = broomShell(), c = seat(shell, people[i % people.length], { tint, hood: i > 1 }), tilt = new THREE.Group(), g = new THREE.Group(); shell.traverse((o) => { if (o.isMesh) o.castShadow = false; }); tilt.add(shell); g.add(tilt); scene.add(g); c.mixer.update(i * 0.7); return { g, tilt, c, i, roll: 0 }; });
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), where = (i, a, v) => { const [cx, cz, rx, rz, y] = i < 2 ? [castle.x, castle.z, 74, 52, 27] : [course.x, course.z, 33, 25, 13]; return v.set(cx + Math.sin(a) * rx + Math.sin(a * 2 + i) * 8, y + i * 2.5 + Math.sin(a * 3) * 3.2, cz + Math.cos(a) * rz); };
  return (t, dt, eye) => { for (const f of all) {
    const speed = f.i < 2 ? 0.15 : 0.3, a = t * (speed + f.i * 0.012) + f.i * 2.4; where(f.i, a, P); f.g.position.copy(P); f.g.visible = P.distanceTo(eye) < 240; if (!f.g.visible) continue;
    where(f.i, a + 0.03, Q).sub(P); const yaw = Math.atan2(Q.x, Q.z); let turn = yaw - (f.yaw ?? yaw); turn = Math.atan2(Math.sin(turn), Math.cos(turn)); f.yaw = yaw; f.g.rotation.y = yaw; f.roll += (Math.max(-0.6, Math.min(0.6, (-turn / Math.max(dt, 0.004)) * 0.9)) - f.roll) * Math.min(1, dt * 3); f.tilt.rotation.set(-Math.atan2(Q.y, Math.hypot(Q.x, Q.z)) * 0.8, 0, f.roll); f.c.mixer.update(dt); stream(f.c, 0.8, t + f.i * 3, dt);
  } };
}
