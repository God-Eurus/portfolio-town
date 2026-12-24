// Realistic test street: photographed surfaces, sky lighting, real proportions (1 unit = 1 m).
// Stands alone on purpose; nothing here touches the main town.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const dev = new URLSearchParams(location.search).has("dev"), phone = matchMedia("(pointer: coarse)").matches, A = "./assets/real/";
const renderer = new THREE.WebGLRenderer({ antialias: phone, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, 0.08, 400);
const FOG = new THREE.Color("#8a88a0"); scene.fog = new THREE.FogExp2(FOG, 0.0125);

// ---------- helpers ----------
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), span = (a, b) => a + rnd() * (b - a);
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1) * 0.3 + noise(x * 4.7, y * 4.7 + 3) * 0.15;
const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TL = new THREE.TextureLoader(), waits = [];
function tex(n, srgb) { let t; waits.push(new Promise((ok, no) => { t = TL.load(A + n, ok, undefined, () => no(new Error("missing " + n))); })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = phone ? 2 : 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// Settled snow: any surface facing up whitens, broken up by noise. One patch for every material.
function frost(m, amount = 1) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uFrost = { value: amount };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN;").replace("#include <fog_vertex>", `#include <fog_vertex>
      vec4 wq = vec4(transformed, 1.0); vec3 wn = objectNormal;
      #ifdef USE_INSTANCING
        wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
      #endif
      vWP = (modelMatrix * wq).xyz; vWN = normalize(mat3(modelMatrix) * wn);`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vWP; varying vec3 vWN; uniform float uFrost;
      float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
      float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float frostAt;`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      { float n = n3(vWP * 3.1) * .6 + n3(vWP * 13.) * .4; frostAt = smoothstep(.35, .75, vWN.y + (n - .5) * .7) * uFrost;
        diffuseColor.rgb *= mix(.72, 1.08, n3(vWP * .55)); // weather stains, so tiling never shows
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .84, .92), frostAt); }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .92, frostAt);");
  };
  m.customProgramCacheKey = () => "frost"; return m;
}
const surf = (n, o = {}, f = 1) => { const r = tex(n + "_r.jpg"), m = new THREE.MeshStandardMaterial({ map: tex(n + "_d.jpg", true), normalMap: tex(n + "_n.jpg"), roughnessMap: r, aoMap: r, ...o }); return frost(m, f); };
const M = {
  stone: surf("stone", { color: "#b9b6b4" }), plaster: surf("plaster", { color: "#c9bda6" }), wood: surf("wood", { color: "#6e5b4c" }), door: surf("wood", { color: "#4b5a4c" }, 0), slate: surf("slate", { color: "#8f929c" }, 0.8),
  bark: surf("bark"), cobble: surf("cobble", { color: "#a19c98" }, 0.25), snow: surf("snow", { color: "#e6ebf5", normalScale: new THREE.Vector2(0.55, 0.55) }, 0),
  iron: frost(new THREE.MeshStandardMaterial({ color: "#1d1e22", roughness: 0.55, metalness: 0.75 }), 0.8), gold: new THREE.MeshStandardMaterial({ color: "#b48a4a", roughness: 0.4, metalness: 0.9 }),
  ice: new THREE.MeshStandardMaterial({ color: "#cfdcec", roughness: 0.12, transparent: true, opacity: 0.55 }), dark: new THREE.MeshStandardMaterial({ color: "#14161d", roughness: 0.12, envMapIntensity: 1.6 }),
};
const TILE = { stone: 2.6, plaster: 3, wood: 1.1, door: 1.1, slate: 3.4, bark: 0.9, cobble: 2.5, snow: 2.4 };
M.wood.normalScale.set(1.3, 1.3); M.stone.normalScale.set(1.4, 1.4);

// a pane seen from the street: warm room, soft curtains, a shelf in shadow
const pane = (k) => canvasTex(256, 384, (x, w, h) => {
  const g = x.createRadialGradient(w * (0.4 + k * 0.1), h * 0.35, 10, w / 2, h * 0.5, h * 0.7); g.addColorStop(0, "#ffd68c"); g.addColorStop(0.35, "#d98d3c"); g.addColorStop(1, "#3a1c0d"); x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.fillStyle = "rgba(28,14,8,.75)"; x.fillRect(0, h * 0.72, w, 9); for (let i = 0; i < 9; i++) { const u = (i + 0.2) * (w / 9), q = 18 + ((i * 37 + k * 23) % 46); x.fillRect(u, h * 0.72 - q, 12 + ((i * 13) % 12), q); } x.fillRect(0, h * 0.86, w, h);
  for (const e of [0, 1]) for (let i = 0; i < 5; i++) { x.fillStyle = `rgba(${70 + i * 14},${30 + i * 7},20,.55)`; x.beginPath(); x.moveTo(e ? w - i * 13 : i * 13, 0); x.lineTo(e ? w - i * 13 - 17 : i * 13 + 17, 0); x.quadraticCurveTo(e ? w - i * 8 : i * 8, h * 0.6, e ? w - i * 5 : i * 5, h); x.lineTo(e ? w : 0, h); x.fill(); }
});
const LIT = [0, 1, 2].map((k) => { const t = pane(k); return new THREE.MeshStandardMaterial({ color: "#0c0a09", emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 1.5, roughness: 0.1 }); });

