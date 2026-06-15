// Player car: the provided stylized model (assets/stylized_car.glb), driven by
// the arcade physics (kinematic bicycle model). No grass wobble.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CAR, PALETTE } from "./config.js";

const CAR_FILE = "./assets/stylized_car.glb";
const CAR_TARGET_LEN = 4.6;     // world units along the car's long axis
const CAR_MODEL_YAW = Math.PI;  // orient nose to -Z (forward at heading 0); tuned by test

// This model wires its painted textures to the EMISSIVE slot of unlit materials,
// which three.js drops (→ black car). Patch the GLB so those textures become the
// base color on lit materials before parsing.
function patchUnlitToLit(buf) {
  const dv = new DataView(buf);
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  for (const m of json.materials || []) {
    const pbr = m.pbrMetallicRoughness || (m.pbrMetallicRoughness = {});
    if (!pbr.baseColorTexture && m.emissiveTexture) {
      pbr.baseColorTexture = { index: m.emissiveTexture.index, texCoord: m.emissiveTexture.texCoord || 0 };
    }
    pbr.baseColorFactor = [1, 1, 1, 1];
    pbr.metallicFactor = 0.15;
    pbr.roughnessFactor = 0.55;
    if (m.extensions) { delete m.extensions.KHR_materials_unlit; delete m.extensions.KHR_materials_emissive_strength; }
    delete m.emissiveTexture;
    m.emissiveFactor = [0, 0, 0];
  }
  for (const k of ["extensionsUsed", "extensionsRequired"]) {
    if (json[k]) json[k] = json[k].filter((e) => e !== "KHR_materials_unlit" && e !== "KHR_materials_emissive_strength");
  }
  let newJson = new TextEncoder().encode(JSON.stringify(json));
  const pad = (4 - (newJson.length % 4)) % 4;
  if (pad) { const t = new Uint8Array(newJson.length + pad); t.set(newJson); t.fill(0x20, newJson.length); newJson = t; }
  const binChunk = new Uint8Array(buf, 20 + jsonLen); // chunk1 header + data, verbatim
  const total = 12 + 8 + newJson.length + binChunk.length;
  const out = new ArrayBuffer(total);
  const odv = new DataView(out);
  odv.setUint32(0, 0x46546c67, true); odv.setUint32(4, 2, true); odv.setUint32(8, total, true);
  odv.setUint32(12, newJson.length, true); odv.setUint32(16, 0x4e4f534a, true);
  new Uint8Array(out, 20, newJson.length).set(newJson);
  new Uint8Array(out, 20 + newJson.length).set(binChunk);
  return out;
}

// Load + normalize the car model (base at y=0, centered, scaled, oriented).
export function loadCarModel() {
  return fetch(CAR_FILE)
    .then((r) => r.arrayBuffer())
    .then((buf) => new Promise((resolve) => {
      new GLTFLoader().parse(
        patchUnlitToLit(buf), "",
        (gltf) => {
        const root = gltf.scene;
        // strip the model's built-in ground plane
        const drop = [];
        root.traverse((o) => { if (o.isMesh && /ground/i.test(o.name || "")) drop.push(o); });
        drop.forEach((o) => o.parent && o.parent.remove(o));
        root.traverse((o) => {
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); // compression strips normals
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => { if (m) { m.envMapIntensity = 0.8; m.flatShading = false; m.needsUpdate = true; } });
          }
        });
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3(); box.getSize(size);
        const center = new THREE.Vector3(); box.getCenter(center);
        const longest = Math.max(size.x, size.z) || 1;
        const scale = CAR_TARGET_LEN / longest;

        const centered = new THREE.Group();
        root.position.set(-center.x, -box.min.y, -center.z);
        centered.add(root);
        const scaled = new THREE.Group();
        scaled.add(centered);
        scaled.scale.setScalar(scale);
        const oriented = new THREE.Group();
        // if the model is longer along X, rotate 90° so its length runs along Z
        oriented.rotation.y = CAR_MODEL_YAW + (size.x > size.z ? Math.PI / 2 : 0);
        oriented.add(scaled);

        resolve({ model: oriented, length: longest * scale });
        },
        () => resolve(null) // parse error → fall back to the box car
      );
    }))
    .catch(() => null);
}

export function buildCar(carModel) {
  const group = new THREE.Group();
  if (carModel && carModel.model) group.add(carModel.model);
  else buildFallback(group);
  return {
    group,
    wheels: [],
    state: { x: 2.5, z: 40, heading: 0, speed: 0, steer: 0, spin: 0 },
  };
}

