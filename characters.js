// Townspeople: a woman and a man (Microsoft Rocketbox, MIT) dressed in our own wool
// cloaks. Only a breathing idle ships with it; every other motion is written here.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canvasTex, mute } from "./geo.js";

const DIR = "./assets/real/", TALL = 2.72; // height at scale 1, in town units
export const CHARACTERS = ["woman", "man"];
const FILES = { woman: ["person.glb", ""], man: ["man.glb", "man_"] }; // model, and the prefix of its pictures

async function loadPerson(who) {
  const [model, pre] = FILES[who], TL = new THREE.TextureLoader(), tex = async (n, srgb) => { const t = await TL.loadAsync(DIR + pre + n); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const [g, bd, bn, hd, hn, hair] = await Promise.all([new GLTFLoader().loadAsync(DIR + model), tex("body_d.jpg", true), tex("body_n.jpg"), tex("head_d.jpg", true), tex("head_n.jpg"), tex("hair.png", true)]);
  const mats = { body: new THREE.MeshStandardMaterial({ map: bd, normalMap: bn, roughness: 0.9, envMapIntensity: 0.4 }), head: new THREE.MeshStandardMaterial({ map: hd, normalMap: hn, roughness: 0.62, envMapIntensity: 0.4 }), opacity: new THREE.MeshStandardMaterial({ map: hair, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, envMapIntensity: 0.35 }) };
  // the export is split into many pieces: join them so a person costs three draw calls
  const parts = {}, meshes = []; g.scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); }); for (const m of meshes) (parts[Object.keys(mats).find((k) => m.material.name.includes(k))] ??= []).push(m);
  for (const k in parts) { const [first, ...rest] = parts[k]; if (rest.length) first.geometry = mergeGeometries(parts[k].map((m) => m.geometry.index ? m.geometry.toNonIndexed() : m.geometry)); first.material = mats[k]; first.name = k; rest.forEach((m) => m.removeFromParent()); }
  g.scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g.scene); g.fit = (TALL * (who === "man" ? 1.05 : 1)) / (b.max.y - b.min.y); g.girth = who === "man" ? 1.2 : 1; g.animations = [g.animations[0], ...motions(g)]; return g;
}
export async function loadCharacters(onTick) { // whoever arrives, arrives: callers cope with a quiet town
  const [woman, man] = await Promise.all(CHARACTERS.map((who) => loadPerson(who).catch(() => null).finally(() => onTick?.())));
  const a = woman ?? man, b = man ?? woman; return a ? { Mage: a, Rogue: b, Knight: b } : {};
}

