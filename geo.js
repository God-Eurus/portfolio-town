// Tiny modelling kit. Everything procedural (buildings, furniture, trees) is a
// pile of coloured primitives merged into two meshes: `lit` (shaded) and `glow`
// (unshaded: screens, bulbs). One pile = at most two draw calls.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const col = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
const P = new THREE.Vector3(), S = new THREE.Vector3();

export function smooth(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Pile {
  constructor() { this.lit = []; this.glow = []; }
  frame(x = 0, y = 0, z = 0, yaw = 0) { return new Frame(this, new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z)); }
  // merge into meshes and add to parent
  finish(parent, { cast = true, receive = true, cell = 0 } = {}) {
    if (cell) { // split a wide pile into square blocks: the camera and the sun skip the ones they can't see
      const blocks = new Map(); for (const k of ["lit", "glow"]) { for (const g of this[k]) { g.computeBoundingBox(); const b = g.boundingBox, id = Math.floor((b.min.x + b.max.x) / 2 / cell) + "," + Math.floor((b.min.z + b.max.z) / 2 / cell); (blocks.get(id) ?? blocks.set(id, new Pile()).get(id))[k].push(g); } this[k].length = 0; }
      return [...blocks.values()].flatMap((p) => p.finish(parent, { cast, receive }));
    }
    const out = [];
    for (const [list, mat, shade] of [[this.lit, LIT, true], [this.glow, GLOW, false]]) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeometries(list, false), mat);
      m.castShadow = shade && cast; m.receiveShadow = shade && receive;
      parent.add(m); out.push(m);
      list.forEach((g) => g.dispose()); list.length = 0;
    }
    return out;
  }
}
// ---------- surfaces: every lit shape samples one of nine materials ----------
export const K = { stone: 0, plaster: 1, wood: 2, slate: 3, cobble: 4, snow: 5, bark: 6, plain: 7, oak: 8 };
const TILE = [3.4, 4, 1.5, 4.4, 3.2, 5, 1.3, 2.5, 2.4]; // units covered by one repeat
const maps = { d: { value: null }, n: { value: null } };
export const snow = { value: 1 }; // 1 outdoors, 0 in rooms
export async function loadSurfaces() {
  const strip = async (url) => {
    const im = new Image(); im.src = url; await im.decode(); const N = im.width, L = im.height / N, c = document.createElement("canvas"); c.width = N; c.height = im.height;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0); const t = new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, N, im.height).data.buffer), N, N, L);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; return t;
  };
  [maps.d.value, maps.n.value] = await Promise.all([strip("./assets/real/surf_d.jpg"), strip("./assets/real/surf_n.jpg")]);
}
const NOISE = `float h21(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;
// flakes settle on anything facing up; swept roads keep patches of bare stone
const SETTLE = `vec2 sq = vSn.xz + vSn.y * vec2(.83, .61); float n1 = vn(sq * .55) * .45 + vn(sq * 2.3) * .3 + vn(sq * 7.) * .25, low = step(vSn.y, .45) * step(-.5, vSn.y);
  float lie = smoothstep(.34, .72, vSn.w + (n1 - .5) * .5) * mix(1., smoothstep(.40, .78, n1) * .8, low) * uSnow;`;
export function snowy(sh) { // the light version, for things that sway or are drawn in bulk
  sh.uniforms.uSnow = snow;
  sh.vertexShader = "varying vec4 vSn;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
    { mat4 im = modelMatrix;
    #ifdef USE_INSTANCING
      im = im * instanceMatrix;
    #endif
      vSn = vec4((im * vec4(position, 1.)).xyz, normalize(mat3(im) * normal).y); }`);
  sh.fragmentShader = "uniform float uSnow; varying vec4 vSn;\n" + NOISE + "\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>\n{ ${SETTLE} diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .65, .76), lie); }`);
}
export function surfaced(mat, { settle = true } = {}) { // needs the uvk attribute: repeats across, repeats up, surface
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSnow = snow; sh.uniforms.sD = maps.d; sh.uniforms.sN = maps.n;
    sh.vertexShader = "attribute vec3 uvk; varying vec3 vK; varying vec4 vSn;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vK = uvk; vSn = vec4((modelMatrix * vec4(position, 1.)).xyz, normalize(mat3(modelMatrix) * normal).y);`);
    sh.fragmentShader = `precision highp sampler2DArray; uniform sampler2DArray sD, sN; uniform float uSnow; varying vec3 vK; varying vec4 vSn; float gLie; vec3 gN;\n${NOISE}\n` + sh.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
      { vec3 q = vec3(vK.xy, floor(vK.z + .01)), t = texture(sD, q).rgb; gN = texture(sN, q).rgb; ${settle ? SETTLE : "float lie = 0.;"} lie *= step(fract(vK.z + .01), .3); gLie = lie;
        float g = dot(diffuseColor.rgb, vec3(.3, .59, .11)); diffuseColor.rgb = mix(vec3(g), diffuseColor.rgb, .82) * t * t * 3.;
        diffuseColor.rgb *= mix(1., mix(.8, 1.1, vn(vSn.xz * .21 + vSn.y * .27)), .35 + .65 * uSnow); // weathering, so repeats never show
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .65, .76), lie); }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(.35, 1., gN.b), .95, gLie);")
      .replace("#include <normal_fragment_maps>", `{ vec3 a = dFdx(-vViewPosition), b = dFdy(-vViewPosition); vec2 u = dFdx(vK.xy), v = dFdy(vK.xy); vec3 p = cross(b, normal), o = cross(normal, a), T = p * u.x + o * v.x, B = p * u.y + o * v.y;
        float m = max(dot(T, T), dot(B, B)); vec2 e = (gN.xy * 2. - 1.) * (1. - gLie * .8) * 1.25; if (m > 0.) normal = normalize(normal + (T * e.x + B * e.y) / sqrt(m) * faceDirection); }`);
  };
  mat.customProgramCacheKey = () => "surf" + settle; return mat;
}
export const LIT = surfaced(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
// Glow: bulbs and screens are flat; windows (uvk.z >= 0) look into a painted room
const panes = { value: null };
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
GLOW.onBeforeCompile = (sh) => {
  panes.value ??= paneTex(); sh.uniforms.pn = panes;
  sh.vertexShader = "attribute vec3 uvk; varying vec3 vK;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvK = uvk;");
  sh.fragmentShader = "uniform sampler2D pn; varying vec3 vK;\n" + sh.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
    if (vK.z > -.5) { vec3 p = texture2D(pn, vec2((clamp(vK.x, .01, .99) + floor(vK.z + .5)) * .125, clamp(vK.y, .005, .995))).rgb; diffuseColor.rgb = p * mix(vec3(1.), diffuseColor.rgb * 1.5, .35) * 1.5; }`);
};
function paneTex() { // four rooms seen through old glass, painted small so they stay soft
  const w = 96, h = 160;
  return canvasTex(w * 8, h, (x) => {
    for (let k = 0; k < 4; k++) {
      x.save(); x.beginPath(); x.rect(k * w, 0, w, h); x.clip(); x.translate(k * w, 0);
      const g = x.createRadialGradient(w * (0.35 + k * 0.1), h * 0.3, 3, w / 2, h * 0.45, h * 0.72); g.addColorStop(0, "#ffe0a0"); g.addColorStop(0.3, "#e29a48"); g.addColorStop(1, "#3c1d0e"); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = "rgba(26,12,7,.72)"; const y = h * (k % 2 ? 0.74 : 0.6); x.fillRect(0, y, w, 4); for (let i = 0; i < 9; i++) { const q = 7 + ((i * 37 + k * 23) % 21); x.fillRect(4 + i * 10, y - q, 5 + ((i * 13) % 5), q); } x.fillRect(0, h * 0.88, w, h);
      if (k !== 2) for (const e of [0, 1]) for (let i = 0; i < 4; i++) { x.fillStyle = `rgba(${70 + i * 16},${30 + i * 8},20,.6)`; x.beginPath(); x.moveTo(e ? w - i * 6 : i * 6, 0); x.lineTo(e ? w - i * 6 - 8 : i * 6 + 8, 0); x.quadraticCurveTo(e ? w - i * 3 : i * 3, h * 0.6, e ? w - i * 2 : i * 2, h); x.lineTo(e ? w : 0, h); x.fill(); }
      x.restore();
    }
    for (let k = 4; k < 8; k++) { // shop windows: furniture, books, jewellery, remedies
      x.save(); x.beginPath(); x.rect(k * w, 0, w, h); x.clip(); x.translate(k * w, 0); const R = (c, ...q) => { x.fillStyle = c; x.fillRect(...q); }, D = "#2a160c";
      const g = x.createRadialGradient(w / 2, 26, 3, w / 2, 40, h * 0.85); g.addColorStop(0, "#ffe8b4"); g.addColorStop(0.25, "#dc9a4e"); g.addColorStop(1, "#4a2612"); x.fillStyle = g; x.fillRect(0, 0, w, h); R(D, w / 2 - 1, 0, 2, 20); x.fillStyle = D; x.beginPath(); x.moveTo(w / 2 - 14, 27); x.lineTo(w / 2 + 14, 27); x.lineTo(w / 2 + 5, 18); x.lineTo(w / 2 - 5, 18); x.fill(); R("#331a0d", 0, h * 0.84, w, h);
      if (k === 4) { R("#4a2015", 28, 62, 40, 48); R("#3a1810", 22, 100, 52, 16); for (const q of [24, 66]) R(D, q, 116, 5, 26); R("#5d3a1c", 6, 118, 14, 24); R("#8d6a3c", 80, 84, 7, 58); R("#b58a50", 72, 66, 22, 20); }
      if (k === 5) for (let r = 0; r < 4; r++) { R(D, 0, 62 + r * 27, w, 3); for (let q = 2, c = 0; q < w - 4; c++) { const z = 4 + ((c * 7 + r * 3) % 4), l = 13 + ((c * 5 + r * 11) % 9); R(["#5e2d1c", "#33413a", "#6d5126", "#2c3140", "#7a4a2b"][(c * 3 + r) % 5], q, 62 + r * 27 - l, z, l); q += z + 1; } }
      if (k === 6) for (const [u, v] of [[24, 0], [70, 8]]) { x.fillStyle = "#2b1a26"; x.beginPath(); x.ellipse(u, 118 - v, 15, 20, 0, Math.PI, 0); x.fill(); R("#2b1a26", u - 5, 82 - v, 10, 22); R("#1f1219", u - 14, 118 - v, 28, 24 + v); x.strokeStyle = "#ffe9c0"; x.lineWidth = 2; x.beginPath(); x.arc(u, 98 - v, 9, 0.3, 2.84); x.stroke(); R("#fff6dc", u - 1.5, 106 - v, 3, 4); }
      if (k === 7) for (let r = 0; r < 3; r++) { R(D, 0, 78 + r * 30, w, 3); for (let q = 0; q < 8; q++) { x.fillStyle = ["#6f8a5e", "#8a5a3a", "#a08a4a", "#4f6a72"][(q + r) % 4]; x.fillRect(5 + q * 11.5, 64 + r * 30, 7, 14); x.fillStyle = "#e9d9b0"; x.fillRect(5 + q * 11.5, 69 + r * 30, 7, 4); } }
      x.restore();
    }
  });
}
// which surface a colour most likely is, when the caller does not say
const kinds = new Map(), hsl = {}, MASONRY = new Set(["#8b8592", "#756f80", "#5f596a", "#8b8782", "#726e6b"]);
export const indoor = { on: false, fine: false }; // while furnishing a room: calmer colours, and grey no longer means masonry
const tones = new Map(); function tone(c) { let t = tones.get(c); if (!t) { new THREE.Color(c).getHSL(hsl, THREE.SRGBColorSpace); t = "#" + new THREE.Color().setHSL(hsl.h, hsl.s * (hsl.s > 0.35 ? 0.62 : 0.85), hsl.l * 0.93, THREE.SRGBColorSpace).getHexString(); tones.set(c, t); } return t; }
function guess(c) {
  const key = indoor.on ? c + "i" : c; let k = kinds.get(key); if (k !== undefined) return k; new THREE.Color(c).getHSL(hsl, THREE.SRGBColorSpace); const { h, s, l } = hsl;
  k = s < 0.2 && l > 0.28 && l < 0.72 ? K.stone : h > 0.01 && h < 0.12 && s < 0.6 && l < 0.45 ? K.wood : h > 0.07 && h < 0.17 && s < 0.6 && l > 0.6 && l < 0.86 ? K.plaster : K.plain;
  if (indoor.on && (k === K.plaster || (k === K.stone && !MASONRY.has(c)))) k = K.plain; kinds.set(key, k); return k;
}
function surfaceUV(g, geo, kind, o) { // unit-true texture coordinates; wood grain follows the long side
  const p = g.attributes.position, n = g.attributes.normal, own = g.attributes.uv, out = new Float32Array(p.count * 3), t = TILE[kind], q = geo.parameters, round = geo.type === "CylinderGeometry" && own;
  const { min, max } = g.boundingBox, sx = max.x - min.x, sy = max.y - min.y, sz = max.z - min.z, long = sx >= sy && sx >= sz ? 0 : sz > sx && sz >= sy ? 2 : 1, jx = (min.x * 7.13 + sy * 3.7 + sz) % 5, jy = (sx * 5.1 + min.y + sz * 2.3) % 5, turns = round && (Math.max(1, Math.round((6.283 * Math.max(q.radiusTop, q.radiusBottom)) / t)));
  for (let i = 0; i < p.count; i++) {
    const X = Math.abs(n.getX(i)), Y = Math.abs(n.getY(i)), Z = Math.abs(n.getZ(i)); let a, b;
    if (round && Y < 0.93) { a = own.getX(i) * turns; b = (own.getY(i) * q.height) / t; }
    else { const f = Y >= X && Y >= Z ? 1 : X > Z ? 0 : 2; a = (f === 0 ? p.getZ(i) : p.getX(i)) / t + jx; b = (f === 1 ? p.getZ(i) : p.getY(i)) / t + jy; if ((kind === K.wood || kind === K.oak) && ((long === 0 && f !== 0) || (long === 2 && f === 0))) [a, b] = [b, a]; }
    out[i * 3] = a; out[i * 3 + 1] = b; out[i * 3 + 2] = kind;
  }
  if (o.uv) for (let i = 0; i < p.count; i++) { out[i * 3] = own.getX(i) * o.uv[0]; out[i * 3 + 1] = own.getY(i) * o.uv[1]; }
  g.setAttribute("uvk", new THREE.BufferAttribute(out, 3));
}

// A local coordinate system. All shapes sit on their base (y = bottom), +z is "front".
class Frame {
  constructor(pile, m) { this.pile = pile; this.m = m; }
  sub(x = 0, y = 0, z = 0, yaw = 0) {
    return new Frame(this.pile, this.m.clone().multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z)));
  }
  // o: {m (surface name in K), dry (snow never settles), pane (window room 0-3, with glow), rx, ry, rz, glow, shade (0..1 darkening toward the base), top (colour at the top)}
  put(geo, color, x, y, z, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (!g.attributes.normal) g.computeVertexNormals(); g.computeBoundingBox();
    if (o.glow) { const N = g.attributes.position.count, a = new Float32Array(N * 3).fill(-1), u = g.attributes.uv; if (o.pane !== undefined) for (let i = 0; i < N; i++) { a[i * 3] = u.getX(i); a[i * 3 + 1] = u.getY(i); a[i * 3 + 2] = o.pane; } g.setAttribute("uvk", new THREE.BufferAttribute(a, 3)); }
    else { let k = o.m ? K[o.m] : guess(color); if (indoor.on && indoor.fine && k === K.wood) k = K.oak; surfaceUV(g, geo, k, o); } // smart rooms get joiner's oak, not barn timber
    if (o.dry) { const a = g.attributes.uvk; for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) + 0.5); }
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && k !== "uvk") g.deleteAttribute(k);
    const { min, max } = g.boundingBox, pos = g.attributes.position, n = pos.count, h = max.y - min.y || 1;
    const c = new Float32Array(n * 3);
    const T = indoor.on && !o.glow ? tone : (c) => c; col.set(T(color)); const r = col.r, gr = col.g, b = col.b;
    col.set(T(o.top ?? color)); const shade = o.glow ? 0 : o.shade ?? 0.14;
    for (let i = 0; i < n; i++) {
      const t = (pos.getY(i) - min.y) / h, k = 1 - shade * (1 - t);
      c[i * 3] = (r + (col.r - r) * t) * k; c[i * 3 + 1] = (gr + (col.g - gr) * t) * k; c[i * 3 + 2] = (b + (col.b - b) * t) * k;
    }
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(1, 1, 1)).premultiply(this.m);
    g.applyMatrix4(M);
    (o.glow ? this.pile.glow : this.pile.lit).push(g);
    return this;
  }
  box(w, h, d, color, x = 0, y = 0, z = 0, o) { return this.put(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), color, x, y, z, o); }
  // rounded box — cushions, mattresses, anything soft
  soft(w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
    const r = Math.min(o.r ?? 0.12, w / 2.01, h / 2.01, d / 2.01), a = w / 2 - r, b = h / 2 - r;
    const s = new THREE.Shape();
    s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelThickness: r, bevelSize: r, bevelSegments: 2, curveSegments: 1 });
    return this.put(g.translate(0, h / 2, -(d / 2 - r)), color, x, y, z, o);
  }
  cyl(r1, r2, h, color, x = 0, y = 0, z = 0, o = {}) { return this.put(new THREE.CylinderGeometry(r1, r2, h, o.seg ?? 14).translate(0, h / 2, 0), color, x, y, z, o); }
  ball(r, color, x = 0, y = 0, z = 0, o = {}) {
    const g = new THREE.SphereGeometry(r, o.seg ?? 12, o.seg ? Math.ceil(o.seg * 0.7) : 8);
    if (o.sq) g.scale(1, o.sq, 1);
    return this.put(g, color, x, y, z, o);
  }
  ring(r, t, color, x = 0, y = 0, z = 0, o) { return this.put(new THREE.TorusGeometry(r, t, 6, 24), color, x, y, z, o); }
  // a soft ridge of settled snow, w by d on a ledge
  drift(w, d, h, x = 0, y = 0, z = 0) {
    const g = new THREE.SphereGeometry(1, 9, 3, 0, 6.2832, 0, 1.5708), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i); p.setXYZ(i, (Math.sign(u) * Math.abs(u) ** 0.6 * w) / 2, p.getY(i) * h * (0.75 + 0.25 * Math.sin(u * 5 + x * 3 + z)), (p.getZ(i) * d) / 2); } g.computeVertexNormals();
    return this.put(g, "#dfe6f4", x, y, z, { m: "snow", shade: 0 });
  }
  // triangular prism (gable infill): w wide, h high, d deep, facing +z
  tri(w, h, d, color, x = 0, y = 0, z = 0, o) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    return this.put(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), color, x, y, z, o);
  }
}

const muted = new THREE.Color(), hs = {}; // bright toy colours down to weathered ones
export function mute(hex, k = 0.45) { muted.set(hex).getHSL(hs, THREE.SRGBColorSpace); return "#" + muted.setHSL(hs.h, hs.s * k, Math.min(0.62, hs.l * 0.95 + 0.03), THREE.SRGBColorSpace).getHexString(); }

// ---------- canvas textures ----------
export function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function fitText(x, text, maxW, size, font) {
  do { x.font = font.replace("$", size); size -= 2; } while (x.measureText(text).width > maxW && size > 10);
}
// flat picture placed in a scene (sign, poster, screen). lit=false glows like a screen
export function picture(parent, tex, w, h, x, y, z, yaw = 0, lit = true) {
  const M_ = lit ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new M_({ map: tex, transparent: tex.userData?.alpha === true }));
  m.position.set(x, y, z); m.rotation.y = yaw; parent.add(m);
  return m;
}