const shopView = (trade) => { const t = canvasTex(440, 147, (x) => { const w = 1536, h = 512; x.scale(440 / w, 147 / h); // painted small on purpose: old glass is never sharp
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#c98a45"); g.addColorStop(0.6, "#a8672c"); g.addColorStop(1, "#3b1f10"); x.fillStyle = g; x.fillRect(0, 0, w, h); const R = (c, a, b, p, q) => { x.fillStyle = c; x.fillRect(a, b, p, q); }, D = "#2a160c", DD = "#4a2814";
  for (let i = 0; i < 24; i++) R(i % 2 ? "rgba(60,28,10,.16)" : "rgba(255,210,140,.06)", i * 64, 0, 64, h * 0.74); R("#54301a", 0, h * 0.74, w, 10); R("#2e190d", 0, h * 0.76, w, h);
  for (const u of [0.22, 0.52, 0.8]) { const q = x.createRadialGradient(u * w, h * 0.2, 4, u * w, h * 0.24, h * 0.62); q.addColorStop(0, "rgba(255,236,190,.95)"); q.addColorStop(0.12, "rgba(255,205,130,.5)"); q.addColorStop(1, "rgba(255,180,90,0)"); x.fillStyle = q; x.fillRect(0, 0, w, h); R(D, u * w - 2, 0, 4, h * 0.14); x.fillStyle = "#1f120b"; x.beginPath(); x.moveTo(u * w - 34, h * 0.2); x.lineTo(u * w + 34, h * 0.2); x.lineTo(u * w + 12, h * 0.13); x.lineTo(u * w - 12, h * 0.13); x.fill(); }
  const shelf = (a, b, p) => { for (let r = 0; r < 4; r++) { R(D, a, b + r * 74 + 62, p, 7); for (let c = 0, q = a + 6; q < a + p - 16; c++) { const z = 9 + hash(c, r + a) * 13, l = 32 + hash(r, c + a) * 24; R(["#3a1a0f", "#232a22", "#4a3517", "#1f2028", "#50301b"][(c * 3 + r) % 5], q, b + r * 74 + 62 - l, z, l); q += z + 1.5; } } R(D, a - 7, b - 12, 8, 330); R(D, a + p, b - 12, 8, 330); };
  const chair = (a, s, c) => { x.save(); x.translate(a, h * 0.93); x.scale(s, s); R(c, -52, -78, 104, 24); x.fillStyle = c; x.beginPath(); x.roundRect(-50, -196, 100, 112, 26); x.fill(); R(DD, -58, -118, 14, 62); R(DD, 44, -118, 14, 62); for (const e of [-46, 38]) R(D, e, -56, 9, 58); x.restore(); };
  if (trade === "craft") { shelf(60, 70, 230); chair(430, 1.05, "#35170f"); chair(1090, 1.15, "#1d241c"); R(DD, 600, h * 0.66, 330, 16); for (const e of [622, 896]) R(D, e, h * 0.68, 13, 160); R("#8d6a3c", 690, h * 0.5, 38, 78); x.fillStyle = "#c79b5b"; x.beginPath(); x.moveTo(664, h * 0.5); x.lineTo(754, h * 0.5); x.lineTo(732, h * 0.38); x.lineTo(686, h * 0.38); x.fill(); for (let i = 0; i < 6; i++) R(["#4a2015", "#28332a", "#6d4f24", "#33242f", "#574a36", "#20262d"][i], 1270 + i * 36, 130, 27, 300); }
  else { shelf(50, 70, 330); shelf(1130, 70, 350); R(DD, 520, h * 0.7, 500, 22); R(D, 540, h * 0.74, 460, 150); x.strokeStyle = "#a47c3c"; x.lineWidth = 7; x.beginPath(); x.moveTo(770, h * 0.7); x.lineTo(770, h * 0.42); x.moveTo(690, h * 0.45); x.lineTo(850, h * 0.45); x.stroke(); for (const e of [690, 850]) { x.beginPath(); x.arc(e, h * 0.56, 30, 0, 3.1416); x.stroke(); } for (let i = 0; i < 4; i++) R(["#5e2d1c", "#33413a", "#6d5126", "#2c3140"][i], 560 + i * 4, h * 0.7 - 20 - i * 19, 100 - i * 9, 17); }
  x.globalCompositeOperation = "multiply"; x.fillStyle = "#b98a5c"; x.fillRect(0, h * 0.3, w, h); x.globalCompositeOperation = "source-over"; for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${i % 2 ? "255,214,150" : "20,8,2"},.05)`; x.beginPath(); x.ellipse(hash(i, 4) * w, hash(i, 5) * h, 20 + hash(i, 6) * 90, 14 + hash(i, 7) * 40, 0, 0, 7); x.fill(); }
  const v = x.createLinearGradient(0, 0, w, 0); v.addColorStop(0, "rgba(15,7,3,.75)"); v.addColorStop(0.1, "rgba(15,7,3,0)"); v.addColorStop(0.9, "rgba(15,7,3,0)"); v.addColorStop(1, "rgba(15,7,3,.75)"); x.fillStyle = v; x.fillRect(0, 0, w, h);
}); return new THREE.MeshStandardMaterial({ color: "#0c0a09", emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 1.9, roughness: 0.1, name: "lit" }); };

// Collects geometry per material, in world space, then merges: one draw call per surface.
const bins = new Map(), stack = [new THREE.Matrix4()], tmp = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion();
const at = (x, y, z, ry, fn) => { stack.push(stack.at(-1).clone().multiply(tmp.makeRotationY(ry).setPosition(x, y, z))); fn(); stack.pop(); };
function put(mat, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (g.index) g = g.toNonIndexed(); g.applyMatrix4(tmp.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1))).applyMatrix4(stack.at(-1));
  for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k); if (!bins.has(mat)) bins.set(mat, []); bins.get(mat).push(g);
}
function boxUV(g, w, h, d, tile, grain) { // metres to texture repeats, wood grain along the longest side
  const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ox = rnd() * 9, oy = rnd() * 9;
  for (let i = 0; i < p.count; i++) { const X = Math.abs(n.getX(i)) > 0.6, Y = Math.abs(n.getY(i)) > 0.6; let a = X ? p.getZ(i) : p.getX(i), b = Y ? p.getZ(i) : p.getY(i); if (grain && ((w >= h && w >= d && !X) || (d > w && d >= h && !Y && X))) [a, b] = [b, a]; u.setXY(i, a / tile + ox, b / tile + oy); }
  return g;
}
function box(name, w, h, d, x, y, z, r = {}) { // centred in x,z; y = bottom
  const wood = name === "wood" || name === "door", g = new THREE.BoxGeometry(w, h, d, wood ? 1 + Math.floor(w / 0.6) : 1, wood ? 1 + Math.floor(h / 0.6) : 1, 1); if (TILE[name]) boxUV(g, w, h, d, TILE[name], wood);
  if (name === "wood") { const p = g.attributes.position, k = rnd() * 50; for (let i = 0; i < p.count; i++) { p.setX(i, p.getX(i) + (noise(p.getY(i) * 1.6 + k, 1) - 0.5) * 0.05); p.setY(i, p.getY(i) + (noise(p.getX(i) * 1.6 + k, 5) - 0.5) * 0.05); } } // hand-hewn
  put(M[name], g, x, y + h / 2, z, r.rx, r.ry, r.rz);
}
const cyl = (name, a, b, h, x, y, z, r = {}, seg = 14) => put(M[name], new THREE.CylinderGeometry(a, b, h, seg), x, y + h / 2, z, r.rx, r.ry, r.rz);

// ---------- buildings ----------
function windowAt(x, y, z, w, h, { trim = "wood", lit = true, cols = 2, rows = 3, view } = {}) { // deep surround, leaded panes, snowy sill
  const T = trim === "stone" ? 0.2 : 0.13, D = 0.2;
  const g = new THREE.PlaneGeometry(w, h); put(view ?? (lit ? LIT[Math.floor(rnd() * 3)] : M.dark), g, x, y + h / 2, z + 0.015);
  for (const e of [-1, 1]) box(trim, T, h + T * 2, D, x + e * (w / 2 + T / 2), y - T, z + D / 2); box(trim, w, T, D, x, y + h, z + D / 2); box(trim, w + T * 2 + 0.16, 0.1, D + 0.14, x, y - T, z + (D + 0.14) / 2);
  for (let i = 1; i < cols; i++) box("iron", 0.03, h, 0.03, x - w / 2 + (i * w) / cols, y, z + 0.04); for (let i = 1; i < rows; i++) box("iron", w, 0.025, 0.03, x, y + (i * h) / rows, z + 0.04);
  drift(x, y - T + 0.1, z + D / 2 + 0.08, w + 0.2, 0.24, 0.07);
}
function drift(x, y, z, w, d, h) { // a soft ridge of snow lying on a ledge
  const g = new THREE.SphereGeometry(1, 14, 6, 0, 6.2832, 0, 1.5708), p = g.attributes.position, k = rnd() * 40; for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getZ(i), q = 0.75 + noise(u * 3 + k, v * 2) * 0.5; p.setXYZ(i, (Math.sign(u) * Math.abs(u) ** 0.6 * w) / 2, p.getY(i) * h * q, (v * d) / 2); } g.computeVertexNormals(); uvFlat(g); put(M.snow, g, x, y, z);
}
function uvFlat(g) { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / TILE.snow, p.getZ(i) / TILE.snow); return g; }
function doorAt(x, z, w, h, trim) {
  for (let i = 0; i < 5; i++) box("door", w / 5 - 0.012, h, 0.07, x - w / 2 + (i + 0.5) * (w / 5), 0.3, z + 0.02); for (const y of [0.75, 1.9]) box("iron", w * 0.86, 0.07, 0.02, x - 0.06, y, z + 0.066);
  put(M.iron, new THREE.TorusGeometry(0.075, 0.014, 6, 16), x + w * 0.34, 1.32, z + 0.09); for (const e of [-1, 1]) box(trim, 0.22, h + 0.24, 0.26, x + e * (w / 2 + 0.11), 0.3, z + 0.12); box(trim, w + 0.7, 0.28, 0.32, x, h + 0.3, z + 0.14);
  for (let i = 0; i < 2; i++) box("stone", w + 1 - i * 0.4, 0.15, 1.1 - i * 0.4, x, i * 0.15, z + 0.52 - i * 0.18); drift(x - 0.6, 0.15, z + 0.9, 0.6, 0.24, 0.08);
}
function roof(w, d, y, h, over = 0.45) { // ridge along x; slates, bargeboards, then lying snow that thins to bare slate
  const run = d / 2 + over, a = Math.atan2(h, d / 2), L = run / Math.cos(a), W = w + over * 2;
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(W, 0.12, L, 20, 1, 8), p = g.attributes.position, u = g.attributes.uv, k = rnd() * 30; for (let i = 0; i < p.count; i++) { u.setXY(i, p.getX(i) / TILE.slate, -p.getZ(i) / TILE.slate); p.setY(i, p.getY(i) + (noise(p.getX(i) * 0.5 + k, p.getZ(i) * 0.5) - 0.7) * 0.16); } // old rafters sag
    g.computeVertexNormals(); const cy = y + h - (L / 2) * Math.sin(a) + 0.04, cz = (L / 2) * Math.cos(a); const place = (m, q, up) => put(m, q, 0, cy + up * Math.cos(a), s * (cz + up * Math.sin(a)), s > 0 ? a : -a, 0, 0);
    if (s < 0) g.rotateY(Math.PI); place(M.slate, g, 0);
    const n = new THREE.PlaneGeometry(W + 0.06, L + 0.1, 48, 22).rotateX(-Math.PI / 2), q = n.attributes.position; for (let i = 0; i < q.count; i++) { const X = q.getX(i), Z = q.getZ(i) * s, e = Math.min(1, (W / 2 + 0.03 - Math.abs(X)) * 6, (L / 2 + 0.05 - Math.abs(Z)) * 6); q.setY(i, 0.02 + (fbm(X * 0.55 + k, Z * 0.7) - 0.40 - step(-0.4, 1, Z / L) * -0.1) * 0.42 * Math.max(0, e) - (e <= 0.01 ? 0.08 : 0)); } n.computeVertexNormals(); uvFlat(n); place(M.snow, n, 0.03);
    for (let i = 0; i < W * 3.2; i++) { const l = span(0.08, 0.5) * (noise(i * 0.4, k) + 0.3), X = -W / 2 + rnd() * W; const ey = y + h - L * Math.sin(a), ez = L * Math.cos(a); put(M.ice, new THREE.ConeGeometry(0.018, l, 5).rotateX(Math.PI), X, ey - l / 2, s * ez); }
    for (const e of [-1, 1]) box("wood", 0.07, 0.24, L, (e * W) / 2, cy - 0.2, s * cz, { rx: s * a });
  }
}
function gableWall(name, w, d, y, h) { for (const e of [-1, 1]) { const s = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, h)]), g = new THREE.ShapeGeometry(s), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / TILE[name], u.getY(i) / TILE[name]); put(M[name], g, (e * w) / 2, y, 0, 0, (e * Math.PI) / 2, 0); } }
function chimney(x, y, z, h) { box("stone", 0.95, h, 0.75, x, y, z); box("stone", 1.15, 0.14, 0.95, x, y + h, z); for (const e of [-0.22, 0.22]) cyl("stone", 0.11, 0.14, 0.45, x + e, y + h + 0.14, z); drift(x, y + h + 0.13, z, 1.1, 0.9, 0.12); }
const LAMPS = []; // where a lantern hangs, in world space
function sign(text, sub, x, y, z, w, bg, fg) {
  const t = canvasTex(1024, 200, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${i % 2 ? "255,240,210" : "0,0,0"},.05)`; c.fillRect(hash(i, 1) * W, hash(i, 2) * H, 40 + hash(i, 3) * 160, 1.5); } c.fillStyle = fg; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "600 92px Georgia, serif"; c.fillText(text, W / 2, sub ? H * 0.42 : H / 2); if (sub) { c.font = "italic 34px Georgia, serif"; c.fillText(sub, W / 2, H * 0.8); } });
  const h = w * (200 / 1024), m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }); put(m, new THREE.PlaneGeometry(w, h), x, y + h / 2, z + 0.085); box("wood", w + 0.14, h + 0.14, 0.08, x, y - 0.07, z + 0.03);
}
function house({ w, d, g = 3, up = 2.8, floors = 1, jetty = 0.35, rh = 4, timber = true, shop, dim = false }) { // front faces +z
  box("stone", w, g, d, 0, 0, 0); const W = w + jetty * (timber ? 1 : 0), D = d + jetty * 2 * (timber ? 1 : 0), H = up * floors, skin = timber ? "plaster" : "stone", z = D / 2, y = g;
  box(skin, W, H, D, 0, y, 0); gableWall(skin, W, D, y + H, rh); roof(W, D, y + H, rh); box("stone", w + 0.16, 0.35, d + 0.16, 0, 0, 0);
  if (timber) {
    for (const s of [1, -1]) for (let f = 0; f < floors; f++) { const Y = y + f * up; box("wood", W + 0.1, 0.24, 0.2, 0, Y - 0.04, s * z); box("wood", W + 0.06, 0.18, 0.14, 0, Y + up - 0.2, s * z); const n = Math.round(W / 1.5); for (let i = 0; i <= n; i++) box("wood", span(0.15, 0.2), up, 0.14, -W / 2 + 0.09 + (i * (W - 0.18)) / n, Y, s * z); for (const e of [-1, 1]) box("wood", 0.14, up * 1.05, 0.1, e * (W / 2 - W / n / 2), Y - 0.03, s * z, { rz: e * 0.5 }); }
    for (const e of [-1, 1]) { for (let i = 0; i <= 4; i++) box("wood", 0.17, H + rh * (1 - Math.abs(i / 2 - 1)) * 0.98, 0.14, (e * W) / 2, y, -D / 2 + 0.09 + (i * (D - 0.18)) / 4, { ry: Math.PI / 2 }); for (let f = 0; f <= floors; f++) box("wood", 0.14, 0.2, D, (e * W) / 2, y + f * up - 0.05, 0); }
    for (let i = 0; i < 5; i++) box("wood", 0.2, 0.2, 0.75, -w / 2 + 0.3 + (i * (w - 0.6)) / 4, g - 0.24, d / 2 + 0.02);
  } else for (const e of [-1, 1]) for (let i = 0; i < (g + H) / 0.45; i++) box("stone", i % 2 ? 0.62 : 0.4, 0.42, 0.1, e * (w / 2 - (i % 2 ? 0.28 : 0.17)), i * 0.45, d / 2 + 0.03); // quoins
  const n = Math.max(2, Math.round(W / 2.6)); for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) windowAt(-W / 2 + ((i + 0.5) * W) / n, y + f * up + 0.75, z + (timber ? 0.05 : 0), 0.95, 1.35, { trim: timber ? "wood" : "stone", lit: dim ? rnd() > 0.55 : rnd() > 0.2 });
  for (const e of [-1, 1]) at((e * W) / 2, 0, 0, (e * Math.PI) / 2, () => { windowAt(0, y + 0.8, 0.04, 0.9, 1.3, { trim: timber ? "wood" : "stone", lit: rnd() > 0.5 }); });
  chimney(-w * 0.28, y + H + rh * 0.35, -d * 0.12, rh * 0.95);
  const dx = shop ? w / 2 - 1.35 : -w / 2 + 1.4; doorAt(dx, d / 2, 1.05, 2.15, timber ? "wood" : "stone");
  if (shop) { const sw = w - 3.6, sx = -w / 2 + 0.55 + sw / 2; windowAt(sx, 0.95, d / 2, sw, 1.55, { trim: shop.trim, cols: Math.round(sw / 0.55), rows: 2, view: shopView(shop.trade) }); box(shop.trim, sw + 0.4, 0.62, 0.3, sx, 0.12, d / 2 + 0.1); sign(shop.name, shop.sub, sx, g - 0.42 + (timber ? -0.02 : 0.28), d / 2 + (timber ? jetty + 0.1 : 0.1), Math.min(sw + 0.3, 4.2), shop.bg, shop.fg); }
  else windowAt(w / 2 - 1.6, 1, d / 2, 1.3, 1.3, { trim: timber ? "wood" : "stone", cols: 3, lit: !dim });
  if (!dim) { const lx = dx - 0.95; box("iron", 0.04, 0.04, 0.55, lx, 2.72, d / 2 + 0.28); LAMPS.push(new THREE.Vector3(lx, 2.7, d / 2 + 0.52).applyMatrix4(stack.at(-1))); }
}
const ROAD = 3.1, FRONT = 5.2; // half width of the cobbles; building line
const rowY = (x) => Math.sin(x * 0.045) * 0.5;
at(-4.6, 0, -FRONT - 3.6, 0, () => house({ w: 8.6, d: 7.2, rh: 4.6, shop: { name: "The Craftings", sub: "bespoke furniture & interiors", bg: "#26332a", fg: "#d9c48f", trim: "wood", trade: "craft" } }));
at(5.9, 0, -FRONT - 3.3, 0, () => house({ w: 7.4, d: 6.6, g: 3.5, floors: 2, up: 2.7, timber: false, rh: 3.7, shop: { name: "Razlot", sub: "accounting", bg: "#152c33", fg: "#e2c98a", trim: "stone", trade: "ledger" } }));
at(-14.6, 0, -FRONT - 3.4, 0.05, () => house({ w: 7.4, d: 6.4, floors: 2, up: 2.6, rh: 4.2, timber: false, dim: true })); at(15.2, 0, -FRONT - 3.6, -0.04, () => house({ w: 8.4, d: 7, rh: 4.4, dim: true })); at(25, 0, -FRONT - 3, -0.1, () => house({ w: 7, d: 6, floors: 2, rh: 3.8, dim: true })); at(-24.5, 0, -FRONT - 3, 0.1, () => house({ w: 8, d: 6, rh: 4.6, dim: true }));
at(-17, 0, FRONT + 4.2, Math.PI, () => house({ w: 8.4, d: 6.8, rh: 4.6, dim: true })); at(18, 0, FRONT + 4, Math.PI + 0.05, () => house({ w: 7.6, d: 6.6, floors: 2, rh: 4, dim: true, timber: false })); at(35.5, 0, 1, -Math.PI / 2, () => house({ w: 11, d: 7, floors: 2, rh: 5, dim: true })); at(-35.5, 0, 0, Math.PI / 2, () => house({ w: 11, d: 7, floors: 2, rh: 5, dim: true, timber: false }));

