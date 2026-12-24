// Winter trees: drooping needle sprays and bare twigs on alpha-cut cards, instanced.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { canvasTex, snowy } from "./geo.js";

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function foliage() { // left half: fir spray. right half: bare twigs above, bark below
  return canvasTex(1024, 512, (x) => {
    const line = (c, w, a, b, p, q) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(a, b); x.lineTo(p, q); x.stroke(); };
    const fir = (x0, y0, a, L, d) => {
      const P = (t) => [x0 + Math.cos(a) * L * t, y0 + Math.sin(a) * L * t]; line("#463a30", 2 + d * 2, x0, y0, ...P(1));
      if (d) for (let i = 1; i < 9; i++) for (const s of [-1, 1]) { const t = i / 9.5 + (s > 0 ? 0.04 : 0); fir(...P(t), a + s * 0.82, L * 0.46 * (1 - t * 0.8), d - 1); }
      const n = Math.floor(L / 4); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const t = i / n, q = a + s * (0.55 + hash(i, a * 9 + s) * 0.4), l = (12 + hash(i, L) * 9) * (1 - t * 0.35), k = 62 + hash(i * 3, s + L) * 52, [u, v] = P(t); line(`rgb(${(k * 0.72) | 0},${k | 0},${(k * 0.8) | 0})`, 2, u, v, u + Math.cos(q) * l, v + Math.sin(q) * l); }
    }; fir(2, 256, 0, 486, 1);
    const twig = (x0, y0, a, L, d) => { const u = x0 + Math.cos(a) * L, v = y0 + Math.sin(a) * L; line(d > 1 ? "#7a6c64" : "#8d8078", d * 1.7 + 0.8, x0, y0, u, v); if (!d) return; for (let i = 0; i < 4; i++) { const t = 0.35 + i * 0.21; twig(x0 + Math.cos(a) * L * t, y0 + Math.sin(a) * L * t, a + (i % 2 ? 1 : -1) * (0.45 + hash(i, L + a) * 0.45), L * (0.62 - i * 0.07), d - 1); } };
    x.save(); x.beginPath(); x.rect(514, 0, 510, 384); x.clip(); twig(516, 192, 0, 250, 3); x.restore();
    x.fillStyle = "#7a6c62"; x.fillRect(512, 392, 512, 120); for (let i = 0; i < 900; i++) { const k = 48 + hash(i, 2) * 76; x.fillStyle = `rgba(${k},${k * 0.88 | 0},${k * 0.78 | 0},.55)`; x.fillRect(512 + hash(i, 5) * 512, 392 + hash(i, 7) * 120, 2 + hash(i, 1) * 3, 8 + hash(i, 3) * 34); }
  });
}
function part(g, box, m, k = 1) { // keep position, normal, a uv window into the sheet, and a shade
  g = g.index ? g.toNonIndexed() : g; const u = g.attributes.uv, n = u.count; for (let i = 0; i < n; i++) u.setXY(i, box[0] + u.getX(i) * box[2], box[1] + u.getY(i) * box[3]); g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3).fill(k), 3)); if (m) g.applyMatrix4(m); return g;
}
const FIR = [0.002, 0.004, 0.496, 0.992], TWIG = [0.503, 0.255, 0.494, 0.74], BARK = [0.51, 0.01, 0.48, 0.2], O = new THREE.Object3D();
const place = (x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz, "YXZ"); O.scale.set(sx, sy, sz); O.updateMatrix(); return O.matrix; };
function blade(w, droop) { const g = new THREE.PlaneGeometry(1, w, 2, 2).rotateX(-Math.PI / 2).translate(0.5, 0, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i); p.setY(i, 0.1 * u - u * u * droop - Math.abs(p.getZ(i)) * 0.3); } g.computeVertexNormals(); return g; }

export function firTree(rows = 11) { // 7 units tall
  const out = [part(new THREE.CylinderGeometry(0.03, 0.2, 7, 6, 1, true).translate(0, 3.5, 0), BARK)];
  for (let r = 0; r < rows; r++) { const t = r / rows, y = 0.75 + t * 6, L = 2.25 * (1 - t) ** 0.85 + 0.25, n = Math.round(8 - t * 4); for (let k = 0; k < n; k++) { const h = hash(r, k); out.push(part(blade(0.8, 0.36), FIR, place(0, y + h * 0.3 - 0.15, 0, h * 0.5 - 0.25, (k / n) * 6.283 + r * 1.3 + h * 0.3, t * 0.4 - 0.05, L * (0.85 + h * 0.3), L, L), 0.62 + t * 0.4)); } }
  return mergeGeometries(out);
}
export function bareTree() { // trunk forks into limbs, limbs carry fans of twigs
  const out = [], limb = (x, y, z, dir, len, r, d) => {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), g = new THREE.CylinderGeometry(r * 0.62, r, len, d > 1 ? 6 : 4, 1, true).translate(0, len / 2, 0); out.push(part(g, BARK, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(1, 1, 1))));
    const e = [x + dir.x * len, y + dir.y * len, z + dir.z * len], n = d === 3 ? 4 : 3;
    if (!d) { for (let i = 0; i < 2; i++) out.push(part(new THREE.PlaneGeometry(1.9, 1.4).translate(0.95, 0, 0), TWIG, new THREE.Matrix4().compose(new THREE.Vector3(x + dir.x * len * 0.4, y + dir.y * len * 0.4, z + dir.z * len * 0.4), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), i * 1.57 + x)), new THREE.Vector3(1, 1, 1)))); return; }
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + len * 9 + d, s = 0.55 + hash(i, len * 7) * 0.45; limb(...e, dir.clone().multiplyScalar(0.9).add(new THREE.Vector3(Math.sin(a) * s, 0.5, Math.cos(a) * s)).normalize(), len * (0.6 + hash(i, r * 50) * 0.18), r * 0.6, d - 1); }
  }; limb(0, 0, 0, new THREE.Vector3(0.05, 1, 0).normalize(), 2.3, 0.3, 3); return mergeGeometries(out);
}
let mat; // one material for every tree
export function treeMaterial(wind) {
  if (mat) return mat; mat = new THREE.MeshLambertMaterial({ map: foliage(), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => { snowy(sh); sh.uniforms.uWind = wind;
    sh.vertexShader = "uniform float uWind;\n" + sh.vertexShader.replace("#include <project_vertex>", `{ vec4 wp = instanceMatrix * vec4(0.,0.,0.,1.); float k = max(position.y, 0.) * .006; transformed.x += sin(uWind * 1.1 + wp.x * .35 + wp.z * .2) * k; transformed.z += cos(uWind * .9 + wp.z * .3) * k * .6; }\n#include <project_vertex>`);
    // needles get thinner than a pixel far away: lift alpha with distance so trees stay full
    sh.fragmentShader = sh.fragmentShader.replace("#include <alphatest_fragment>", "{ vec2 px = vMapUv * vec2(1024., 512.); float lod = max(0., .5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px))))); diffuseColor.a *= 1. + lod * (vMapUv.x < .5 ? .5 : .16); }\n#include <alphatest_fragment>"); };
  mat.customProgramCacheKey = () => "tree"; return mat;
}
