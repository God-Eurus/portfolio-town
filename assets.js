// Loads the KayKit City Builder Bits (CC0) glTF kit and serves normalized,
// ready-to-place models. Every model is normalized so its base-center sits at
// the origin (x=0, z=0, feet at y=0) — callers just set scale + world position.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const DIR = "./assets/kaykit/";

export const MODELS = [
  "building_A", "building_B", "building_C", "building_D",
  "building_E", "building_F", "building_G", "building_H",
  "car_hatchback", "car_sedan", "car_taxi",
  "bench", "bush", "firehydrant", "streetlight", "trash_A", "dumpster", "watertower",
];

function firstMesh(obj) {
  let m = null;
  obj.traverse((o) => { if (o.isMesh && !m) m = o; });
  return m;
}

export async function loadAssets(onProgress) {
  const loader = new GLTFLoader();
  const info = {};
  let done = 0;

  await Promise.all(
    MODELS.map(
      (name) =>
        new Promise((resolve) => {
          loader.load(
            DIR + name + ".gltf",
            (gltf) => {
              const scene = gltf.scene;
              scene.updateMatrixWorld(true);
              const box = new THREE.Box3().setFromObject(scene);
              const size = new THREE.Vector3();
              const center = new THREE.Vector3();
              box.getSize(size);
              box.getCenter(center);
              const rec = {
                scene,
                size: { x: size.x, y: size.y, z: size.z },
                base: { cx: center.x, cz: center.z, minY: box.min.y },
              };
              // pre-bake a normalized geometry for instancing (single-mesh props)
              const mesh = firstMesh(scene);
              const meshCount = (() => { let n = 0; scene.traverse((o) => o.isMesh && n++); return n; })();
              if (mesh && meshCount === 1) {
                const geo = mesh.geometry.clone();
                geo.applyMatrix4(mesh.matrixWorld);
                geo.translate(-center.x, -box.min.y, -center.z);
                rec.instGeo = geo;
                rec.instMat = mesh.material;
              }
              info[name] = rec;
              onProgress?.(++done, MODELS.length);
              resolve();
            },
            undefined,
            () => { info[name] = null; onProgress?.(++done, MODELS.length); resolve(); }
          );
        })
    )
  );

  return new AssetLib(info);
}

class AssetLib {
  constructor(info) { this.info = info; }
  has(name) { return !!this.info[name]; }
  size(name) { return this.info[name]?.size; }

  // A normalized, scaled clone (base-center at origin). Shadows enabled.
  clone(name, scale = 1) {
    const rec = this.info[name];
    if (!rec) return null;
    const inner = rec.scene.clone(true);
    const offset = new THREE.Group();
    offset.add(inner);
    offset.position.set(-rec.base.cx, -rec.base.minY, -rec.base.cz);
    const g = new THREE.Group();
    g.add(offset);
    g.scale.setScalar(scale);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.userData.modelSize = { x: rec.size.x * scale, y: rec.size.y * scale, z: rec.size.z * scale };
    return g;
  }

  // InstancedMesh for repeated single-mesh props. Returns { mesh, setAt }.
  instanced(name, count, scale = 1) {
    const rec = this.info[name];
    if (!rec || !rec.instGeo) return null;
    const mesh = new THREE.InstancedMesh(rec.instGeo, rec.instMat, count);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    let i = 0;
    return {
      mesh,
      size: rec.size,
      setAt(x, z, rotY = 0, extra = 1) {
        q.setFromAxisAngle(up, rotY);
        m.compose(v.set(x, 0, z), q, s.setScalar(scale * extra));
        mesh.setMatrixAt(i++, m);
      },
      finish() { mesh.count = i; mesh.instanceMatrix.needsUpdate = true; },
    };
  }
}