// ---------- ground: cobbles, with snow lying as real relief that thins where feet have been ----------
const groundAt = (x, z) => { const r = Math.abs(z), far = step(9, 40, r) + step(36, 60, Math.abs(x)); return -0.02 + (fbm(x * 0.7, z * 0.9) - 0.42) * 0.2 + step(1.6, ROAD, r) * 0.17 + Math.exp(-(((r - ROAD - 0.35) / 0.4) ** 2)) * 0.1 - Math.exp(-(((r - 0.9) / 0.32) ** 2)) * 0.05 + far * fbm(x * 0.05, z * 0.05) * 3; };
{
  const g = new THREE.PlaneGeometry(76, 7.4, 1, 1).rotateX(-Math.PI / 2), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / TILE.cobble, p.getZ(i) / TILE.cobble); put(M.cobble, g, 0, 0.03, 0);
  const s = new THREE.PlaneGeometry(130, 90, phone ? 160 : 260, phone ? 90 : 150).rotateX(-Math.PI / 2), q = s.attributes.position;
  for (let i = 0; i < q.count; i++) { let x = q.getX(i), z = q.getZ(i); z = Math.sign(z) * 45 * Math.abs(z / 45) ** 1.6; q.setZ(i, z); q.setY(i, groundAt(x, z)); }
  s.computeVertexNormals(); uvFlat(s); M.ground = frost(M.snow.clone(), 0); put(M.ground, s); // separate, so it receives shadows without casting any
}
for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 : -1, x = -30 + i * 2.4 + rnd(); if (e > 0 && Math.abs(x - 1) < 12) continue; drift(x, 0.05, e * (FRONT - 0.05), span(1, 2.6), span(0.5, 1), span(0.12, 0.34)); }
{ // low wall and iron railings on the open side, looking out to the trees
  for (let i = 0; i < 9; i++) { const x = -10.6 + i * 2.4; box("stone", 2.42, 0.7, 0.42, x, 0, FRONT + 0.3); box("stone", 2.44, 0.1, 0.54, x, 0.7, FRONT + 0.3); drift(x, 0.79, FRONT + 0.3, 2.3, 0.5, 0.11); }
  for (const [x, z] of [[-1.2, 4.4]]) { box("wood", 1.7, 0.07, 0.42, x, 0.46, z); box("wood", 1.7, 0.3, 0.05, x, 0.68, z + 0.22, { rx: 0.14 }); for (const e of [-0.7, 0.7]) box("iron", 0.05, 0.46, 0.4, x + e, 0, z); drift(x, 0.52, z, 1.5, 0.36, 0.06); }
  for (const [x, z, s] of [[-7.9, -4.6, 1], [-7.2, -4.75, 0.8]]) { cyl("wood", 0.3 * s, 0.27 * s, 0.85 * s, x, 0, z, {}, 18); for (const y of [0.12, 0.62]) cyl("iron", 0.31 * s, 0.31 * s, 0.05, x, y * s, z, {}, 18); drift(x, 0.85 * s, z, 0.55 * s, 0.55 * s, 0.09); }
}
const POSTS = [[-9.8, -3.75], [1.55, -3.75], [11, -3.75], [-5, 3.8], [6.4, 3.8]];
for (const [x, z] of POSTS) { cyl("iron", 0.05, 0.075, 2.75, x, 0, z); cyl("iron", 0.13, 0.17, 0.35, x, 0, z, {}, 8); cyl("iron", 0.07, 0.07, 0.07, x, 1.1, z); const e = z < 0 ? 1 : -1; box("iron", 0.045, 0.045, 0.62, x, 2.72, z + e * 0.26); box("iron", 0.03, 0.5, 0.03, x, 2.3, z + e * 0.18, { rx: e * 0.75 }); LAMPS.push(new THREE.Vector3(x, 2.7, z + e * 0.5)); }