// Arcade step: kinematic bicycle model + collisions. (Unchanged physics.)
export function stepCar(car, dt, input, world, flags) {
  const s = car.state;
  const ev = { bumped: false, surface: world.surfaceAt(s.x, s.z) };

  const steerLimit = CAR.maxSteer / (1 + Math.abs(s.speed) * CAR.steerSpeedFalloff * 0.06);
  const target = input.steer * steerLimit;
  s.steer += (target - s.steer) * Math.min(1, 9 * dt);

  if (input.throttle > 0) s.speed += CAR.accel * input.throttle * dt;
  if (input.brake > 0) {
    if (s.speed > 0.4) s.speed -= CAR.brakeDecel * input.brake * dt;
    else s.speed -= CAR.accel * 0.65 * input.brake * dt;
  }
  if (input.handbrake) s.speed *= Math.max(0, 1 - 3.4 * dt);
  s.speed -= s.speed * CAR.drag * dt;
  if (Math.abs(s.speed) < 0.03 && input.throttle === 0 && input.brake === 0) s.speed = 0;

  const turbo = flags.turboUnlocked && input.turbo && ev.surface !== "grass";
  const maxF = (ev.surface === "grass" ? CAR.maxSpeedGrass : CAR.maxSpeedRoad) + (turbo ? CAR.turboBonus : 0);
  s.speed = Math.max(-CAR.maxReverse, Math.min(maxF, s.speed));
  ev.turboActive = turbo && s.speed > CAR.maxSpeedRoad - 2;

  if (Math.abs(s.speed) > 0.01) {
    const grip = input.handbrake ? 1.5 : 1;
    s.heading += (s.speed / CAR.wheelBase) * Math.tan(s.steer) * grip * dt;
  }

  let nx = s.x + Math.sin(s.heading) * s.speed * dt;
  let nz = s.z - Math.cos(s.heading) * s.speed * dt;

  const B = world.bound;
  if (nx < -B || nx > B || nz < -B || nz > B) {
    nx = Math.max(-B, Math.min(B, nx));
    nz = Math.max(-B, Math.min(B, nz));
    if (Math.abs(s.speed) > 3) ev.bumped = true;
    s.speed *= -0.22;
  }

  const r = CAR.radius;
  for (const c of world.colliders) {
    if (c.type === "aabb") {
      const cx = Math.max(c.x - c.hw, Math.min(nx, c.x + c.hw));
      const cz = Math.max(c.z - c.hd, Math.min(nz, c.z + c.hd));
      const dx = nx - cx, dz = nz - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        const d = Math.sqrt(d2) || 0.001;
        const push = r - d + 0.02;
        nx += (dx / d) * push; nz += (dz / d) * push;
        if (Math.abs(s.speed) > 3) ev.bumped = true;
        s.speed *= -0.22;
      }
    } else {
      const dx = nx - c.x, dz = nz - c.z;
      const rr = r + c.r;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001;
        const push = rr - d + 0.02;
        nx += (dx / d) * push; nz += (dz / d) * push;
        if (Math.abs(s.speed) > 3) ev.bumped = true;
        s.speed *= -0.22;
      }
    }
  }

  s.x = nx; s.z = nz;
  s.spin += (s.speed / 0.42) * dt;
  return ev;
}

// Visual sync — flat on the ground (no grass wobble), gentle lean into turns.
export function syncCarVisual(car, t, surface) {
  const s = car.state;
  car.group.position.set(s.x, 0, s.z);
  car.group.rotation.y = -s.heading;
  car.group.rotation.z = -s.steer * Math.min(1, Math.abs(s.speed) / 10) * 0.16; // subtle body roll
  car.group.rotation.x = 0;
}

// --- procedural fallback (used only if the GLB fails to load) ---
function buildFallback(group) {
  const C = (hex) => new THREE.Color(hex);
  const paint = (geo, color) => {
    const n = geo.attributes.position.count;
    const arr = new Float32Array(n * 3);
    const c = C(color);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
    return geo;
  };
  const box = (w, h, d, col) => paint(new THREE.BoxGeometry(w, h, d), col);
  const at = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const body = [at(box(2.0, 0.62, 4.3, PALETTE.car), 0, 0.5, 0), at(box(1.66, 0.56, 2.05, PALETTE.car), 0, 1.05, 0.12)];
  const mesh = new THREE.Mesh(mergeGeometries(body, false),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4 }));
  mesh.castShadow = true;
  group.add(mesh);
}
