// Town builder. Ground/roads/fountain/trees/clouds are procedural; buildings,
// the car, and street props come from the KayKit City Builder Bits kit (CC0),
// loaded via assets.js. KayKit clones live in `kit`; procedural bits merge into
// a few draw calls.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { WORLD, PALETTE, BUSINESSES } from "./config.js";
import { makeAwning, makeSign, makeBadge } from "./textures.js";

const C = (hex) => new THREE.Color(hex);

function paint(geo, color) {
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  const c = C(color);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return geo;
}

const box = (w, h, d, color) => paint(new THREE.BoxGeometry(w, h, d), color);

function place(geo, x, y, z, rotY = 0) {
  if (rotY) geo.rotateY(rotY);
  geo.translate(x, y, z);
  return geo;
}

export function buildTown(scene, rng, textures, assets) {
  const statics = [];   // vertex-colored standard material
  const brights = [];   // unlit "glass/water/light" pieces
  const skirts = [];    // soft fake AO under buildings
  const colliders = [];
  const shops = [];
  const kit = new THREE.Group(); // KayKit model clones
  scene.add(kit);

  // ---------- ground ----------
  textures.grass.repeat.set(34, 34);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(480, 480),
    new THREE.MeshStandardMaterial({ map: textures.grass, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---------- roads ----------
  const R = WORLD.ringRadius, RH = WORLD.roadHalf;
  const roadMat = new THREE.MeshStandardMaterial({ map: textures.road, roughness: 1 });
  const roadGroup = new THREE.Group();

  function strip(cx, cz, len, alongZ) {
    const g = new THREE.PlaneGeometry(len, RH * 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * (len / 10));
    g.rotateX(-Math.PI / 2);
    if (alongZ) g.rotateY(Math.PI / 2);
    const m = new THREE.Mesh(g, roadMat);
    m.position.set(cx, 0.02, cz);
    m.receiveShadow = true;
    roadGroup.add(m);
  }
  function patch(cx, cz) {
    const g = new THREE.PlaneGeometry(RH * 2, RH * 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 0.05 + uv.getX(i) * 0.9);
      uv.setY(i, 0.15 + uv.getY(i) * 0.28); // clean band of the tile: no dashes, no edge lines
    }
    g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, roadMat);
    m.position.set(cx, 0.02, cz);
    m.receiveShadow = true;
    roadGroup.add(m);
  }
  for (const s of [-1, 1]) {
    strip(-50, s * R, 90, false); strip(50, s * R, 90, false);
    strip(s * R, -50, 90, true);  strip(s * R, 50, 90, true);
    patch(0, s * R); patch(s * R, 0);
    patch(s * R, -R); patch(s * R, R);
  }
  for (const s of [-1, 1]) {
    strip(0, s * 59.5, 71, true);
    strip(s * 59.5, 0, 71, false);
  }
  scene.add(roadGroup);

  // ---------- plaza ----------
  textures.plaza.repeat.set(6.5, 6.5);
  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(WORLD.plazaRadius, 40),
    new THREE.MeshStandardMaterial({ map: textures.plaza, roughness: 1 })
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.035;
  plaza.receiveShadow = true;
  scene.add(plaza);

  // ---------- fountain ----------
  statics.push(place(paint(new THREE.CylinderGeometry(4, 4.4, 0.9, 14), PALETTE.plazaLine), 0, 0.45, 0));
  statics.push(place(paint(new THREE.CylinderGeometry(0.8, 1, 2.4, 10), PALETTE.plaza), 0, 1.6, 0));
  statics.push(place(paint(new THREE.CylinderGeometry(1.7, 1.9, 0.5, 12), PALETTE.plazaLine), 0, 2.9, 0));
  brights.push(place(paint(new THREE.CylinderGeometry(3.6, 3.6, 0.12, 14), "#9fd9ee"), 0, 0.92, 0));
  colliders.push({ type: "circle", x: 0, z: 0, r: 4.8 });

  // ---------- shops (KayKit buildings + branded signage) ----------
  const BUILD_SCALE = 5.0;
  const FILLER_SCALE = 4.0;
  const DOOR_OFFSET = 0; // rotate the KayKit model so its entrance faces the road (tuned by test)
  const shopModels = ["building_A", "building_B", "building_C", "building_D", "building_E", "building_F"];
  const yaws = [-Math.PI / 2, Math.PI / 2, Math.PI, 0, 0, -Math.PI / 2];
  const spots = [[18, -60], [-18, -60], [60, 16], [-60, -16], [16, 84], [-84, 16]];
  const interactives = new THREE.Group();

  const footprint = (name, scale) => {
    const s = assets && assets.size(name);
    return s ? { hw: (s.x * scale) / 2, hd: (s.z * scale) / 2, h: s.y * scale } : { hw: 5, hd: 5, h: 9 };
  };

  BUSINESSES.forEach((biz, i) => {
    const [bx, bz] = spots[i];
    const yaw = yaws[i];
    const model = shopModels[i % shopModels.length];
    const fp = footprint(model, BUILD_SCALE);
    const half = fp.hd;

    const building = assets && assets.clone(model, BUILD_SCALE);
    if (building) {
      building.position.set(bx, 0, bz);
      building.rotation.y = yaw + DOOR_OFFSET;
      kit.add(building);
    } else {
      statics.push(place(box(10, 9, 10, PALETTE.building[i % 6]), bx, 4.5, bz, yaw)); // fallback
    }

    const fx = Math.sin(yaw), fz = Math.cos(yaw);

    // striped awning over the entrance (shop-colored)
    const aw = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 2.6),
      new THREE.MeshStandardMaterial({ map: makeAwning(biz.accent), side: THREE.DoubleSide, roughness: 0.9 })
    );
    aw.rotation.x = -0.6;
    aw.position.set(0, 3.4, half + 1.0);
    const awHolder = new THREE.Group();
    awHolder.add(aw);
    awHolder.position.set(bx, 0, bz);
    awHolder.rotation.y = yaw;
    interactives.add(awHolder);

    // sign board on the facade
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.6), new THREE.MeshBasicMaterial({ map: makeSign(biz) }));
    sign.position.set(0, 6.0, half + 0.35);
    const signHolder = new THREE.Group();
    signHolder.add(sign);
    signHolder.position.set(bx, 0, bz);
    signHolder.rotation.y = yaw;
    interactives.add(signHolder);

    // door anchor + pulsing ground ring + floating badge
    const doorX = bx + fx * (half + 3.6), doorZ = bz + fz * (half + 3.6);
    const marker = new THREE.Mesh(
      new THREE.TorusGeometry(3, 0.16, 8, 36),
      new THREE.MeshBasicMaterial({ color: biz.accent, transparent: true, opacity: 0.9 })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(doorX, 0.12, doorZ);
    interactives.add(marker);

    const badgeY = fp.h + 2.2; // float just above the building so it's a distance marker
    const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeBadge(biz.icon, biz.accent), transparent: true, alphaTest: 0.5 }));
    badge.scale.set(1.7, 1.7, 1);
    badge.position.set(doorX, badgeY, doorZ);
    interactives.add(badge);

    skirts.push(place(new THREE.PlaneGeometry(fp.hw * 2 + 2.4, fp.hd * 2 + 2.4).rotateX(-Math.PI / 2), bx, 0.012, bz));
    colliders.push({ type: "aabb", x: bx, z: bz, hw: fp.hw + 0.4, hd: fp.hd + 0.4 });

    shops.push({ biz, doorX, doorZ, marker, badge, baseY: badgeY, visited: false });
  });
  scene.add(interactives);

  // ---------- filler houses (KayKit buildings) ----------
  const houseSpots = [[52, 52], [-52, 52], [52, -52], [-52, -52], [135, 40], [-135, -40], [40, 135], [-40, -135], [135, -135], [-135, 135]];
  const fillerModels = ["building_G", "building_H", "building_A", "building_C", "building_E", "building_B", "building_F", "building_D"];
  houseSpots.forEach(([hx0, hz0], i) => {
    const hx = hx0 + (rng() - 0.5) * 6, hz = hz0 + (rng() - 0.5) * 6;
    const model = fillerModels[i % fillerModels.length];
    const yaw = Math.floor(rng() * 4) * (Math.PI / 2);
    const fp = footprint(model, FILLER_SCALE);
    const b = assets && assets.clone(model, FILLER_SCALE);
    if (b) { b.position.set(hx, 0, hz); b.rotation.y = yaw; kit.add(b); }
    else { statics.push(place(box(8, 7, 7, PALETTE.building[(i + 2) % 6]), hx, 3.5, hz, yaw)); }
    skirts.push(place(new THREE.PlaneGeometry(fp.hw * 2 + 2, fp.hd * 2 + 2).rotateX(-Math.PI / 2), hx, 0.012, hz));
    colliders.push({ type: "aabb", x: hx, z: hz, hw: fp.hw + 0.4, hd: fp.hd + 0.4 });
  });

  // ---------- benches around the fountain (KayKit) ----------
  const benchInst = assets && assets.instanced("bench", 4, 7);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const bx = Math.cos(a) * 11, bz = Math.sin(a) * 11;
    if (benchInst) benchInst.setAt(bx, bz, -a + Math.PI / 2);
    colliders.push({ type: "circle", x: bx, z: bz, r: 1.4 });
  }
  if (benchInst) { benchInst.finish(); scene.add(benchInst.mesh); }

  // ---------- hedge fence at the world bound ----------
  const B = WORLD.bound + 3;
  for (const s of [-1, 1]) {
    statics.push(place(box(B * 2 + 4, 1.4, 1.6, "#9ccb8f"), 0, 0.7, s * B));
    statics.push(place(box(1.6, 1.4, B * 2 + 4, "#9ccb8f"), s * B, 0.7, 0));
  }

  // ---------- hills ring beyond the fence ----------
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + rng() * 0.2;
    const rr = 215 + rng() * 30;
    const hr = 16 + rng() * 18;
    const hill = paint(new THREE.IcosahedronGeometry(hr, 1), PALETTE.hill[i % 3]);
    hill.scale(1, 0.55, 1);
    statics.push(place(hill, Math.cos(a) * rr, hr * 0.12, Math.sin(a) * rr));
  }

  // ---------- merge the static town ----------
  const uniform = statics.map((g) => (g.index ? g.toNonIndexed() : g));
  const staticMesh = new THREE.Mesh(
    mergeGeometries(uniform, false),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 })
  );
  staticMesh.receiveShadow = true;
  scene.add(staticMesh);

  const brightMesh = new THREE.Mesh(
    mergeGeometries(brights, false),
    new THREE.MeshBasicMaterial({ vertexColors: true })
  );
  scene.add(brightMesh);

  const skirtMesh = new THREE.Mesh(
    mergeGeometries(skirts, false),
    new THREE.MeshBasicMaterial({ color: "#30342e", transparent: true, opacity: 0.16, depthWrite: false })
  );
  scene.add(skirtMesh);

  // ---------- trees (instanced; layered canopies — deciduous clusters + pines) ----------
  const trees = [];
  let guard = 0;
  while (trees.length < WORLD.treeCount && guard++ < 4000) {
    const x = (rng() * 2 - 1) * 160, z = (rng() * 2 - 1) * 160;
    const nearRoad =
      (Math.abs(x) < RH + 6 && Math.abs(z) < R + 8) ||
      (Math.abs(z) < RH + 6 && Math.abs(x) < R + 8) ||
      (Math.abs(Math.abs(x) - R) < RH + 6 && Math.abs(z) < R + 8) ||
      (Math.abs(Math.abs(z) - R) < RH + 6 && Math.abs(x) < R + 8);
    if (nearRoad) continue;
    if (Math.hypot(x, z) < WORLD.plazaRadius + 8) continue;
    if (spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 13)) continue;
    if (houseSpots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 10)) continue;
    if (trees.some((t) => Math.hypot(x - t.x, z - t.z) < 6)) continue;
    trees.push({ x, z, s: 0.85 + rng() * 0.7, leaf: Math.floor(rng() * 3), pine: rng() < 0.34, rot: rng() * Math.PI * 2 });
  }
  const ni = (g) => (g.index ? g.toNonIndexed() : g);
  // fuller deciduous canopy: a few overlapping low-poly blobs
  const decidGeo = mergeGeometries([
    ni(new THREE.IcosahedronGeometry(1.5, 1)),
    ni(new THREE.IcosahedronGeometry(1.05, 1).translate(0.95, 0.5, 0.25)),
    ni(new THREE.IcosahedronGeometry(0.95, 1).translate(-0.85, 0.55, -0.4)),
    ni(new THREE.IcosahedronGeometry(0.85, 1).translate(0.15, -0.25, 0.85)),
  ], false);
  // pine: stacked cones
  const pineGeo = mergeGeometries([
    ni(new THREE.ConeGeometry(1.55, 1.9, 8).translate(0, 0, 0)),
    ni(new THREE.ConeGeometry(1.2, 1.7, 8).translate(0, 1.15, 0)),
    ni(new THREE.ConeGeometry(0.82, 1.5, 8).translate(0, 2.25, 0)),
  ], false);
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.34, 1.8, 7);
  const canopyMat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.92 });
  const pineMat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.92 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: PALETTE.trunk, flatShading: true, roughness: 0.95 });

  const decid = trees.filter((t) => !t.pine), pines = trees.filter((t) => t.pine);
  const trunkIM = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);
  const decidIM = new THREE.InstancedMesh(decidGeo, canopyMat, decid.length);
  const pineIM = new THREE.InstancedMesh(pineGeo, pineMat, pines.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const pineLeaf = ["#5a8f5a", "#4f8456", "#6a9a55"];
  let di = 0, pi = 0;
  trees.forEach((t, i) => {
    q.setFromAxisAngle(up, t.rot);
    const trunkH = t.pine ? 1.4 : 1.8;
    m4.compose(v.set(t.x, trunkH * 0.5 * t.s, t.z), q, sc.set(t.s, t.s * (t.pine ? 0.78 : 1), t.s));
    trunkIM.setMatrixAt(i, m4);
    if (t.pine) {
      m4.compose(v.set(t.x, (trunkH * 0.7 + 0.5) * t.s, t.z), q, sc.set(t.s, t.s, t.s));
      pineIM.setMatrixAt(pi, m4);
      pineIM.setColorAt(pi, C(pineLeaf[t.leaf]));
      pi++;
    } else {
      m4.compose(v.set(t.x, (trunkH + 1.2) * t.s, t.z), q, sc.set(t.s, t.s * (0.92 + ((i * 37) % 10) / 40), t.s));
      decidIM.setMatrixAt(di, m4);
      decidIM.setColorAt(di, C(PALETTE.leaf[t.leaf]));
      di++;
    }
    colliders.push({ type: "circle", x: t.x, z: t.z, r: 0.8 * t.s });
  });
  trunkIM.castShadow = decidIM.castShadow = pineIM.castShadow = true;
  trunkIM.receiveShadow = decidIM.receiveShadow = pineIM.receiveShadow = true;
  scene.add(trunkIM, decidIM, pineIM);

  // ---------- street lamps (KayKit, instanced) ----------
  const lampPts = [];
  for (let i = 0; i < 6; i++) {
    const x = -80 + i * 32;
    lampPts.push([x, -R + 7], [x, R - 7], [-R + 7, x], [R - 7, x]);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    lampPts.push([Math.cos(a) * (WORLD.plazaRadius + 3), Math.sin(a) * (WORLD.plazaRadius + 3)]);
  }
  const lampInst = assets && assets.instanced("streetlight", lampPts.length, 3.6);
  lampPts.forEach(([x, z]) => {
    if (lampInst) lampInst.setAt(x, z, Math.atan2(-x, -z)); // arm toward town center
    // no collider — decorative, so the car never bumps a lamp near the road
  });
  if (lampInst) { lampInst.finish(); scene.add(lampInst.mesh); }

  // ---------- bushes + hydrants + a watertower landmark (KayKit) ----------
  const bushInst = assets && assets.instanced("bush", 34, 4);
  if (bushInst) {
    let placed = 0, guardB = 0;
    while (placed < 34 && guardB++ < 3000) {
      const x = (rng() * 2 - 1) * 150, z = (rng() * 2 - 1) * 150;
      if (Math.abs(x) < RH + 4 && Math.abs(z) < R + 6) continue;
      if (Math.abs(z) < RH + 4 && Math.abs(x) < R + 6) continue;
      if (Math.hypot(x, z) < WORLD.plazaRadius + 3) continue;
      bushInst.setAt(x, z, rng() * Math.PI * 2, 0.7 + rng() * 0.8);
      placed++;
    }
    bushInst.finish();
    scene.add(bushInst.mesh);
  }
  const hydInst = assets && assets.instanced("firehydrant", 4, 5);
  if (hydInst) {
    // pushed back from the roadside so they're scenery, not obstacles (no collider)
    for (const [x, z] of [[RH + 9, 34], [-RH - 9, -44], [44, RH + 9], [-54, -RH - 9]]) {
      hydInst.setAt(x, z, rng() * Math.PI * 2);
    }
    hydInst.finish();
    scene.add(hydInst.mesh);
  }
  const tower = assets && assets.clone("watertower", 13);
  if (tower) { tower.position.set(-122, 0, 120); kit.add(tower); colliders.push({ type: "circle", x: -122, z: 120, r: 3 }); }

  // ---------- clouds (one merged mesh, slowly orbiting) ----------
  const cloudGeos = [];
  for (let i = 0; i < WORLD.cloudCount; i++) {
    const a = rng() * Math.PI * 2, rr = 40 + rng() * 170, y = 38 + rng() * 18;
    const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
    const k = 2.5 + rng() * 3;
    for (let b = 0; b < 3; b++) {
      const g = paint(new THREE.IcosahedronGeometry(k * (0.6 + rng() * 0.5), 0), "#ffffff");
      g.scale(1.4, 0.65, 1);
      cloudGeos.push(place(g, cx + (b - 1) * k * 1.1, y + (rng() - 0.5) * 1.5, cz + (rng() - 0.5) * k));
    }
  }
  const cloudMesh = new THREE.Mesh(mergeGeometries(cloudGeos, false), new THREE.MeshBasicMaterial({ vertexColors: true }));
  scene.add(cloudMesh);

  // ---------- greeter spot ----------
  const greeterSpot = { x: 7, z: 18, rotY: Math.atan2(2.5 - 7, 40 - 18) };
  colliders.push({ type: "circle", x: greeterSpot.x, z: greeterSpot.z, r: 1.3 });

  // ---------- NPC sidewalk paths ----------
  const npcPaths = [];
  const ring = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ring.push([Math.cos(a) * (WORLD.plazaRadius + 5), Math.sin(a) * (WORLD.plazaRadius + 5)]);
  }
  npcPaths.push(ring);
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const a = 10, b = R - 9;
    npcPaths.push([[sx * a, sz * a], [sx * b, sz * a], [sx * b, sz * b], [sx * a, sz * b]]);
  }

  // ---------- surface query ----------
  function surfaceAt(x, z) {
    if (Math.hypot(x, z) < WORLD.plazaRadius + 0.5) return "plaza";
    const w = RH + 0.8;
    if (Math.abs(x) < w && Math.abs(z) < R + w) return "road";
    if (Math.abs(z) < w && Math.abs(x) < R + w) return "road";
    if (Math.abs(Math.abs(x) - R) < w && Math.abs(z) < R + w) return "road";
    if (Math.abs(Math.abs(z) - R) < w && Math.abs(x) < R + w) return "road";
    return "grass";
  }

  return { shops, colliders, surfaceAt, npcPaths, greeterSpot, cloudMesh };
}
