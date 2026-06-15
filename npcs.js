// Townsfolk: low-poly walkers on sidewalk loops. They dodge the car and react to honks.
import * as THREE from "three";
import { PALETTE } from "./config.js";

function makePerson(rng) {
  const g = new THREE.Group();
  const skin = PALETTE.npcSkin[Math.floor(rng() * PALETTE.npcSkin.length)];
  const shirt = PALETTE.npcShirt[Math.floor(rng() * PALETTE.npcShirt.length)];
  const pants = PALETTE.npcPants[Math.floor(rng() * PALETTE.npcPants.length)];
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.4, 2, 8), mat(shirt));
  body.position.y = 0.98;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 7), mat(skin));
  head.position.y = 1.5;
  g.add(body, head);

  const limbs = { legs: [], arms: [] };
  const legGeo = new THREE.BoxGeometry(0.16, 0.52, 0.18);
  legGeo.translate(0, -0.26, 0);
  const armGeo = new THREE.BoxGeometry(0.12, 0.46, 0.14);
  armGeo.translate(0, -0.23, 0);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, mat(pants));
    leg.position.set(sx * 0.13, 0.62, 0);
    g.add(leg);
    limbs.legs.push(leg);
    const arm = new THREE.Mesh(armGeo, mat(shirt));
    arm.position.set(sx * 0.36, 1.26, 0);
    g.add(arm);
    limbs.arms.push(arm);
  }
  if (rng() < 0.35) {
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.24, 7), mat(PALETTE.npcShirt[Math.floor(rng() * 6)]));
    hat.position.y = 1.72;
    g.add(hat);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { g, limbs };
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

export function buildNPCs(scene, rng, rawPaths, count) {
  const paths = rawPaths.map(pathLengths);
  const npcs = [];
  const group = new THREE.Group();

  for (let i = 0; i < count; i++) {
    const { g, limbs } = makePerson(rng);
    const path = paths[i % paths.length];
    const npc = {
      g, limbs, path,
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
        n.limbs.arms[0].rotation.z = 2.5;
        n.limbs.arms[1].rotation.z = -2.5;
        n.g.position.y = Math.abs(Math.sin((1.2 - n.timer) * 9)) * 0.25;
        if (n.timer <= 0) {
          n.limbs.arms[0].rotation.z = n.limbs.arms[1].rotation.z = 0;
          n.g.position.y = 0;
          n.mode = "walk";
        }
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

      // limb swing + bob (skipped while reacting)
      if (n.mode !== "react") {
        const sw = Math.sin(n.phase) * 0.55;
        n.limbs.legs[0].rotation.x = sw;
        n.limbs.legs[1].rotation.x = -sw;
        n.limbs.arms[0].rotation.x = -sw * 0.8;
        n.limbs.arms[1].rotation.x = sw * 0.8;
        n.g.position.y = Math.abs(Math.sin(n.phase)) * 0.04;
      }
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