// ---------- motions, as turns of each joint about the body's own axes ----------
function motions(g) {
  const root = g.scene, idle = g.animations[0], mx = new THREE.AnimationMixer(root); idle.name = "Idle"; mx.clipAction(idle).play(); mx.update(0.01); root.updateMatrixWorld(true);
  const J = {}, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), base = new THREE.Quaternion(), hold = [];
  root.traverse((o) => { if (o.isBone || /^Bip01/.test(o.name)) { o.parent.getWorldQuaternion(base); J[o.name] = { local: o.quaternion.clone(), up: base.clone() }; } });
  const turn = (name, axis, a, q) => { const { up } = J[name], R = new THREE.Quaternion().setFromAxisAngle(axis, a); return q.premultiply(up.clone().invert().multiply(R).multiply(up)); };
  const make = (name, len, n, pose, only) => { // pose(phase 0..1) → { bone: [[axis, angle], …] }
    const times = Array.from({ length: n + 1 }, (_, i) => (i / n) * len), rows = times.map((t) => pose(t / len)), tracks = []; const bones = new Set([...Object.keys(rows[0]), ...hold]);
    for (const b of only ?? bones) { const v = []; for (const r of rows) { const q = J[b].local.clone(); for (const [ax, a] of r[b] ?? []) turn(b, ax, a, q); v.push(q.x, q.y, q.z, q.w); } tracks.push(new THREE.QuaternionKeyframeTrack(b + ".quaternion", times, v)); }
    return new THREE.AnimationClip(name, len, tracks);
  };
  for (const s of ["L", "R"]) hold.push(`Bip01_${s}_Hand`, `Bip01_${s}_Clavicle`, `Bip01_${s}_UpperArm`, `Bip01_${s}_Forearm`, `Bip01_${s}_Thigh`, `Bip01_${s}_Calf`, `Bip01_${s}_Foot`); hold.push("Bip01_Neck", "Bip01_Pelvis", "Bip01_Spine", "Bip01_Spine2");
  const gait = (swing, knee, arm, elbow, lean) => (u) => { const o = { Bip01_Spine1: [[X, lean]], Bip01_Head: [[X, -lean * 0.7]] }; for (const [s, d] of [["L", 0], ["R", 0.5]]) { const p = (u + d) * 6.2832; o[`Bip01_${s}_Thigh`] = [[X, -Math.sin(p) * swing - lean * 0.4]]; o[`Bip01_${s}_Calf`] = [[X, 0.08 + Math.max(0, Math.sin(p + 1.9)) ** 1.4 * knee]]; o[`Bip01_${s}_Foot`] = [[X, Math.sin(p + 0.4) * 0.16]]; o[`Bip01_${s}_UpperArm`] = [[X, Math.sin(p) * arm]]; o[`Bip01_${s}_Forearm`] = [[X, -elbow]]; } return o; };
  const clips = [
    make("Walking_A", 1.05, 16, gait(0.42, 0.8, 0.3, 0.25, 0.03)), make("Running_A", 0.68, 16, gait(0.78, 1.45, 0.65, 1.2, 0.2)),
    make("Cheer", 1.9, 19, (u) => { const k = Math.min(1, u * 5, (1 - u) * 5), e = k * k * (3 - 2 * k); return { Bip01_R_UpperArm: [[Z, -2.15 * e]], Bip01_R_Forearm: [[Z, (-0.55 + Math.sin(u * 31) * 0.32) * e]], Bip01_Head: [[Y, 0.1 * e]] }; }),
    // wand arm only: held ready at the side, and thrown forward to cast
    make("Ready", 1, 1, () => ({ Bip01_R_UpperArm: [[Z, -0.62], [X, -0.35]], Bip01_R_Forearm: [[X, -0.95]], Bip01_R_Hand: [] }), ["Bip01_R_UpperArm", "Bip01_R_Forearm", "Bip01_R_Hand"]),
    make("Cast", 1, 1, () => ({ Bip01_R_UpperArm: [[Z, -0.62], [X, -1.62]], Bip01_R_Forearm: [[X, -0.15]], Bip01_R_Hand: [] }), ["Bip01_R_UpperArm", "Bip01_R_Forearm", "Bip01_R_Hand"]),
    make("Sit_Chair_Idle", 3, 12, (u) => { const b = Math.sin(u * 6.2832) * 0.02, o = { Bip01_Spine: [[X, 0.3 + b]], Bip01_Spine1: [[X, 0.2]], Bip01_Head: [[X, -0.42 - b]] }; for (const [s, e] of [["L", 1], ["R", -1]]) { o[`Bip01_${s}_Thigh`] = [[Z, e * 0.16], [X, -1.18]]; o[`Bip01_${s}_Calf`] = [[X, 1.75]]; o[`Bip01_${s}_Foot`] = [[X, 0.5]]; o[`Bip01_${s}_UpperArm`] = [[Z, -e * 0.2], [X, -0.72 + b]]; o[`Bip01_${s}_Forearm`] = [[X, -0.5]]; } return o; }),
  ];
  mx.stopAllAction(); mx.uncacheRoot(root); return clips;
}

