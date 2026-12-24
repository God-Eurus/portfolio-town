// Townsfolk: low-poly walkers on sidewalk loops. They dodge the car and react to honks.
import * as THREE from "three";
import { PALETTE } from "./config.js";
import { makeCharacter } from "./characters.js";

// what each NPC mode looks like when the townsperson is a rigged KayKit character
const CLIP = { walk: "Walking_A", pause: "Idle", flee: "Running_A", return: "Running_A", react: "Cheer" };
function setClip(n) {
  const a = n.char.actions[CLIP[n.mode]];
  if (!a || a === n.clip) return;
  a.reset().play();
  if (n.clip) a.crossFadeFrom(n.clip, 0.25, false);
  n.clip = a;
}

function pathLengths(pts) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segs.push({ a, b, L, start: total });
    total += L;
  }
  return { segs, total };
}

function pointAt(path, d) {
  d = ((d % path.total) + path.total) % path.total;
  for (const s of path.segs) {
    if (d <= s.start + s.L) {
      const t = (d - s.start) / s.L;
      return [s.a[0] + (s.b[0] - s.a[0]) * t, s.a[1] + (s.b[1] - s.a[1]) * t,
              (s.b[0] - s.a[0]) / s.L, (s.b[1] - s.a[1]) / s.L];
    }
  }
  const s = path.segs[0];
  return [s.a[0], s.a[1], 1, 0];
}

export function buildNPCs(scene, rng, rawPaths, count, chars = {}) {
  const paths = rawPaths.map((p) => ({ ...pathLengths(p), y: Math.hypot(...p[0]) > 60 || Math.hypot(...p[0]) < 10 ? 0.05 : 0.16 })); // pavement is a step up
  const npcs = [];
  const group = new THREE.Group();
  const kinds = ["Rogue", "Mage"].filter((k) => chars[k]);

  for (let i = 0; i < count; i++) {
    if (!kinds.length) break; // models failed to load: a quiet town is still a town
    // same few rigs, each tinted a soft shirt colour so the crowd doesn't look cloned
    const tint = new THREE.Color(PALETTE.robe[i % PALETTE.robe.length]);
    const char = makeCharacter(chars[kinds[i % kinds.length]], { scale: 0.72 + rng() * 0.08, tint, hood: i % 3 !== 0 });
    const g = char.obj;
    const path = paths[i % paths.length];
    const npc = {
      g, path, char, clip: null,
      d: rng() * path.total,
      dir: rng() < 0.5 ? 1 : -1,
      speed: 1 + rng() * 0.6,
      phase: rng() * 10,
      mode: "walk",          // walk | pause | react | flee
      timer: 1 + rng() * 4,
      fleeX: 0, fleeZ: 0,
      x: 0, z: 0,
    };
    const [px, pz] = pointAt(path, npc.d);
    npc.x = px; npc.z = pz;
    group.add(g);
    npcs.push(npc);
  }
  scene.add(group);

  function update(dt, t, carX, carZ, carSpeed) {
    for (const n of npcs) {
      const distCar = Math.hypot(n.x - carX, n.z - carZ);

      // car bearing down → scatter
      if (n.mode !== "flee" && distCar < 5 && Math.abs(carSpeed) > 5) {
        n.mode = "flee";
        n.timer = 1.1;
        const d = distCar || 0.01;
        n.fleeX = (n.x - carX) / d;
        n.fleeZ = (n.z - carZ) / d;
      }

      if (n.mode === "flee") {
        n.x += n.fleeX * 4.2 * dt;
        n.z += n.fleeZ * 4.2 * dt;
        n.g.rotation.y = Math.atan2(n.fleeX, n.fleeZ);
        n.phase += 13 * dt;
        n.timer -= dt;
        if (n.timer <= 0) n.mode = "return";
      } else if (n.mode === "return") {
        const [px, pz] = pointAt(n.path, n.d);
        const dx = px - n.x, dz = pz - n.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.2) n.mode = "walk";
        else {
          n.x += (dx / d) * 1.8 * dt;
          n.z += (dz / d) * 1.8 * dt;
          n.g.rotation.y = Math.atan2(dx, dz);
          n.phase += 7 * dt;
        }
      } else if (n.mode === "react") {
        n.timer -= dt;
        if (n.timer <= 0) n.mode = "walk";
      } else if (n.mode === "pause") {
        n.timer -= dt;
        if (n.timer <= 0) { n.mode = "walk"; n.timer = 4 + (n.phase % 5); }
      } else {
        n.d += n.dir * n.speed * dt;
        const [px, pz, tx, tz] = pointAt(n.path, n.d);
        n.x = px; n.z = pz;
        n.g.rotation.y = Math.atan2(tx * n.dir, tz * n.dir);
        n.phase += n.speed * 4.6 * dt;
        n.timer -= dt;
        if (n.timer <= 0) { n.mode = "pause"; n.timer = 1 + (n.phase % 2); }
      }

      setClip(n);
      if (n.mode === "walk" && n.clip) n.clip.timeScale = n.speed / 1.5; // feet match ground speed
      n.g.visible = n.g.matrixWorldAutoUpdate = distCar < 130; if (distCar < 60) n.char.mixer.update(dt); // too far to see the legs move
      n.g.position.y = n.path.y;
      n.g.position.x = n.x;
      n.g.position.z = n.z;
    }
  }

  function honkAt(x, z) {
    for (const n of npcs) {
      if (Math.hypot(n.x - x, n.z - z) < 13 && n.mode !== "flee") {
        n.mode = "react";
        n.timer = 1.2;
      }
    }
  }

  return { npcs, update, honkAt };
}