// ---------- firs: drooping needle sprays on real bark, instanced ----------
const spray = canvasTex(512, 512, (x, w, h) => {
  const twig = (x0, y0, a, L, d) => { // stem, side shoots, then needles that shorten toward the tip
    const P = (t) => [x0 + Math.cos(a) * L * t, y0 + Math.sin(a) * L * t]; x.strokeStyle = "#3a2d24"; x.lineWidth = 1.5 + d * 1.5; x.beginPath(); x.moveTo(x0, y0); x.lineTo(...P(1)); x.stroke();
    if (d) for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { const t = i / 9.5 + (s > 0 ? 0.04 : 0); twig(...P(t), a + s * 0.82, L * 0.44 * (1 - t * 0.8), d - 1); }
    const n = Math.floor(L / 4.2); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const t = i / n, q = a + s * (0.55 + hash(i, a * 9 + s) * 0.4), l = (10 + hash(i, L) * 8) * (1 - t * 0.35), k = 40 + hash(i * 3, s + L) * 44, [px, py] = P(t); x.strokeStyle = `rgb(${k * 0.66 | 0},${k | 0},${k * 0.72 | 0})`; x.lineWidth = 1.7; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(q) * l, py + Math.sin(q) * l); x.stroke(); }
  }; twig(2, h / 2, 0, w - 24, 1);
});
const FIR = frost(new THREE.MeshStandardMaterial({ map: spray, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95 }), 0.5);
{ // needles are thinner than a pixel far away: lift alpha with distance so firs stay full
  const base = FIR.onBeforeCompile; FIR.onBeforeCompile = (q) => { base(q); q.fragmentShader = q.fragmentShader.replace("#include <alphatest_fragment>", "{ vec2 px = vMapUv * 512.; float lod = max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))); diffuseColor.a *= 1. + lod * .55; }\n#include <alphatest_fragment>"); }; FIR.customProgramCacheKey = () => "fir";
}
{
  const trees = []; for (let i = 0; i < 46; i++) { const x = -44 + rnd() * 88, z = FRONT + 3.5 + rnd() ** 0.8 * 30; if ((Math.abs(x + 17) < 7 || Math.abs(x - 18) < 7) && z < 17) continue; trees.push([x, z, span(6, 13)]); } trees.push([-9.5, 9.5, 11], [-1.6, 11, 9.5], [8.5, 9.2, 12]); for (let i = 0; i < 16; i++) trees.push([-42 + i * 5.6, -FRONT - 13 - rnd() * 9, span(9, 15)]);
  const blade = new THREE.PlaneGeometry(1, 0.8, 4, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), bp = blade.attributes.position; for (let i = 0; i < bp.count; i++) { const u = bp.getX(i); bp.setY(i, -u * u * 0.32 - Math.abs(bp.getZ(i)) * 0.35 + 0.12 * u); } blade.computeVertexNormals();
  const mats = [], O = new THREE.Object3D(); for (const [x, z, h] of trees) {
    const gy = 0.1 + step(9, 40, Math.abs(z)) * fbm(x * 0.05, z * 0.05) * 3 - 0.2; put(M.bark, new THREE.CylinderGeometry(0.03, h * 0.022, h, 8), x, gy + h / 2, z); const rows = Math.round(h * 2.6);
    for (let r = 0; r < rows; r++) { const t = r / rows, y = gy + h * (0.12 + t * 0.87), L = h * 0.25 * (1 - t) ** 0.85 + 0.22, n = Math.max(4, Math.round(11 - t * 6)); for (let k = 0; k < n; k++) { O.position.set(x, y + span(-0.12, 0.12), z); O.rotation.set(span(-0.3, 0.3), (k / n) * 6.283 + r * 1.3 + span(-0.2, 0.2), span(-0.12, 0.1) + t * 0.45, "YXZ"); O.scale.set(L * span(0.8, 1.12), L, L * 0.95); O.updateMatrix(); mats.push(O.matrix.clone()); } }
  }
  const im = new THREE.InstancedMesh(blade, FIR, mats.length); mats.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = !phone; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
}
for (const [m, gs] of bins) { const o = new THREE.Mesh(mergeGeometries(gs), m); o.castShadow = m !== M.ice && m !== M.cobble && m !== M.ground && !LIT.includes(m) && m.name !== "lit"; o.receiveShadow = true; scene.add(o); }

