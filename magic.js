// The wand and its four spells. All effects share one particle pool and one draw call.
import * as THREE from "three";
import { Pile } from "./geo.js";
import { floorAt } from "./land.js";

export const SPELLS = [
  { id: "ember", color: "#ffb35c" }, // a lantern of light that stays where it lands
  { id: "frost", color: "#9fdcff" }, // crystals grow from the ground
  { id: "gale", color: "#dfe8ff" }, // a ring of wind: throws you up, or drives the broom on
  { id: "way", color: "#b9f0a8" }, // a trail of light to a project you have not seen
];
const V = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion();

const PLAIN = { shaft: "#5a3c28", grip: "#33221a", band: "#a8813f", carve: "rings", color: "#ffcf8a", len: 0.86 }, held = []; let style = PLAIN, glowMap = null;
function carveWand(g) { // the wand itself, in the current style
  for (const m of [...g.children]) if (!m.isObject3D || m.isMesh) { g.remove(m); m.geometry.dispose(); }
  const p = new Pile(), f = p.frame(), o = { m: "wood", dry: true, shade: 0 }, L = style.len, b = { m: "plain", dry: true, shade: 0 };
  f.cyl(0.010, 0.021, L, style.shaft, 0, 0, 0, { ...o, seg: 9 }); f.cyl(0.032, 0.027, 0.21, style.grip, 0, -0.07, 0, { ...o, seg: 12 }); f.ball(0.034, style.band, 0, -0.08, 0, { ...b, seg: 10 }); for (const y of [0.15, 0.2]) f.ring(0.029, 0.007, style.band, 0, y, 0, { ...b, rx: Math.PI / 2 });
  if (style.carve === "twist") for (let i = 0; i < 26; i++) f.ball(0.0085, style.grip, Math.sin(i * 0.8) * 0.02, 0.24 + i * 0.014, Math.cos(i * 0.8) * 0.02, { ...b, seg: 5 });
  if (style.carve === "knots") for (let i = 0; i < 4; i++) f.ball(0.027 - i * 0.003, style.shaft, 0, 0.3 + i * 0.13, 0, { ...o, seg: 9, sq: 0.8 });
  if (style.carve === "vine") for (let i = 0; i < 15; i++) f.put(new THREE.SphereGeometry(0.014, 6, 4).scale(1, 1.7, 0.5), i % 3 ? style.band : "#6d7f45", Math.sin(i * 1.3) * 0.024, 0.24 + i * 0.027, Math.cos(i * 1.3) * 0.024, { ...b, ry: i * 1.3 });
  if (style.carve === "rings") for (let i = 0; i < 5; i++) f.ring(0.024 - i * 0.002, 0.005, style.band, 0, 0.28 + i * 0.05, 0, { ...b, rx: Math.PI / 2 });
  p.finish(g, { receive: false }); g.userData.tip.position.y = L + 0.02; const s = g.userData.spark; if (s) { s.position.y = L; s.material.color.set(style.color); }
}
export function setWand(w) { style = { ...PLAIN, ...w }; held.forEach(carveWand); } // every hand that holds yours
export const wandColor = () => style.color;
export function giveWand(obj) { // into the right hand; returns the tip
  const hand = obj.getObjectByName("Bip01_R_Hand"); if (!hand) return null; const g = new THREE.Group(), tip = new THREE.Object3D(); g.userData.tip = tip; g.add(tip);
  if (glowMap) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(0.22); g.userData.spark = s; g.add(s); }
  obj.updateMatrixWorld(true); hand.getWorldScale(S); const k = obj.scale.x / S.x; g.scale.setScalar(k); g.position.set(0.14 * k, 0, 0.03 * k); g.rotation.z = -Math.PI / 2; carveWand(g); hand.add(g); held.push(g); return tip;
}
export function wandGlow(map) { glowMap = map; }

