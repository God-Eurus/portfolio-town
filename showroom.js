// The "enter the building" experience. Two kinds of stage:
//   • default LOUNGE — a dark reveal room with a glowing screen + furniture
//     (used by shops that only have an image).
//   • custom 3D INTERIOR — a real modelled room (biz.interior GLB) you stand in.
// One greeter character moves between whichever stage is active.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { BUSINESSES } from "./config.js";

const FAR = 400; // lounge hidden above the world

export function buildShowroom(scene, assets) {
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, ...o });

  // ============================== LOUNGE ==============================
  const loungeGroup = new THREE.Group();
  loungeGroup.position.set(0, FAR, 0);
  scene.add(loungeGroup);
  const group = loungeGroup; // (lounge build below uses `group`)
  const W = 32, D = 28, H = 16;

  const wallMat = std("#22252e", { roughness: 0.95, metalness: 0.05 });
  const ceilMat = std("#171a21", { roughness: 1 });
  const addPlane = (w, h, x, y, z, rx, ry, mat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); m.receiveShadow = true;
    group.add(m); return m;
  };
  addPlane(W, H, 0, H / 2, -D / 2, 0, 0, wallMat);
  addPlane(W, H, 0, H / 2, D / 2, 0, Math.PI, wallMat);
  addPlane(D, H, -W / 2, H / 2, 0, 0, Math.PI / 2, wallMat);
  addPlane(D, H, W / 2, H / 2, 0, 0, -Math.PI / 2, wallMat);
  addPlane(W, D, 0, H, 0, Math.PI / 2, 0, ceilMat);

  const mirror = new Reflector(new THREE.PlaneGeometry(W, D), { textureWidth: 512, textureHeight: 512, color: 0x141821 });
  mirror.rotation.x = -Math.PI / 2;
  group.add(mirror);
  const gloss = new THREE.Mesh(new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({ color: "#0e1016", roughness: 0.5, metalness: 0.6, transparent: true, opacity: 0.55 }));
  gloss.rotation.x = -Math.PI / 2; gloss.position.y = 0.02; group.add(gloss);

  const featureMat = std("#3a3d46", { roughness: 0.7, metalness: 0.1 });
  const feature = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 0.5), featureMat);
  feature.position.set(-2, 7.2, -D / 2 + 0.3); feature.receiveShadow = true; group.add(feature);
  const stripMat = new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#ffffff", emissiveIntensity: 2 });
  const stripT = new THREE.Mesh(new THREE.BoxGeometry(20, 0.18, 0.2), stripMat.clone());
  stripT.position.set(-2, 13.3, -D / 2 + 0.62); group.add(stripT);
  const stripB = new THREE.Mesh(new THREE.BoxGeometry(20, 0.18, 0.2), stripMat.clone());
  stripB.position.set(-2, 1.1, -D / 2 + 0.62); group.add(stripB);

  const bezel = new THREE.Mesh(new THREE.BoxGeometry(15.2, 8.8, 0.6),
    new THREE.MeshStandardMaterial({ color: "#0a0c10", roughness: 0.3, metalness: 0.6 }));
  bezel.position.set(-2, 7.4, -D / 2 + 0.78); bezel.castShadow = true; group.add(bezel);
  const screenMat = new THREE.MeshStandardMaterial({ color: "#11141a", emissive: "#11141a", emissiveIntensity: 1.0, roughness: 0.25, metalness: 0 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 7.9), screenMat);
  screen.position.set(-2, 7.4, -D / 2 + 1.09); group.add(screen);
  const console_ = new THREE.Mesh(new THREE.BoxGeometry(17, 1.1, 2),
    new THREE.MeshStandardMaterial({ color: "#15181f", roughness: 0.35, metalness: 0.5 }));
  console_.position.set(-2, 1.5, -D / 2 + 2.2); console_.castShadow = true; group.add(console_);

  const panelMat = new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#fff", emissiveIntensity: 1.6 });
  for (const px of [-7, 2, 9]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.15, 12), panelMat.clone());
    p.position.set(px, H - 0.12, 0); group.add(p);
  }

  const platform = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.3, 40), std("#2a2e38", { roughness: 0.5, metalness: 0.3 }));
  platform.position.set(5.0, 0.15, -7.0); platform.receiveShadow = true; group.add(platform);
  const platGlow = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.07, 8, 48),
    new THREE.MeshStandardMaterial({ color: "#fff", emissive: "#fff", emissiveIntensity: 2 }));
  platGlow.rotation.x = Math.PI / 2; platGlow.position.set(5.0, 0.32, -7.0); group.add(platGlow);

  if (assets && assets.has("bush")) {
    for (const [x, z, s] of [[13.5, -11, 8], [-13.5, -10, 7]]) {
      const b = assets.clone("bush", s);
      if (b) { b.position.set(x, 0, z); group.add(b); }
    }
  }

  group.add(new THREE.HemisphereLight(0x9fb0d0, 0x141016, 0.32));
  const key = new THREE.SpotLight(0xfff4e2, 120, 52, 0.7, 0.6, 1.3);
  key.position.set(1, H - 1, 9); key.target.position.set(-2, 6, -D / 2);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006;
  group.add(key, key.target);
  const charLight = new THREE.SpotLight(0xffffff, 60, 30, 0.6, 0.7, 1.4);
  charLight.position.set(7, 13, 1); charLight.target.position.set(5.0, 2, -7.0);
  group.add(charLight, charLight.target);
  const accentL = new THREE.PointLight("#ffffff", 40, 40, 1.5); accentL.position.set(12, 8, -3); group.add(accentL);
  const accentL2 = new THREE.PointLight("#ffffff", 20, 36, 1.6); accentL2.position.set(-13, 6, 2); group.add(accentL2);
  const screenGlow = new THREE.PointLight("#bcd6ff", 16, 26, 2); screenGlow.position.set(-2, 7, -8); group.add(screenGlow);
  const loungeFill = new THREE.PointLight(0xffe4c2, 26, 34, 1.7); loungeFill.position.set(-4, 8, 5); group.add(loungeFill);

  const furnLoader = new GLTFLoader();
  function addFurniture(file, x, z, rot, scale, y = 0) {
    furnLoader.load(`./assets/kaykit_furniture/${file}.gltf`, (gltf) => {
      const o = gltf.scene;
      o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      o.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(o);
      o.scale.setScalar(scale); o.position.y = -box.min.y * scale;
      const wrap = new THREE.Group(); wrap.add(o); wrap.position.set(x, y, z); wrap.rotation.y = rot;
      group.add(wrap);
    });
  }
  addFurniture("rug_oval_A", -3.5, 3.0, 0, 5.6);
  addFurniture("couch_pillows", -3.5, 6.6, Math.PI, 3.0);
  addFurniture("table_low", -3.5, 2.4, 0, 3.0);
  addFurniture("armchair", -11, 3.4, Math.PI * 0.72, 3.0);
  addFurniture("lamp_standing", -14, 8, 0, 3.2);
  addFurniture("cactus_medium_A", 12.5, 6.5, 0, 3.4);
  addFurniture("cactus_medium_A", -14.5, -8.5, 1.2, 3.0);
  addFurniture("shelf_B_large_decorated", 14.6, -8, -Math.PI / 2, 3.0);
  addFurniture("pictureframe_large_A", -15.7, 6.5, Math.PI / 2, 3.4, 0);

  const loungePose = {
    camPos: new THREE.Vector3(2.6, FAR + 6.0, 11.2),
    camLook: new THREE.Vector3(-0.6, FAR + 5.0, -12),
    greeter: new THREE.Vector3(5.0, FAR + 0.3, -7.0),
  };

  // ============================== GREETER (world, movable) ==============================
  const greeterHolder = new THREE.Group();
  scene.add(greeterHolder);

  const api = {
    screen, screenMat,
    mixer: null, actions: {}, current: null,
    camPos: loungePose.camPos.clone(),
    camLook: loungePose.camLook.clone(),
    _texCache: new Map(),
    biz: null,
  };

  new GLTFLoader().load("./assets/greeter.glb", (gltf) => {
    const obj = gltf.scene;
    obj.scale.setScalar(0.62);
    obj.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    greeterHolder.add(obj);
    api.mixer = new THREE.AnimationMixer(obj);
    for (const c of gltf.animations) api.actions[c.name] = api.mixer.clipAction(c);
    api.mixer.addEventListener("finished", () => api.play("Idle"));
  });

  function placeGreeter(pos, faceAt) {
    greeterHolder.position.copy(pos);
    greeterHolder.rotation.y = Math.atan2(faceAt.x - pos.x, faceAt.z - pos.z);
  }

  // ============================== CUSTOM 3D INTERIORS ==============================
  const customStages = {};
  // per-room camera tuning (fractions of the room half-extents); tuned by test
  // absolute pose per custom room: cam/look/gr = [x, yAboveFloor, z]
  const TUNE = {
    thecraftings: {
      target: 22, noFloor: true,
      cam: [0, 2.4, 2.6], look: [0, 2.0, -9], gr: [5.2, 0, -2],
      light: { hemi: 1.5, sunPos: [2, 5, -20], sunInt: 2.4, winZ: -9.4, winP: [0, 4, -7], warm: [-5, 3, 1] },
    },
  };
  let yOff = 660;
  for (const biz of BUSINESSES) if (biz.interior) loadInterior(biz, (yOff += 240));

  function loadInterior(biz, yBase) {
    new GLTFLoader().load(biz.interior, (gltf) => {
      const root = gltf.scene;
      root.traverse((m) => {
        if (m.isMesh) {
          m.castShadow = true; m.receiveShadow = true;
          if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); // compression strips normals
          const mm = Array.isArray(m.material) ? m.material : [m.material];
          mm.forEach((x) => { if (x) { x.envMapIntensity = 0.7; x.flatShading = false; x.needsUpdate = true; } });
        }
      });
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3(); box.getSize(size);
      const ctr = new THREE.Vector3(); box.getCenter(ctr);
      const t = TUNE[biz.id] || {};
      const target = t.target || 22;
      const scale = target / (Math.max(size.x, size.z) || 1);
      const g = new THREE.Group(); g.position.set(0, yBase, 0); g.visible = false; scene.add(g);
      root.position.set(-ctr.x * scale, -box.min.y * scale, -ctr.z * scale);
      root.scale.setScalar(scale);
      g.add(root);

      const sx = size.x * scale, sy = size.y * scale, sz = size.z * scale;
      g.updateMatrixWorld(true);
      // lighting (the model carries none) — bright, with daylight from the windows
      const L = t.light || {};
      g.add(new THREE.HemisphereLight(0xeef3ff, 0x5a5e66, L.hemi ?? 1.0));
      const sun = new THREE.DirectionalLight(0xeef4ff, L.sunInt ?? 2.0);
      sun.position.set(...(L.sunPos || [sx * 0.4, sy * 1.2, -sz * 0.5]));
      sun.target.position.set(0, 2, 0); g.add(sun, sun.target);
      if (L.winP) { const wp = new THREE.PointLight(0xe9f1ff, 70, 42, 1.3); wp.position.set(...L.winP); g.add(wp); }
      if (L.warm) { const wm = new THREE.PointLight(0xffdfb0, 26, 30, 1.6); wm.position.set(...L.warm); g.add(wm); }
      else { const k = new THREE.PointLight(0xfff3e2, 50, sy * 3 + 30, 1.5); k.position.set(0, sy * 0.78, 0); g.add(k); }
      // make the window wall glow like daylight
      if (L.winZ != null) {
        root.traverse((o) => {
          if (o.isMesh && o.material && "emissive" in o.material) {
            const bb = new THREE.Box3().setFromObject(o); const cc = new THREE.Vector3(); bb.getCenter(cc);
            const ss = new THREE.Vector3(); bb.getSize(ss);
            if (Math.abs(cc.z - L.winZ) < 1.8 && ss.x > 3 && ss.y > 3) {
              o.material = o.material.clone();
              o.material.emissive = new THREE.Color(0xeaf1fb);
              o.material.emissiveIntensity = 1.6;
              o.material.color.set(0xdde6f2);
              o.material.needsUpdate = true;
            }
          }
        });
      }
      // dark backdrop so any window/gap shows neutral, not sky/void
      const back = new THREE.Mesh(new THREE.SphereGeometry(Math.max(sx, sy, sz) * 1.6, 18, 12),
        new THREE.MeshBasicMaterial({ color: 0x14161c, side: THREE.BackSide }));
      g.add(back);
      // optional fallback floor (skip when the model has its own)
      if (!t.noFloor) {
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80),
          new THREE.MeshStandardMaterial({ color: 0x26262b, roughness: 0.42, metalness: 0.35 }));
        floor.rotation.x = -Math.PI / 2; floor.position.y = 0.02; floor.receiveShadow = true; g.add(floor);
      }

      const halfD = sz / 2, halfW = sx / 2, eyeY = t.eyeY ?? 3.2;
      const abs = (v, base) => new THREE.Vector3(v[0], base + v[1], v[2]);
      customStages[biz.id] = t.cam ? {
        group: g, size: { x: sx, y: sy, z: sz }, yBase,
        camPos: abs(t.cam, yBase), camLook: abs(t.look, yBase), greeter: abs(t.gr, yBase),
      } : {
        group: g, size: { x: sx, y: sy, z: sz }, yBase,
        camPos: new THREE.Vector3((t.camSide ?? 0) * halfW, yBase + eyeY, (t.camBack ?? 0.82) * halfD),
        camLook: new THREE.Vector3(0, yBase + eyeY * (t.lookY ?? 0.78), (t.lookZ ?? -0.45) * halfD),
        greeter: new THREE.Vector3((t.grX ?? 0.5) * halfW, yBase, (t.grZ ?? 0) * halfD),
      };
      if (api.biz && api.biz.id === biz.id) api.setProject(biz); // refresh if entered while loading
    });
  }

  // ============================== STAGE SWITCH / API ==============================
  function applyScreen(tex) {
    screenMat.map = tex; screenMat.emissiveMap = tex;
    screenMat.color.set("#ffffff"); screenMat.emissive.set("#ffffff");
    screenMat.emissiveIntensity = 0.95; screenMat.needsUpdate = true;
  }
  function setScreenForBiz(biz) {
    const accent = new THREE.Color(biz.accent);
    featureMat.color.copy(accent).multiplyScalar(0.42);
    for (const s of [stripT, stripB, platGlow]) s.material.emissive.copy(accent);
    accentL.color.copy(accent);
    accentL2.color.copy(accent).lerp(new THREE.Color("#ffffff"), 0.3);
    screenMat.map = null; screenMat.emissiveMap = null;
    screenMat.color.set("#0d1017"); screenMat.emissive.copy(accent).multiplyScalar(0.3); screenMat.needsUpdate = true;
    if (!biz.image) return;
    if (api._texCache.has(biz.image)) { applyScreen(api._texCache.get(biz.image)); return; }
    new THREE.TextureLoader().setCrossOrigin("anonymous").load(
      biz.image,
      (tex) => { tex.colorSpace = THREE.SRGBColorSpace; api._texCache.set(biz.image, tex); if (api.biz === biz) applyScreen(tex); },
      undefined, () => {}
    );
  }

  api.setProject = function (biz) {
    api.biz = biz;
    const cust = customStages[biz.id]; // only ready once the GLB has loaded
    for (const id in customStages) customStages[id].group.visible = !!cust && id === biz.id;
    if (cust) {
      loungeGroup.visible = false;
      api.camPos.copy(cust.camPos); api.camLook.copy(cust.camLook);
      placeGreeter(cust.greeter, cust.camPos);
    } else {
      loungeGroup.visible = true;
      api.camPos.copy(loungePose.camPos); api.camLook.copy(loungePose.camLook);
      placeGreeter(loungePose.greeter, loungePose.camPos);
      setScreenForBiz(biz);
    }
  };

  api.play = function (name, { once = false } = {}) {
    const a = api.actions[name];
    if (!a) return;
    if (api.current === a && !once) return;
    a.reset();
    if (once) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    else a.setLoop(THREE.LoopRepeat, Infinity);
    if (api.current && api.current !== a) a.crossFadeFrom(api.current, 0.3, false);
    a.play(); api.current = a;
  };
  api.greet = function () { api.play("Wave", { once: true }); };
  api.update = function (dt) { api.mixer && api.mixer.update(dt); };
  api.customStages = customStages; // for tuning

  return api;
}