// ---------- light ----------
const SUN = new THREE.Vector3(-0.62, 0.42, 0.66).normalize(), sun = new THREE.DirectionalLight("#ffc9a0", 1.5); sun.position.copy(SUN).multiplyScalar(60); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -20, near: 5, far: 130 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 5; scene.add(sun);
async function sky() {
  const raw = new Uint8Array(await (await fetch(A + "dusk.rgbe")).arrayBuffer()), W = 256, H = 128, f = new Float32Array(W * H * 4); for (let i = 0; i < W * H; i++) { const e = 2 ** (raw[i * 4 + 3] - 128) / 255, o = ((H - 1 - Math.floor(i / W)) * W + (i % W)) * 4; f[o] = raw[i * 4] * e; f[o + 1] = raw[i * 4 + 1] * e; f[o + 2] = raw[i * 4 + 2] * e; f[o + 3] = 1; }
  const t = new THREE.DataTexture(f, W, H, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const g = new THREE.PMREMGenerator(renderer); scene.environment = g.fromEquirectangular(t).texture; g.dispose(); t.dispose();
  for (const m of [...bins.keys(), FIR]) m.envMapIntensity = (m === M.dark ? 1.6 : 0.42);
  const b = tex("sky.jpg", true), dome = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: { value: b }, fog: { value: FOG } }, vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }", fragmentShader: `uniform sampler2D t; uniform vec3 fog; varying vec3 d; void main(){ vec3 n = normalize(d); vec2 uv = vec2(atan(n.z, n.x) * .1591549 + .18, asin(clamp(n.y, .012, 1.)) * .3183099 + .5); vec3 c = textureGrad(t, uv, vec2(0.), vec2(0.)).rgb * vec3(.62,.62,.74); gl_FragColor = vec4(mix(fog, c, smoothstep(-.02, .28, n.y)), 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` })); dome.renderOrder = -1; scene.add(dome); dome.onBeforeRender = () => dome.position.copy(camera.position);
}
const glows = [];
async function lanterns() {
  const g = await new GLTFLoader().loadAsync(A + "lantern/Lantern_01.gltf"), b = new THREE.Box3().setFromObject(g.scene), s = 0.52 / (b.max.y - b.min.y), glowT = canvasTex(128, 128, (x) => { const r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,190,110,.75)"); r.addColorStop(0.25, "rgba(255,150,70,.25)"); r.addColorStop(1, "rgba(255,120,40,0)"); x.fillStyle = r; x.fillRect(0, 0, 128, 128); });
  const flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, 0.9) }), fg = new THREE.SphereGeometry(0.035, 8, 8).scale(1, 1.8, 1);
  LAMPS.sort((a, b) => Math.abs(a.x) - Math.abs(b.x)); LAMPS.forEach((p, i) => { // nearest the middle get real light
    const l = g.scene.clone(); l.scale.setScalar(s); l.position.set(p.x, p.y - 0.52 - b.min.y * s, p.z); scene.add(l); const f = new THREE.Mesh(fg, flame); f.position.set(p.x, p.y - 0.32, p.z); scene.add(f);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.setScalar(1.7); sp.position.copy(f.position); scene.add(sp); let L = null;
    if (i < (phone ? 2 : 4)) { L = new THREE.PointLight("#ff9a4a", 9, 9, 1.9); L.position.copy(f.position).y -= 0.12; scene.add(L); } glows.push({ sp, L, k: i * 7.3 });
  });
}

