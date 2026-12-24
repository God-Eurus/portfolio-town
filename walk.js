// On foot. Shares the broom's state (x, y, z, heading), so doors, map, camera and
// landmarks work the same whether you walk or fly. y is kept HOVER above the feet.
import * as THREE from "three";
import { HOVER, touch } from "./broom.js";
import { floorAt } from "./land.js";
import { makeCharacter } from "./characters.js";
import { giveWand } from "./magic.js";

const WADE = -1; // ground lower than this is open water

export function buildWalker(gltf) {
  const w = { on: false, face: 0, vy: 0, grounded: true, clip: null, cast: 0, tip: null };
  if (gltf) { const c = makeCharacter(gltf, { scale: 0.8, tint: "#6e2f3c" }); Object.assign(w, c); w.tip = giveWand(c.obj); c.obj.visible = false; }
  return w;
}
// input.steer turns the view as well as stepping sideways, so one hand is enough
export function stepWalk(w, s, prev, dt, input, colliders) {
  Object.assign(prev, s);
  const fwd = input.throttle - input.brake, side = input.steer, len = Math.hypot(fwd, side), run = input.turbo ? 9.5 : 5.2, sin = Math.sin(s.heading), cos = Math.cos(s.heading);
  let tx = 0, tz = 0;
  if (len > 0.12) {
    const k = (Math.min(1, len) / len) * run; tx = (sin * fwd + cos * side) * k; tz = (-cos * fwd + sin * side) * k;
    let d = Math.atan2(tx, -tz) - w.face; d = Math.atan2(Math.sin(d), Math.cos(d)); w.face += d * (1 - Math.exp(-11 * dt)); s.heading += side * 1.5 * dt;
  }
  const e = 1 - Math.exp(-(w.grounded ? 11 : 2.5) * dt); s.vx += (tx - s.vx) * e; s.vz += (tz - s.vz) * e;
  const nx = s.x + s.vx * dt, nz = s.z + s.vz * dt, foot = s.y - HOVER;
  if (floorAt(nx, s.z) > WADE) s.x = nx; else s.vx = 0; // stop at the water's edge
  if (floorAt(s.x, nz) > WADE) s.z = nz; else s.vz = 0;
  let floor = floorAt(s.x, s.z);
  for (const c of colliders) {
    const reach = (c.r ?? c.hw + c.hd) + 2; if (Math.abs(s.x - c.x) > reach || Math.abs(s.z - c.z) > reach) continue;
    const h = c.h ?? 5; if (foot > h - 0.6) { if (touch(s.x, s.z, 0.3, c)) floor = Math.max(floor, h); continue; } // standing on it
    const n = touch(s.x, s.z, 0.45, c); if (n) { s.x += n.nx * n.pen; s.z += n.nz * n.pen; const v = s.vx * n.nx + s.vz * n.nz; if (v < 0) { s.vx -= n.nx * v; s.vz -= n.nz * v; } }
  }
  if (w.grounded && input.climb > 0) { w.vy = 8.5; w.grounded = false; }
  w.vy -= 21 * dt; let y = foot + w.vy * dt;
  if (y <= floor || (w.grounded && y - floor < 0.6)) { y = foot < floor ? foot + (floor - foot) * (1 - Math.exp(-18 * dt)) : floor; w.vy = 0; w.grounded = true; } else w.grounded = false;
  s.y = y + HOVER; s.vy = 0; s.speed = 0; s.steer = 0; w.pace = Math.hypot(s.vx, s.vz);
}
// can the rider step off here?
export const dryAt = (x, z) => floorAt(x, z) > WADE;

export function poseWalker(w, broom, dt, t) {
  const { view: v, group, body } = broom; if (!w.obj) return;
  w.obj.position.set(v.x, v.y - HOVER, v.z); w.obj.rotation.y = Math.PI - w.face;
  const name = !w.grounded || w.pace < 0.4 ? "Idle" : w.pace > 7 ? "Running_A" : "Walking_A", a = w.actions[name]; a.timeScale = name === "Walking_A" ? w.pace / 3.6 : 1;
  if (a !== w.clip) { a.reset().play(); if (w.clip) a.crossFadeFrom(w.clip, 0.18, false); w.clip = a; }
  raiseArm(w, dt, true); w.mixer.update(dt);
  // the broom drifts along at your left
  const back = -0.3, out = -2.1, sin = Math.sin(v.heading), cos = Math.cos(v.heading), k = 1 - Math.exp(-3.2 * dt), p = (w.pet ??= new THREE.Vector3().copy(group.position));
  p.x += (v.x - sin * back + cos * out - p.x) * k; p.z += (v.z + cos * back + sin * out - p.z) * k; p.y += (v.y + 0.25 + Math.sin(t * 1.9) * 0.12 - p.y) * k; group.position.copy(p); body.rotation.set(0.12, 0, Math.sin(t * 1.3) * 0.06);
}
// wand arm: laid over whatever the rest of the body is doing
export function raiseArm(c, dt, hold = false) {
  const a = c.actions?.Cast; if (!a) return; c.cast = Math.max(0, c.cast - dt);
  const k = Math.min(1, c.cast / 0.22, (0.75 - c.cast) / 0.1); if (!a.isRunning()) a.play(); a.setEffectiveWeight(Math.max(0, k) * 400);
  if (hold) { const r = c.actions.Ready; if (!r.isRunning()) r.play(); r.setEffectiveWeight(20); }
}