// solids() lists what bolts hit; floor(x, z) is the ground. Everything hangs off `root`, so it can move between rooms.
export function createMagic(parent, { glowTex, solids, floor = floorAt, indoors = false, onLand }) {
  const scene = new THREE.Group(); parent?.add(scene);
  const N = 900, pos = new Float32Array(N * 3).fill(-999), col = new Float32Array(N * 3), size = new Float32Array(N), P = Array.from({ length: N }, () => ({ life: 0 })); let head = 0;
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("tint", new THREE.BufferAttribute(col, 3)); geo.setAttribute("size", new THREE.BufferAttribute(size, 1));
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { map: { value: glowTex }, px: { value: 800 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: "uniform float px; attribute vec3 tint; attribute float size; varying vec3 c; void main(){ c = tint; vec4 v = modelViewMatrix * vec4(position, 1.); gl_PointSize = min(size * px / max(-v.z, .5), 260.); gl_Position = projectionMatrix * v; }",
    fragmentShader: "uniform sampler2D map; varying vec3 c; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(c * a, 1.); }" })); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
  const c = new THREE.Color();
  const puff = (x, y, z, vx, vy, vz, life, s, color, { drag = 1.5, fall = 0 } = {}) => { const i = head++ % N; c.set(color); Object.assign(P[i], { x, y, z, vx, vy, vz, life, full: life, s, r: c.r, g: c.g, b: c.b, drag, fall }); };
  const burst = (at, n, speed, color, s = 0.5, life = 0.9, o) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), k = speed * (0.4 + Math.random() * 0.6); puff(at.x, at.y, at.z, Math.cos(a) * q * k, u * k, Math.sin(a) * q * k, life * (0.5 + Math.random() * 0.5), s * (0.5 + Math.random()), color, o); } };

  // lanterns left behind by Emberlight, oldest replaced first
  const halo = (color, s) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(s); return m; };
  const lamps = Array.from({ length: 10 }, () => { const g = new THREE.Group(), pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, color: "#ff9d45", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(halo("#ffb35c", 3.4), halo("#fff0cc", 0.9), pool); g.visible = false; scene.add(g); return { g, pool, t: 0 }; }); let ln = 0;
  // crystals from Frostbloom: one shared shape, scaled up out of the ground
  const cg = new THREE.ConeGeometry(0.34, 2.4, 6, 1).translate(0, 1.1, 0), cm = new THREE.MeshStandardMaterial({ color: "#a9d6f2", emissive: "#2f6f9c", emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.82, flatShading: true }), ice = new THREE.InstancedMesh(cg, cm, 8 * 13), M = new THREE.Matrix4(), beds = Array.from({ length: 8 }, () => ({ t: 0, at: new THREE.Vector3() })); ice.frustumCulled = false; ice.castShadow = true; ice.count = 0; scene.add(ice); let bn = 0;
  const shots = [], trails = [];
  const land = (sh) => {
    onLand?.(sh.id, sh.p);
    if (sh.id === "ember") { const l = lamps[ln++ % lamps.length]; l.t = 45; l.g.position.copy(sh.p); l.g.position.y = Math.max(sh.p.y, floor(sh.p.x, sh.p.z) + 1.9); l.pool.position.y = Math.max(-1.75, floor(sh.p.x, sh.p.z) + 0.28 - l.g.position.y); burst(sh.p, 36, 5, "#ffb35c", 0.5); }
    else { const b = beds[bn++ % beds.length]; b.t = 26; b.age = 0; b.at.copy(sh.p); b.at.y = Math.max(sh.p.y - 0.6, floor(sh.p.x, sh.p.z)) - 0.15; b.seed = Math.random() * 9; burst(b.at, 50, 6, "#9fdcff", 0.45, 1.1, { fall: 3 }); }
  };
  return {
    root: scene,
    clear() { for (const l of lamps) { l.t = 0; l.g.visible = false; } for (const b of beds) b.t = 0; ice.count = 0; shots.length = trails.length = 0; for (const p of P) p.life = 0; },
    // from: wand tip, dir: unit aim, target: {x,z} for the trail. Returns false if there is nothing to do.
    cast(id, from, dir, target) {
      const spell = SPELLS.find((s) => s.id === id); burst(from, 14, 2.4, spell.color, 0.32, 0.5); burst(from, 12, 3.4, style.color, 0.24, 0.7); // the wand adds a little of its own
      if (id === "ember" || id === "frost") shots.push({ id, p: from.clone(), v: dir.clone().multiplyScalar(id === "ember" ? 26 : 24), t: 0, color: spell.color });
      if (id === "gale") for (let i = 0; i < 130; i++) { const a = (i / 130) * 6.283 * 3, r = 0.8 + (i % 3) * 0.3; puff(from.x + Math.cos(a) * r, from.y - 1.2 + (i % 13) * 0.12, from.z + Math.sin(a) * r, Math.cos(a + 1.1) * 13, 1.5 + (i % 5), Math.sin(a + 1.1) * 13, 0.9, 0.55, i % 3 ? "#8c9cc4" : "#dfe8ff", { drag: 2.4 }); }
      if (id === "way" && target) trails.push({ p: from.clone(), to: target, t: 0 });
    },
    flourish(at, color) { for (let i = 0; i < 150; i++) { const a = i * 0.42, r = 0.3 + i * 0.011; puff(at.x + Math.cos(a) * r, at.y - 1.6 + i * 0.021, at.z + Math.sin(a) * r, Math.cos(a + 1.4) * 0.8, 0.7, Math.sin(a + 1.4) * 0.8, 1 + i * 0.012, 0.3, i % 4 ? color : "#fff4dc", { drag: 0.5 }); } burst(at, 60, 5, color, 0.42, 1.4); }, // a wand meets its owner
    update(dt, px) {
      pts.material.uniforms.px.value = px;
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.t += dt; s.v.y -= 7 * dt; s.p.addScaledVector(s.v, dt); for (let k = 0; k < 2; k++) puff(s.p.x, s.p.y, s.p.z, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.5, 0.5, 0.75, s.color);
        const low = floor(s.p.x, s.p.z), wall = solids().some((q) => Math.abs(s.p.x - q.x) < 16 && Math.abs(s.p.z - q.z) < 16 && s.p.y < (q.h ?? 5) && (q.r !== undefined ? Math.hypot(s.p.x - q.x, s.p.z - q.z) < q.r : Math.abs((s.p.x - q.x) * q.c - (s.p.z - q.z) * q.s) < q.hw && Math.abs((s.p.x - q.x) * q.s + (s.p.z - q.z) * q.c) < q.hd));
        if (s.p.y < low + 0.3 || wall || s.t > 2.6) { if (wall) s.p.addScaledVector(s.v, -dt * 2); s.p.y = Math.max(s.p.y, low + 0.3); shots.splice(i, 1); land(s); }
      }
      for (let i = trails.length - 1; i >= 0; i--) { // runs ahead over roofs and hills, and hangs in the air a while
        const q = trails[i]; q.t += dt; for (let k = 0; k < 3; k++) { const dx = q.to.x - q.p.x, dz = q.to.z - q.p.z, d = Math.hypot(dx, dz), go = Math.min(d, ((indoors ? 9 : 38) * dt) / 3); if (d < 1.5 || q.t > 14) { burst(q.p, 40, 5, "#b9f0a8", 0.55); trails.splice(i, 1); break; } q.p.x += (dx / d) * go; q.p.z += (dz / d) * go; let roof = 0; if (!indoors && !k && d > 6) for (const w of solids()) if ((w.hw ?? 0) > 2 && Math.hypot(q.p.x + (dx / d) * 5 - w.x, q.p.z + (dz / d) * 5 - w.z) < Math.hypot(w.hw, w.hd) + 2) roof = Math.max(roof, w.h ?? 5); if (!k) q.roof = roof; const y = Math.max(floor(q.p.x, q.p.z), q.roof) + (d < 12 ? 1.5 : 3) + Math.sin(q.t * 5) * 0.5; q.p.y += (y - q.p.y) * Math.min(1, dt * 2.6); puff(q.p.x + (Math.random() - 0.5) * 0.5, q.p.y, q.p.z + (Math.random() - 0.5) * 0.5, 0, 0.12, 0, 5 + Math.random() * 2, indoors ? 0.4 : 0.62, "#9adf86", { drag: 0 }); }
      }
      for (const l of lamps) if (l.t > 0) { l.t -= dt; const k = Math.min(1, l.t / 2, (45 - l.t) * 3), f = k * (0.92 + Math.sin(l.t * 9) * 0.05); l.g.visible = l.t > 0; l.g.children[0].material.opacity = f * 0.8; l.g.children[1].material.opacity = f; l.pool.material.opacity = f * 0.55; l.g.position.y += Math.sin(l.t * 1.7) * 0.002; }
      let n = 0; for (const b of beds) if (b.t > 0) { b.t -= dt; b.age += dt; const out = Math.min(1, b.t / 1.5); for (let i = 0; i < 13; i++) { const a = i * 2.4 + b.seed, r = Math.sqrt(i / 13) * 1.9, g = Math.min(1, Math.max(0, b.age * 3.2 - i * 0.12)), k = (1 - (1 - g) ** 3) * out * (1.15 - (i / 13) * 0.6); Q.setFromEuler(new THREE.Euler(Math.cos(a) * r * 0.32, a, -Math.sin(a) * r * 0.32, "XZY")); ice.setMatrixAt(n++, M.compose(V.set(b.at.x + Math.sin(a) * r, b.at.y, b.at.z + Math.cos(a) * r), Q, S.set(k || 1e-4, k * (0.8 + ((i * 7) % 5) * 0.16) || 1e-4, k || 1e-4))); } } ice.count = n; ice.visible = n > 0; if (n) ice.instanceMatrix.needsUpdate = true;
      let live = false; for (let i = 0; i < N; i++) { const p = P[i]; if (p.life <= 0) { if (size[i]) { size[i] = 0; live = true; } continue; } live = true; p.life -= dt; const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = Math.max(0, Math.min(1, (p.life / p.full) * 1.6)); pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; col[i * 3] = p.r * k; col[i * 3 + 1] = p.g * k; col[i * 3 + 2] = p.b * k; size[i] = p.s; }
      pts.visible = live; if (live) for (const k in geo.attributes) geo.attributes[k].needsUpdate = true;
    },
    get counts() { return { lamps: lamps.filter((l) => l.t > 0).length, ice: beds.filter((b) => b.t > 0).length, trails: trails.length, shots: shots.length }; },
  };
}