// ---------- the person: scanned-style body, wool cloak of our own over it ----------
let mixer = null, person = null;
async function people() {
  const g = await new GLTFLoader().loadAsync(A + "person.glb"); person = g.scene; const map = tex;
  const mk = (n) => new THREE.MeshStandardMaterial({ map: map(n + "_d.jpg", true), normalMap: map(n + "_n.jpg"), roughness: n === "head" ? 0.62 : 0.9, envMapIntensity: 0.5 }), mats = { body: mk("body"), head: mk("head"), opacity: new THREE.MeshStandardMaterial({ map: map("hair.png", true), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7, envMapIntensity: 0.4 }) };
  person.traverse((o) => { if (o.isMesh) { o.material = mats[["head", "opacity", "body"].find((k) => o.material.name.includes(k))]; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
  person.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(person); person.scale.multiplyScalar(1.7 / (b.max.y - b.min.y)); person.position.set(0.7, Math.max(0.03, groundAt(0.7, -2.5)) - 0.015, -2.5); person.rotation.y = 0.35; scene.add(person);
  mixer = new THREE.AnimationMixer(person); mixer.clipAction(g.animations[0]).play(); mixer.update(0.01); person.updateMatrixWorld(true);
  // cloak: rings from collar to calf, folds deepening on the way down, open a hand's width at the front
  const R = 30, C = 96, pos = [], uv = [], idx = []; for (let r = 0; r <= R; r++) { const t = r / R, y = 1.5 - t * 1.22, sh = step(0, 0.16, t), rx = 0.085 + sh * 0.185 + t * 0.13, rz = 0.085 + sh * 0.085 + t * 0.15; for (let c = 0; c <= C; c++) { const k = c / C, gap = 0.1 + t * 0.16, a = gap + k * (6.2832 - gap * 2), f = 1 + (Math.sin(k * 57 + Math.sin(k * 11) * 2) * 0.045 + Math.sin(k * 23) * 0.03) * step(0.12, 0.8, t) * 1.5; pos.push(Math.sin(a) * rx * f, y - (t > 0.97 ? noise(k * 30, 1) * 0.02 : 0) - 0.035 * Math.abs(Math.sin(a)) * sh * (1 - t), Math.cos(a) * rz * f - 0.01); uv.push(k * 7, t * 4); if (r < R && c < C) { const i = r * (C + 1) + c; idx.push(i, i + C + 1, i + 1, i + 1, i + C + 1, i + C + 2); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const weave = canvasTex(256, 256, (x) => { x.fillStyle = "#fff"; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = 150 + hash(i, 9) * 105; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(hash(i, 1) * 256, hash(i, 2) * 256, 1.5, 4); } }); weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  const wool = new THREE.MeshStandardMaterial({ color: "#3b2530", map: weave, bumpMap: weave, bumpScale: 1.5, roughness: 1, side: THREE.DoubleSide, envMapIntensity: 0.45 }), cloak = new THREE.Mesh(geo, wool); cloak.castShadow = cloak.receiveShadow = true;
  const hood = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.036, 12, 36).scale(1.15, 1, 1.7).rotateX(Math.PI / 2 + 0.28), wool); hood.position.set(0, 1.45, -0.035); hood.castShadow = true; const pin = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 8), M.gold); pin.position.set(0, 1.4, 0.125);
  const rig = new THREE.Group(); rig.add(cloak, hood, pin); rig.position.copy(person.position); rig.rotation.copy(person.rotation); scene.add(rig); people.rig = rig;
}

// ---------- falling snow ----------
const flakes = (() => { const N = phone ? 900 : 2200, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) p[i] = rnd(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, h: { value: 800 } }, vertexShader: `uniform float t, h; varying float a; void main(){ vec3 B = vec3(26., 13., 26.), q = position * B; q.y -= t * (.55 + position.x * .5); q.x += sin(t * .5 + position.z * 40.) * .4 + t * .22; q = mod(q - cameraPosition + B * .5, B) - B * .5 + cameraPosition; vec4 v = viewMatrix * vec4(q, 1.); float d = -v.z; a = smoothstep(.5, 1.6, d) * (1. - smoothstep(9., 13., d)) * .75; gl_PointSize = clamp((.012 + position.y * .014) * h / d, 1., 9.); gl_Position = projectionMatrix * v; }`, fragmentShader: "varying float a; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.82,.85,.94), a * smoothstep(.5, .1, r)); }" }); const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o); return o; })();