// ---------- clothes (metres, for a person 1.7 tall; scaled with them) ----------
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
let weave; const wool = new Map(), step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function cloth(color) {
  if (wool.has(color)) return wool.get(color);
  weave ??= (() => { const t = canvasTex(128, 128, (x) => { x.fillStyle = "#e4e4e4"; x.fillRect(0, 0, 128, 128); for (let i = 0; i < 4200; i++) { const v = 150 + hash(i, 1) * 105; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(hash(i, 2) * 128, hash(i, 3) * 128, 1.4, 3.4); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const m = new THREE.MeshStandardMaterial({ color, map: weave, bumpMap: weave, bumpScale: 1.4, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.4 }); wool.set(color, m); return m;
}
const shapes = {};
function sheet(R, C, at) { const pos = [], uv = [], idx = []; for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) { pos.push(...at(r / R, c / C)); uv.push((c / C) * 6, (r / R) * 4); if (r < R && c < C) { const i = r * (C + 1) + c; idx.push(i, i + C + 1, i + 1, i + 1, i + C + 1, i + C + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
const fold = (k, t) => 1 + (Math.sin(k * 57 + Math.sin(k * 11) * 2) * 0.05 + Math.sin(k * 23) * 0.035) * step(0.12, 0.8, t) * 1.5;
const CUT = {
  long: () => sheet(16, 64, (t, k) => { const sh = step(0, 0.17, t), rx = 0.085 + sh * 0.19 + t * 0.13, rz = 0.085 + sh * 0.09 + t * 0.19, gap = 0.1 + t * 0.2, a = gap + k * (6.2832 - gap * 2), f = fold(k, t); return [Math.sin(a) * rx * f, 1.5 - t * 1.02 - 0.035 * Math.abs(Math.sin(a)) * sh * (1 - t), Math.cos(a) * rz * f - 0.01]; }),
  // for riding: hugs the shoulders, then streams out behind
  ride: () => sheet(20, 48, (t, k) => { const u = k * 2 - 1, sh = step(0, 0.2, t), w = 0.1 + sh * 0.13 + t * 0.09, a = u * (1.95 - t * 0.75), f = 1 + (Math.sin(u * 19) * 0.07 + Math.sin(u * 8 + 1) * 0.06) * step(0.15, 0.9, t) * 1.6; return [Math.sin(a) * w * f, -t * 1.12 - 0.02 * Math.abs(u) * sh + (t > 0.95 ? Math.sin(u * 23) * 0.015 : 0), 0.055 - Math.cos(a) * (0.12 + sh * 0.05) * f - t * 0.16]; }), // pivots at the collar
  collar: () => new THREE.TorusGeometry(0.108, 0.036, 8, 26).scale(1.15, 1, 1.7).rotateX(Math.PI / 2 + 0.28).translate(0, 1.45, -0.035),
  hood: () => sheet(14, 28, (t, k) => { const a = (k * 2 - 1) * (2.45 - t * 0.12), y = 1.43 + t * 0.36, r = Math.sin(Math.min(1, 0.42 + (1 - t) * 0.75) * 1.5708) * (t > 0.92 ? 0.5 : 1), w = 0.135 * Math.sqrt(Math.max(0.02, 1 - Math.max(0, t - 0.55) ** 2 * 4.6)); return [Math.sin(a) * w * r * (1 + Math.sin(k * 31) * 0.02), y + (1 - Math.abs(k * 2 - 1)) * 0.02, -Math.cos(a) * w * 1.25 * r - 0.005]; }),
  pin: () => new THREE.SphereGeometry(0.017, 10, 7).translate(0, 1.4, 0.125),
};
const brass = new THREE.MeshStandardMaterial({ color: "#a8813f", roughness: 0.4, metalness: 0.85 });

// Deep clone that rebinds skinned meshes to the cloned bones
function cloneSkinned(src) {
  const copy = src.clone(true), bones = {}; copy.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  copy.traverse((o) => { if (o.isSkinnedMesh) o.bind(new THREE.Skeleton(o.skeleton.bones.map((b) => bones[b.name]), o.skeleton.boneInverses), o.bindMatrix); });
  return copy;
}
// tint colours the cloak; plain = indoor clothes, no cloak; cut "ride" is for the broom
export function makeCharacter(gltf, { scale = 1, tint = "#5a3040", plain = false, hood = false, cut = "long" } = {}) {
  const obj = new THREE.Group(), body = cloneSkinned(gltf.scene); body.scale.multiplyScalar(gltf.fit); obj.add(body); obj.scale.setScalar(scale);
  body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (plain && o.name === "body") { o.material = o.material.clone(); o.material.color.set(tint).lerp(new THREE.Color("#ffffff"), 0.3); } } });
  if (!plain) {
    const c = cloth(mute("#" + new THREE.Color(tint).getHexString(), 0.6)), wear = new THREE.Group(); { const k = TALL / 1.7, w = cut === "ride" ? 1 + (gltf.girth - 1) / 2 : gltf.girth ?? 1; wear.scale.set(k * w, k, k * w); } // broader shoulders need a fuller cut
    for (const n of [cut, hood ? "hood" : "collar", "pin"]) { const m = new THREE.Mesh((shapes[n] ??= CUT[n]()), n === "pin" ? brass : c); if (cut === "ride" && n !== "ride") m.position.set(0, -1.44, 0); m.castShadow = n !== "pin"; m.receiveShadow = true; wear.add(m); }
    if (cut === "ride") { // follows the spine as the rider leans
      const sp = body.getObjectByName("Bip01_Spine1"); body.updateMatrixWorld(true); obj.updateMatrixWorld(true); obj.add(wear); obj.userData.lean = wear; if (sp) wear.position.set(0, (1.42 * TALL) / 1.7, 0.42);
    } else obj.add(wear);
  }
  const mixer = new THREE.AnimationMixer(body), actions = {}; for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  return { obj, mixer, actions };
}
