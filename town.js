// Builds the world on the map in land.js: ground, water, streets, houses, woods,
// lamps and glow. Big set pieces come from landmarks.js.
import * as THREE from "three";
import { WORLD, PALETTE, BUSINESSES } from "./config.js";
import { STR } from "./strings.js";
import { Pile, mute, smooth, canvasTex, fitText, picture, snowy, surfaced, K } from "./geo.js";
import { firTree, bareTree, treeMaterial } from "./trees.js";
import { SHOPS, cottage, shadeHex, STONE, STONE2, TIMBER, GOLD, CANDLE2 } from "./buildings.js";
import { LX, LZ, ARC, LOOP, PLOTS, sd, loopAt, LAKE, lakeQ, TARN, tarnQ, SIGHTS, AREAS, GATES, gateS, LANE, LANES, laneD, edge, PLAZA, onPath, noise, groundY, surfaceAt } from "./land.js";
import { castle, viaduct, station, glade, pitch, lampTop, gloamhold, grumbleroot, upturnedBoat, wandShop, moonGates } from "./landmarks.js";
export { loopAt, LOOP };

const r = WORLD.loop.r, { hx, hz } = WORLD.loop;
const FONT = "600 $px 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif";

function strip(pairs, y, color) { // flat ribbon through [left, right] point pairs
  const pos = [];
  for (let i = 0; i < pairs.length - 1; i++) {
    const [p, q] = pairs[i], [u, v] = pairs[i + 1], tri = (a, b, c) => { const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; for (const k of up ? [a, b, c] : [a, c, b]) pos.push(k[0], y, k[1]); };
    tri(p, q, u); tri(q, v, u);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return [g, color];
}
const ribbon = (o1, o2, y, color, s0 = 0, s1 = LOOP) => { const n = Math.max(1, Math.ceil((s1 - s0) / 2.2)), P = []; for (let i = 0; i <= n; i++) { const s = s0 + ((s1 - s0) * i) / n, a = loopAt(s, o1), b = loopAt(s, o2); P.push([[a.x, a.z], [b.x, b.z]]); } return strip(P, y, color); };
const inArc = (s) => { let t = ((s % LOOP) + LOOP) % LOOP; for (const L of [LX, LZ, LX, LZ]) { if (t < L) return false; t -= L; if (t < ARC) return true; t -= ARC; } return false; };

// ---------- things that sway or glow, instanced per map tile so off-screen ones are skipped ----------
export const wind = { value: 0 }, glowScale = { value: 800 };
function swaying(mat, amt) {
  mat.onBeforeCompile = (sh) => {
    snowy(sh); sh.uniforms.uWind = wind;
    sh.vertexShader = "uniform float uWind;\n" + sh.vertexShader.replace("#include <project_vertex>", `
      { vec4 wp = instanceMatrix * vec4(0.,0.,0.,1.); float k = max(position.y, 0.) * ${amt.toFixed(3)};
        transformed.x += sin(uWind * 1.6 + wp.x * .35 + wp.z * .2) * k; transformed.z += cos(uWind * 1.3 + wp.z * .3) * k * .6; }
      #include <project_vertex>`);
  };
  mat.customProgramCacheKey = () => "sway" + amt;
  return mat;
}
function scatter(scene, build, list, amt, cast, glow = false, own = null) {
  const pile = new Pile(); if (!own) build(pile.frame()); const [src] = own ? [{ geometry: build }] : pile.finish(new THREE.Group()), mat = own ?? (glow ? new THREE.MeshBasicMaterial({ vertexColors: true }) : swaying(new THREE.MeshLambertMaterial({ vertexColors: true }), amt));
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), tiles = new Map();
  for (const t of list) { const k = Math.floor(t.x / 80) + "," + Math.floor(t.z / 80); (tiles.get(k) ?? tiles.set(k, []).get(k)).push(t); }
  for (const L of tiles.values()) {
    const m = new THREE.InstancedMesh(src.geometry, mat, L.length);
    L.forEach((t, i) => { m.setMatrixAt(i, M.compose(new THREE.Vector3(t.x, t.y ?? 0, t.z), q.setFromAxisAngle(up, t.rot), new THREE.Vector3(t.s, t.s * (t.sy ?? 1), t.s))); m.setColorAt(i, c.set(t.c ?? "#ffffff")); });
    m.castShadow = cast; m.receiveShadow = cast; m.computeBoundingSphere(); m.matrixAutoUpdate = false; scene.add(m);
  }
}
let rad; const radial = () => rad ??= canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.2, "rgba(255,255,255,.45)"); g.addColorStop(0.5, "rgba(255,255,255,.12)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
function glows(scene, halos, flies) { // one draw call for every halo and firefly
  const n = halos.length + flies.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), fly = new Float32Array(n), c = new THREE.Color();
  [...halos, ...flies].forEach((h, i) => { pos.set([h.x, h.y, h.z], i * 3); c.set(h.c); col.set([c.r, c.g, c.b], i * 3); size[i] = h.s; fly[i] = i >= halos.length ? 1 : 0; });
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [["position", pos, 3], ["tint", col, 3], ["size", size, 1], ["fly", fly, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, s));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { t: wind, scale: glowScale, map: { value: radial() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float t, scale; attribute vec3 tint; attribute float size, fly; varying vec3 vC;
      void main(){ vec3 p = position; float k = position.x * 3.1 + position.z * 1.7; p += fly * vec3(sin(t * .6 + k) * 1.6, sin(t * .9 + k * 2.) * .8, cos(t * .5 + k) * 1.6);
        vec4 mv = modelViewMatrix * vec4(p, 1.); float far = smoothstep(330., 90., -mv.z); vC = tint * mix(.62 + .06 * sin(t * 5. + k), .5 + .5 * sin(t * 2. + k * 5.), fly) * mix(.45, 1., far) * smoothstep(1.5, 7., -mv.z);
        gl_PointSize = min(size * scale * projectionMatrix[1][1] * .5 / max(-mv.z, 1.), 420.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vC; void main(){ float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(sqrt(vC) * a * a * 1.15, 1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 2; scene.add(m);
  // warm pools of light on the ground under lamps
  const pools = halos.filter((h) => h.pool), pm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: radial(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), pools.length), M = new THREE.Matrix4();
  pools.forEach((h, i) => { pm.setMatrixAt(i, M.makeScale(h.s * 2, 1, h.s * 2).setPosition(h.x, 0.26, h.z)); pm.setColorAt(i, c.set(h.c)); }); pm.frustumCulled = false; pm.renderOrder = 1; scene.add(pm);
}

// ---------- signs ----------
function signTex(biz, w, h) {
  const W = 1024, H = Math.round((W * h) / w), [bg, fg] = biz.sign;
  return canvasTex(W, H, (x) => {
    x.fillStyle = mute(bg, 0.7); x.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) { x.fillStyle = i % 2 ? "rgba(255,240,210,.05)" : "rgba(0,0,0,.09)"; x.fillRect((i * 197) % W, (i * 71) % H, 60 + ((i * 37) % 260), 1.5); } x.strokeStyle = mute(fg, 0.7); x.lineWidth = 3; x.strokeRect(16, 16, W - 32, H - 32); // painted board, grain showing
    x.fillStyle = fg; x.textAlign = "center"; x.textBaseline = "middle"; fitText(x, biz.name, W - 110, Math.round(H * 0.66), FONT); x.fillText(biz.name, W / 2, H / 2 + H * 0.03);
  });
}
function plate(biz) { // quiet name tag over each project
  const t = canvasTex(512, 160, (x) => {
    fitText(x, biz.name, 400, 46, FONT); const w = x.measureText(biz.name).width + 84, l = 256 - w / 2; x.fillStyle = "rgba(24,25,31,.82)"; x.beginPath(); x.roundRect(l, 22, w, 76, 12); x.fill();
    x.fillStyle = biz.accent; x.beginPath(); x.arc(l + 27, 60, 8, 0, 7); x.fill(); x.fillStyle = "#f1ece2"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(biz.name, 268, 62);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); s.scale.set(7, 2.2, 1); s.renderOrder = 4;
  return s;
}

function buildGround(scene) {
  const axis = (a, b, lo, hi) => { const v = []; for (let q = lo; q <= hi; q += 2.15) v.push(q); for (let q = hi, s = 2.4; q < b; s *= 1.09) v.push((q = Math.min(b, q + Math.min(s, 13)))); const w = []; for (let q = lo, s = 2.4; q > a; s *= 1.09) w.unshift((q = Math.max(a, q - Math.min(s, 13)))); return [...w, ...v]; };
  const X = axis(-600, 620, -128, 128), Z = axis(-700, 460, -146, 154), nx = X.length, n = nx * Z.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx = [], a = new THREE.Color(), b = new THREE.Color();
  Z.forEach((z, j) => X.forEach((x, i) => {
    const k = j * nx + i, y = groundY(x, z), q = lakeQ(x, z), far = smooth(120, 330, Math.hypot(x, z + 80)); pos.set([x, y, z], k * 3);
    a.set(PALETTE.grass).lerp(b.set(PALETTE.grassDark), noise(x * 0.09, z * 0.09) * 0.8).lerp(b.set(PALETTE.hill), smooth(3, 22, y)).lerp(b.set(PALETTE.hillFar), far * 0.7);
    a.lerp(b.set(PALETTE.rock), smooth(26, 58, y + noise(x * 0.06, z * 0.06) * 14)).lerp(b.set(PALETTE.snow), smooth(66, 84, y + noise(x * 0.07 + 9, z * 0.07) * 18)).lerp(b.set("#5a5a62"), smooth(1.16, 1.04, Math.min(q, tarnQ(x, z))));
    a.lerp(b.set("#7f91b8"), smooth(70, 20, Math.hypot(x + 196, z + 78)) * 0.6); col.set([a.r, a.g, a.b], k * 3); // the forest floor is darker
    if (i && j) idx.push(k - nx - 1, k - 1, k - nx, k - nx, k - 1, k);
  }));
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const uv = new Float32Array(n * 3); for (let i = 0; i < n; i++) { uv[i * 3] = pos[i * 3] / 5; uv[i * 3 + 1] = pos[i * 3 + 2] / 5; uv[i * 3 + 2] = K.snow; } g.setAttribute("uvk", new THREE.BufferAttribute(uv, 3));
  const m = new THREE.Mesh(g, surfaced(new THREE.MeshStandardMaterial({ vertexColors: true }), { settle: false })); m.receiveShadow = true; scene.add(m); return m;
}
function buildLake(scene, L) { // dark water: ripples, a path of moonlight, castle-window glints
  const m = new THREE.Mesh(new THREE.CircleGeometry(1.12, 72).rotateX(-Math.PI / 2).scale(L.rx, 1, L.rz), new THREE.ShaderMaterial({
    uniforms: { t: wind, deep: { value: new THREE.Color(PALETTE.water) }, sky: { value: new THREE.Color("#6f7389") } },
    vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
    fragmentShader: `uniform float t; uniform vec3 deep, sky; varying vec3 w;
      void main(){ vec3 v = normalize(cameraPosition - w); vec2 p = w.xz;
        float near = smoothstep(170., 15., length(cameraPosition - w)); vec2 q = p + 3. * vec2(sin(p.y*.11+t*.2), sin(p.x*.09-t*.17));
        vec3 n = normalize(vec3(near*(sin(q.x*.5+q.y*.31+t*.8)*.05+sin(q.x*1.3-q.y*.9+t*1.3)*.03), 1., near*(cos(q.y*.43-q.x*.2+t*.7)*.05+sin(q.y*1.1+q.x*.7-t)*.03)));
        float f = pow(1. - max(dot(n, v), 0.), 3.); vec3 c = mix(deep, sky, .12 + f * .75); vec3 r = reflect(-v, n);
        c += vec3(1.,.93,.78) * pow(max(dot(r, normalize(vec3(.34,.3,-.89))), 0.), 420.) * .7; c += vec3(1.,.62,.26) * smoothstep(-168.,-222.,p.y) * smoothstep(70.,10.,abs(p.x)) * (.10 + .10 * sin(q.x*.8+sin(q.y*.5+t)));
        gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}`,
  }));
  m.position.set(L.x, L.y, L.z); scene.add(m); return m;
}

export function buildTown(scene, rng) {
  const colliders = [], shops = [], halos = [], pile = new Pile(), W = pile.frame(), flat = new Pile(), F = flat.frame(), signs = new THREE.Group(); scene.add(signs);
  const block = (x, z, hw, hd, yaw, h) => colliders.push({ x, z, hw, hd, c: Math.cos(yaw), s: Math.sin(yaw), h });
  const post = (x, z, rad, h, cam) => colliders.push({ x, z, r: rad, ...(h && { h }), ...(cam && { cam }) }); // cam: how wide the leaves are to the camera
  const halo = (x, y, z, s, c, pool) => halos.push({ x, y, z, s, c, pool });
  const c = { scene, rng, block, post, halo, pile: () => new Pile(), soft: radial, boughs: [], swap: {} };
  const ground = buildGround(scene); buildLake(scene, LAKE); buildLake(scene, TARN);

  // ---------- village street: cobbles, kerbs, pavement with a gap at each lane ----------
  const lay = ([geo, color]) => F.put(geo, color, 0, 0, 0, { shade: 0, m: "cobble" }), RH = WORLD.roadHalf, PW = WORLD.walk, gaps = Object.keys(GATES).map(gateS), G = LANE + 0.9;
  lay(ribbon(-RH - 0.3, RH + 0.3, 0, PALETTE.road));
  for (const [i, o, y, col] of [[-PW, -RH, 0.16, PALETTE.walk], [-RH - 0.32, -RH, 0.2, PALETTE.kerb]]) lay(ribbon(i, o, y, col));
  gaps.forEach((g, i) => { const to = i < gaps.length - 1 ? gaps[i + 1] : gaps[0] + LOOP; lay(ribbon(RH, PW, 0.16, PALETTE.walk, g + G, to - G)); lay(ribbon(RH, RH + 0.32, 0.2, PALETTE.kerb, g + G, to - G)); lay(ribbon(RH, PW + 0.6, 0, PALETTE.lane, g - G, g + G)); });
  for (let s = 0; s < LOOP; s += 2.2) for (const k of [-1, 1]) {
    if (k > 0 && gaps.some((g) => Math.abs(g - s - 1.1) < G)) continue;
    const p = loopAt(s + 1.1, k * (RH + 0.04)); F.sub(p.x, 0, p.z, p.phi).box(2.2 * (1 + (k * RH) / r * (inArc(s) ? 1 : 0)) + 0.06, 0.2, 0.08, "#766e7e", 0, 0, 0, { shade: 0 });
  }
  // green: plaza and paths
  F.cyl(PLAZA, PLAZA, 0.35, PALETTE.path, 0, -0.25, 0, { seg: 56, shade: 0, m: "cobble" });
  for (const q of [0, 1, 2, 3]) {
    const yaw = (q * Math.PI) / 2, reach = (q % 2 ? hx : hz) - PW + 0.4, f = F.sub(0, 0, 0, yaw); f.box(4.6, 0.3, reach - PLAZA + 0.8, PALETTE.path, 0, -0.24, (reach + PLAZA - 0.4) / 2, { shade: 0, m: "cobble" });
  }

  // ---------- lanes out of the village ----------
  for (const k in LANES) {
    const L = LANES[k], P = [], at = (i, o) => { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [L[i][0] - ((b[1] - a[1]) / l) * o, L[i][1] + ((b[0] - a[0]) / l) * o]; };
    L.forEach((p, i) => { if (sd(...p) > RH + 0.6 || k === "south") P.push([at(i, LANE), at(i, -LANE)]); }); lay(strip(P.filter(([a]) => sd(...a) > RH + 0.4), 0.02, PALETTE.lane));
    for (let i = 10, e = 1; i < L.length - 6; i += 8, e = -e) { const [x, z] = at(i, e * (LANE + 1.4)); if (lakeQ(x, z) < 1.25 || Math.hypot(x - AREAS.court.x, z - AREAS.court.z) < 29 || laneD(x, z) < LANE + 0.8) continue; lampTop(W.sub(x, -0.1, z), c, x, z, 3.4); post(x, z, 0.3); } // lamps
  }

  // ---------- fountain ----------
  W.cyl(4, 4.3, 0.95, STONE, 0, 0.1, 0, { seg: 8 }); W.cyl(3.5, 3.5, 0.06, "#7fd8ff", 0, 0.93, 0, { seg: 8, glow: true }); W.cyl(0.42, 0.9, 2.4, STONE, 0, 0.6, 0, { seg: 8 }); W.cyl(1.9, 0.5, 0.6, STONE, 0, 2.8, 0, { seg: 8 }); W.cyl(1.6, 1.6, 0.05, "#a8e6ff", 0, 3.38, 0, { seg: 8, glow: true });
  W.cyl(0.3, 0.6, 1.4, STONE, 0, 3.2, 0, { seg: 8 }); W.cyl(0.8, 0.8, 0.08, GOLD, 0, 4.6, 0, { seg: 12 }); W.cyl(0.05, 0.5, 1.7, GOLD, 0, 4.65, 0, { seg: 8, rz: -0.12 }); post(0, 0, 4.4); halo(0, 2, 0, 14, "#5fc4ff", true);

  // ---------- houses on the loop ----------
  const addShop = (biz, x, z, yaw, fp, doorAt, arrive) => {
    const hold = new THREE.Group(), sg = fp.sign; hold.position.set(x, 0, z); hold.rotation.y = yaw; signs.add(hold);
    W.sub(x, 0, z, yaw).box(sg.w + 0.24, sg.h + 0.2, 0.12, TIMBER, sg.x, sg.y - sg.h / 2 - 0.1, sg.z - 0.09);
    picture(hold, signTex(biz, sg.w, sg.h), sg.w, sg.h, sg.x, sg.y, sg.z + 0.01, 0, false);
    const tag = plate(biz); tag.position.set(x, fp.tag ?? fp.h + 3, z); signs.add(tag);
    const bay = new THREE.Mesh(new THREE.RingGeometry(2.62, 2.76, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: biz.accent, transparent: true, opacity: 0.95 })); bay.position.set(doorAt.x, 0.1, doorAt.z); scene.add(bay);
    shops.push({ biz, doorX: doorAt.x, doorZ: doorAt.z, arrive, marker: bay, tag, tagY: tag.position.y, visited: false });
  };
  const shopPlots = [2, 4, 6, 8, 11, 7, 14, 3], lanePlots = Object.values(GATES), VIEW = 9; // plot 9 stays open: the view to the castle
  for (let i = 0; i < PLOTS; i++) {
    if (lanePlots.includes(i) || i === VIEW) continue;
    const s = (i + 0.5) * (LOOP / PLOTS), biz = BUSINESSES[shopPlots.indexOf(i)], depth = biz ? 9 : 8, front = WORLD.front + (biz ? 1 : 0), p = loopAt(s, front + depth / 2), yaw = p.phi + Math.PI, f = W.sub(p.x, 0, p.z, yaw);
    const fp = biz ? SHOPS[biz.id](f) : cottage(f, rng, i), step = fp.extra ?? 1.5, fw = Math.sin(yaw), fz = Math.cos(yaw), dx = fp.door ?? 0;
    block(p.x + (fw * step) / 2, p.z + (fz * step) / 2, fp.w / 2, (fp.d + step) / 2, yaw, fp.h); // steps count as part of the house
    f.box(biz ? 4 : 2.4, 0.3, front - PW + 1.2, PALETTE.path, dx, -0.13, depth / 2 + 2.2, { shade: 0, m: "cobble" });
    const g = f.sub(dx, 0, depth / 2 + 1).m.elements; halo(g[12], 2.9, g[14], 6, "#ffb95e", true);
    if (biz) { const a = loopAt(s - 13, 1.6); addShop(biz, p.x, p.z, yaw, fp, loopAt(s, 1.6), { x: a.x, z: a.z, h: Math.PI / 2 - a.phi }); }
  }
  // farmsteads in the fields behind the street
  for (let i = 0; i < PLOTS; i++) {
    const p = loopAt(i * (LOOP / PLOTS), 40 + (i % 3) * 7), y = groundY(p.x, p.z); if (i % 3 === 1 || laneD(p.x, p.z) < 15 || lakeQ(p.x, p.z) < 1.35 || Math.abs(p.x) < 26 || Object.values(SIGHTS).some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 26)) continue;
    const yaw = p.phi + Math.PI + (rng() - 0.5) * 0.6, f = W.sub(p.x, y - 0.35, p.z, yaw), fp = cottage(f, rng, i + 3); block(p.x, p.z, fp.w / 2, fp.d / 2 + 0.6, yaw, y + fp.h); const g = f.sub(0, 0, fp.d / 2 + 0.6).m.elements; halo(g[12], y + 2.8, g[14], 6, "#ffb95e");
  }
  // name plates over the two shops people come looking for
  for (const [k, name] of [["boat", "Hagrids Hut"], ["wands", "Olliwanders"]]) { const t = plate({ name, accent: "#ffc65c" }), q = SIGHTS[k]; t.position.set(q.x, groundY(q.x, q.z) + (k === "boat" ? 12 : 16.5), q.z); signs.add(t); }
  // doors you can use that are not projects
  const extras = [["wands", Math.PI / 2, 8], ["boat", 2.5, 7]].map(([id, yaw, far]) => {
    const q = SIGHTS[id], x = q.x + Math.sin(yaw) * far, z = q.z + Math.cos(yaw) * far, y = Math.max(0, groundY(x, z)), m = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.12, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffc65c", transparent: true, opacity: 0.8 })); m.position.set(x, y + 0.3, z); scene.add(m);
    return { biz: { id, accent: "#ffc65c", sign: ["#2a221c", "#ead9b4"], tech: [], url: "", ...STR.indoors[id] }, doorX: x, doorZ: z, extra: true, visited: true };
  });
  // lookout over the lake
  { const p = loopAt((VIEW + 0.5) * (LOOP / PLOTS), 20), f = W.sub(p.x, 0, p.z, p.phi + Math.PI); f.box(13, 0.9, 0.7, STONE2, 0, 0, -2); for (const e of [-6.5, 0, 6.5]) f.box(1, 1.5, 1, STONE, e, 0, -2); block(p.x, p.z - 2, 6.6, 0.5, 0); for (const e of [-3.4, 3.4]) f.box(3, 0.5, 0.8, TIMBER, e, 0, 0); block(p.x, p.z, 5, 0.6, 0); }
  // crooked iron lamps
  for (let i = 0; i < 34; i++) {
    const s = (i + 0.02) * (LOOP / 34), k = i % 2 ? 1 : -1; if (k > 0 && gaps.some((g) => Math.abs(g - s) < G + 1)) continue;
    const p = loopAt(s, k * (PW - 0.8)); lampTop(W.sub(p.x, 0.16, p.z), c, p.x, p.z, 3.5); post(p.x, p.z, 0.25);
  }
  for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + (i * Math.PI) / 2, x = Math.sin(t) * 8.3, z = Math.cos(t) * 8.3, f = W.sub(x, 0.08, z, t + Math.PI); for (const e of [-0.9, 0.9]) f.box(0.16, 0.5, 0.6, "#2a2530", e, 0, 0); f.box(2.3, 0.1, 0.7, TIMBER, 0, 0.5, 0); f.box(2.3, 0.6, 0.08, TIMBER, 0, 0.75, -0.34); post(x, z, 1); }
  // welcome arch on the station road
  {
    const f = W.sub(0, 0, 101), t = canvasTex(1024, 170, (x) => { x.fillStyle = "#241a30"; x.fillRect(0, 0, 1024, 170); x.strokeStyle = GOLD; x.lineWidth = 6; x.strokeRect(12, 12, 1000, 146); x.fillStyle = "#f0cf8b"; x.textAlign = "center"; x.textBaseline = "middle"; fitText(x, "Gaurang’s Town", 880, 120, FONT); x.fillText("Gaurang’s Town", 512, 92); });
    for (const e of [-1, 1]) { f.box(1.6, 6.6, 1.6, STONE, e * 6.4, 0, 0, { shade: 0.3 }); f.box(2, 0.4, 2, STONE2, e * 6.4, 6.6, 0); f.cyl(0.05, 1.3, 3, "#4d5272", e * 6.4, 7, 0, { seg: 4, ry: Math.PI / 4 }); post(e * 6.4, 101, 1.1); halo(e * 5.2, 4.4, 102, 5, "#ffb95e", true); f.cyl(0.18, 0.13, 0.5, "#ffa84e", e * 5.3, 4.2, 0.9, { seg: 6, glow: true }); }
    f.box(11.2, 2.1, 0.4, TIMBER, 0, 5.2, 0); f.box(11.2, 0.3, 0.9, "#4d5272", 0, 7.3, 0); picture(signs, t, 10.6, 1.76, 0, 6.25, 101.22, 0, false); picture(signs, t, 10.6, 1.76, 0, 6.25, 100.78, Math.PI, false);
  }
  const board = (text, w, h, x, y, z, yaw) => picture(signs, canvasTex(1024, Math.round((1024 * h) / w), (q, W_, H_) => { q.fillStyle = "#241a30"; q.fillRect(0, 0, W_, H_); q.strokeStyle = q.fillStyle = GOLD; q.lineWidth = 8; q.strokeRect(12, 12, W_ - 24, H_ - 24); q.textAlign = "center"; q.textBaseline = "middle"; fitText(q, text, W_ - 90, Math.round(H_ * 0.6), FONT); q.fillText(text, W_ / 2, H_ * 0.53); }), w, h, x, y, z, yaw, false);

  { // fingerpost at the crossroads
    const x = 9.2, z = 107, f = W.sub(x, 0, z); f.cyl(0.13, 0.17, 5, TIMBER, 0, 0, 0, { seg: 8 }); f.drift(0.5, 0.5, 0.2, 0, 5, 0); post(x, z, 0.3, 5);
    for (const [i, [name, to]] of [["Olliwanders", SIGHTS.wands], ["Hagrid’s Hut", SIGHTS.boat], ["Ring Course", AREAS.pitch], ["Castle", AREAS.court]].entries()) {
      const ahead = Math.abs(to.x) < 12, left = to.x < x - 5, y = 4.55 - i * 0.62, yaw = left ? 0.18 : -0.18; f.sub(0, 0, 0, yaw).box(3, 0.5, 0.1, "#4a382c", left ? -1.35 : 1.35, y - 0.25, 0.16, { m: "wood" });
      const o = (left ? -1.35 : 1.35), t = canvasTex(512, 84, (q) => { q.fillStyle = "#3a2c22"; q.fillRect(0, 0, 512, 84); q.fillStyle = "#e6dcc4"; q.textAlign = "center"; q.textBaseline = "middle"; const words = ahead ? "↑  " + name : left ? "‹  " + name : name + "  ›"; fitText(q, words, 480, 52, FONT); q.fillText(words, 256, 45); });
      picture(signs, t, 2.85, 0.46, x + Math.cos(yaw) * o + Math.sin(yaw) * 0.23, y, z - Math.sin(yaw) * o + Math.cos(yaw) * 0.23, yaw, false);
    }
  }

  // ---------- the wider world ----------
  const sg = castle(c), hq = BUSINESSES.find((b) => b.id === "hq"); viaduct(c); const smoke = station(c); glade(c); const rings = pitch(c), prison = gloamhold(c), oak = grumbleroot(c); upturnedBoat(c); wandShop(c, board); const gates = moonGates(c, board);
  addShop(hq, 0, 0, 0, { sign: sg, tag: 27, h: 24 }, { x: 0, z: -283 }, { x: 0, z: -252, h: 0 }); shops.at(-1).tag.position.z = -290; shops.at(-1).tag.scale.multiplyScalar(1.4);
  pile.finish(scene, { cell: 70 }); flat.finish(scene, { cast: false });

  // ---------- woods, grass, mushrooms ----------
  const free = (x, z, m) => !colliders.some((k) => Math.abs(x - k.x) < 24 && Math.hypot(x - k.x, z - k.z) < (k.r ?? Math.hypot(k.hw, k.hd)) + m);
  const kinds = { round: [], pine: [], bare: [] }, tuft = [], bloom = [], shroom = [], flies = [], far = [], LV = PALETTE.leaf, taken = new Map();
  const tree = (kind, x, z, s, col) => { const k = Math.floor(x / 5) + "," + Math.floor(z / 5); if (taken.has(k)) return; taken.set(k, 1); kinds[kind].push({ x, z, y: groundY(x, z) - 0.15, s, rot: rng() * 6.3, c: col }); const k2 = { x, z, r: 0.5 * s, h: Math.max(0, groundY(x, z)) + 6 * s, cam: kind === "bare" ? 0.9 : 1.9 * s }; (edge(x, z) < 12 ? colliders : far).push(k2); };
  const leaf = () => (rng() < 0.16 ? PALETTE.autumn[(rng() * 2) | 0] : LV[(rng() * 4) | 0]);
  for (let i = 0, n = 0; i < 1600 && n < 30; i++) { const x = (rng() * 2 - 1) * hx, z = (rng() * 2 - 1) * hz; if (sd(x, z) > -PW - 2.2 || Math.hypot(x, z) < PLAZA + 3 || Math.abs(x) < 9 || Math.abs(z) < 4.6 || !free(x, z, 4.4)) continue; tree("round", x, z, 0.8 + rng() * 0.45, leaf()); n++; }
  for (let i = 0; i < 8600; i++) {
    const x = -370 + rng() * 740, z = -400 + rng() * 610, wood = Math.hypot((x + 198) / 1, (z + 86) / 1.35), deep = wood < 76, y = groundY(x, z);
    if (rng() > (deep ? 1 : 0.13) || sd(x, z) < 25 || laneD(x, z) < LANE + 3 + rng() * 2 || lakeQ(x, z) < 1.2 || tarnQ(x, z) < 1.2 || y > 52 || !free(x, z, 3) || Math.abs(z - 152) < 7 || Math.hypot(x - SIGHTS.root.x, z - SIGHTS.root.z) < 21) continue;
    if (Object.entries(AREAS).some(([k, a]) => Math.hypot(x - a.x, z - a.z) < a.r + (k === "pitch" ? 13 : k === "court" ? 42 : 3)) || (z < -240 && Math.abs(x) < 78) || (Math.abs(x) < 22 && z < 0 && z > -140)) continue; // keep the view to the castle clear
    const t = rng(); tree(deep && t < 0.16 ? "bare" : t < (deep ? 0.92 : 0.7) ? "pine" : t < (deep ? 0.96 : 0.82) ? "pine" : "round", x, z, (deep ? 1.35 : 1) + rng() * 0.9, deep ? ["#2f5546", "#35604f", "#3a5a4a"][(t * 30 | 0) % 3] : leaf());
  }
  const bark = treeMaterial(wind), fir = firTree(), bare = bareTree(), T1 = ["#ffffff", "#e8efe6", "#dfe6ee"], paint = (L) => L.map((t, i) => ({ ...t, c: T1[i % 3] }));
  scatter(scene, fir, paint(kinds.pine), 0, true, false, bark); scatter(scene, bare, [...paint([...kinds.round, ...kinds.bare]), ...c.boughs], 0, true, false, bark);
  for (let i = 0; i < 9000 && tuft.length < 1; i++) {
    const lane = rng() < 0.45, L = lane && LANES[["south", "east", "west", "north"][(rng() * 4) | 0]], q = lane && L[(rng() * L.length) | 0], p = lane ? { x: q[0] + (rng() * 2 - 1) * 16, z: q[1] + (rng() * 2 - 1) * 16 } : loopAt(rng() * LOOP, rng() < 0.6 ? -PW - 0.6 - rng() * 30 : PW + 0.6 + rng() * 18);
    if (surfaceAt(p.x * (lane ? 1 : 0.98), p.z) !== "grass" || lakeQ(p.x, p.z) < 1.16 || Math.abs(sd(p.x, p.z)) < PW + 0.4 || !free(p.x, p.z, 0.2)) continue;
    const t = { x: p.x, z: p.z, y: groundY(p.x, p.z), rot: rng() * 6.3, s: 0.7 + rng() * 0.9 }; if (t.y > 9) continue;
    if (p.x < -142) { if (rng() < 0.45) { shroom.push({ ...t, s: t.s * 1.2, c: rng() < 0.6 ? "#6fe0ff" : "#c79bff" }); if (rng() < 0.4) halos.push({ x: t.x, y: t.y + 0.6, z: t.z, s: 4, c: "#4fb8ff" }); } else tuft.push({ ...t, c: "#8fa39a" }); }
    else if (!lane && noise(p.x * 0.2 + 40, p.z * 0.2) > 0.62 && bloom.length < 1) bloom.push({ ...t, c: ["#d9d3ee", "#e0b45e", "#b85a74", "#8f7fd0"][(noise(p.x * 0.11, p.z * 0.11 + 70) * 4) | 0] }); else tuft.push({ ...t, c: rng() < 0.5 ? "#8f8468" : "#7d765f" });
  }
  scatter(scene, (T) => { for (let i = 0; i < 4; i++) T.put(new THREE.ConeGeometry(0.07, 0.6, 3).translate(0, 0.3, 0), "#a3ae9c", Math.sin(i * 1.7) * 0.13, 0, Math.cos(i * 1.7) * 0.13, { rx: Math.cos(i * 1.7) * 0.35, rz: -Math.sin(i * 1.7) * 0.35, top: "#ffffff", shade: 0 }); }, tuft, 0.14, false);
  scatter(scene, (B) => { for (const [x, z, h] of [[0, 0, 0.55], [0.26, 0.12, 0.42], [-0.18, 0.22, 0.46]]) { B.cyl(0.025, 0.03, h, "#6f9a5e", x, 0, z, { seg: 3 }); B.ball(0.15, "#ffffff", x, h, z, { seg: 5, sq: 0.6, shade: 0 }); } }, bloom, 0.1, false);
  scatter(scene, (B) => { for (const [x, z, h, k] of [[0, 0, 0.5, 1], [0.35, 0.1, 0.3, 0.7], [-0.2, 0.3, 0.36, 0.6]]) { B.cyl(0.05 * k, 0.08 * k, h, "#8f8fa8", x, 0, z, { seg: 5, glow: true }); B.cyl(0.05, 0.3 * k, 0.26 * k, "#ffffff", x, h, z, { seg: 7, glow: true }); } }, shroom, 0, false, true);
  for (let i = 0; i < 260; i++) { const w = i < 190, x = w ? -202 + (rng() * 2 - 1) * 62 : (rng() * 2 - 1) * 60, z = w ? -80 + (rng() * 2 - 1) * 80 : (rng() * 2 - 1) * 28; flies.push({ x, y: Math.max(0, groundY(x, z)) + 1 + rng() * 3.4, z, s: 0.75, c: w ? "#a8ffb0" : "#ffe08a" }); }
  colliders.push(...far); glows(scene, halos, flies);

  // ---------- who walks where ----------
  const lane = (off) => { const out = []; for (let s = 0; s < LOOP; s += 4) { const p = loopAt(s, off); out.push([p.x, p.z]); } return out; }, ring = (x, z, q) => Array.from({ length: 20 }, (_, i) => [x + Math.sin(i * 0.314) * q, z + Math.cos(i * 0.314) * q]);
  const S = AREAS.station, C = AREAS.court; post(6.5, 121, 0.8);
  return {
    extras, ground, swap: c.swap, glowTex: radial(), shops, colliders, rings, npcPaths: [lane(-6.1), ring(0, 0, 6.4), ring(S.x, S.z + 1, 11.5), ring(C.x, C.z, 17), lane(-6.1)],
    start: { x: -1.6, z: 136, heading: 0 }, greeterSpot: { x: 6.5, z: 121, rotY: -0.45 }, surfaceAt,
    gates, scatter: prison.scatter,
    animate(t, dt, me) { if (!me || me.z > 20) smoke(t); const ev = prison.update(t, dt, me) || oak(t, dt, me); for (const g of rings) if (!g.lit) g.m.material.color.setHSL(0.11, 0.7, 0.5 + Math.sin(t * 3 + g.x) * 0.08); return ev; },
  };
}