// ---------- camera on foot ----------
const me = { x: -1, z: 3.4, yaw: innerWidth < innerHeight ? -0.2 : 0.1, pitch: 0.05 }, keys = {}; let drag = null, touched = false, bob = 0;
addEventListener("keydown", (e) => { keys[e.code] = true; touched = true; }); addEventListener("keyup", (e) => { keys[e.code] = false; }); addEventListener("blur", () => { for (const k in keys) keys[k] = false; });
const fingers = new Map(); renderer.domElement.addEventListener("pointerdown", (e) => { fingers.set(e.pointerId, e); drag = e; touched = true; renderer.domElement.setPointerCapture(e.pointerId); }); addEventListener("pointermove", (e) => { if (!fingers.has(e.pointerId)) return; const o = fingers.get(e.pointerId); if (fingers.size === 1) { me.yaw -= (e.clientX - o.clientX) * 0.0035; me.pitch = Math.max(-0.7, Math.min(0.9, me.pitch + (e.clientY - o.clientY) * 0.0035)); } fingers.set(e.pointerId, e); }); for (const n of ["pointerup", "pointercancel"]) addEventListener(n, (e) => fingers.delete(e.pointerId));
function walk(dt) {
  const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) + (fingers.size === 2 ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0); me.yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * dt * 1.5; const n = Math.hypot(f, s) || 1, v = (keys.ShiftLeft ? 4.2 : 2.1) * dt;
  let x = me.x + ((-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) / n) * v, z = me.z + ((-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) / n) * v; x = Math.max(-29, Math.min(29, x)); z = Math.max(-FRONT + 1.5, Math.min(FRONT - 0.7, z)); if (person) { const dx = x - person.position.x, dz = z - person.position.z, d = Math.hypot(dx, dz); if (d < 0.75) { x += (dx / d) * (0.75 - d); z += (dz / d) * (0.75 - d); } } me.x = x; me.z = z; if (f || s) bob += v * 3.4;
  camera.position.set(x, 1.62 + Math.sin(bob * 2) * 0.014, z); camera.rotation.set(me.pitch, me.yaw, 0, "YXZ");
}

// ---------- picture ----------
let composer = null; const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.7, 0.92);
if (!phone) { // phones keep the plain image: post-processing costs them the most
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }", fragmentShader: "uniform sampler2D tDiffuse; varying vec2 v; void main(){ vec3 c = texture2D(tDiffuse, v).rgb; float l = dot(c, vec3(.3,.59,.11)); c = mix(vec3(l), c, .9); c = mix(c * vec3(.93,.98,1.08), c * vec3(1.05,1.,.94), smoothstep(.15,.75,l)); vec2 q = v - .5; c *= 1. - dot(q,q) * .55; gl_FragColor = vec4(c, 1.); }" }));
}
let dpr = Math.min(devicePixelRatio, phone ? 1.5 : 1.5);
function size() { renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight); composer?.setPixelRatio(dpr); composer?.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 66 : 52; camera.updateProjectionMatrix(); flakes.material.uniforms.h.value = innerHeight * dpr; } addEventListener("resize", size); size();
let last = performance.now(), fps = 60, slow = 0; const devEl = dev ? document.body.appendChild(Object.assign(document.createElement("div"), { id: "dev" })) : null;
function draw() { composer ? composer.render() : renderer.render(scene, camera); }
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now; walk(dt); mixer?.update(dt); flakes.material.uniforms.t.value = now / 1000;
  for (const g of glows) { const f = 0.93 + Math.sin(now * 0.009 + g.k) * 0.03 + Math.sin(now * 0.023 + g.k * 2) * 0.03; g.sp.material.opacity = f * 0.75; if (g.L) g.L.intensity = 9 * f; }
  draw(); if (raw < 0.25) { fps += (1 / Math.max(raw, 0.001) - fps) * 0.05; slow = fps < 48 ? slow + dt : 0; if (slow > 2 && dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.85); slow = 0; size(); } } if (devEl) devEl.textContent = `${Math.round(fps)} fps, dpr ${dpr.toFixed(2)}`; requestAnimationFrame(frame);
}
try {
  await Promise.all([sky(), lanterns(), people()]); await Promise.all(waits); walk(0); await renderer.compileAsync(scene, camera); draw(); renderer.shadowMap.autoUpdate = false; // nothing that casts a shadow moves enough to redraw it
  document.getElementById("veil").classList.add("off");
  const tip = document.getElementById("tip"); tip.textContent = phone ? "Drag to look. Two fingers to walk." : "Drag to look. W A S D to walk."; setTimeout(() => (tip.style.opacity = 0), 9000); requestAnimationFrame((n) => { last = n; frame(n); });
} catch (e) { document.getElementById("veil").textContent = "The street could not load. Please refresh."; console.error(e); }
if (dev) window.__street = { scene, camera, renderer, me, sun, bloom, M, draw, composer, THREE, people, get person() { return person; }, get fps() { return fps; } };
