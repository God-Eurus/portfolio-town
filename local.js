// Models that belong to you alone: private/models/ is ignored by git and only looked for on
// this computer. Each one stands in for the town's own version; visitors keep the originals.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { snowy } from "./geo.js";
import { AREAS, SIGHTS, groundY } from "./land.js";

export async function loadLocal(scene, town) {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
  const L = new GLTFLoader(), S = AREAS.station, B = SIGHTS.boat, K = AREAS.court;
  const put = async (name, size, axis, { x, y, z, yaw, frost = false, hide, solid, tweak }) => {
    let g; try { g = (await L.loadAsync(`./private/models/${name}.glb`)).scene; } catch { return; } // not there: keep the original
    const b = new THREE.Box3().setFromObject(g), d = b.getSize(new THREE.Vector3()); g.scale.setScalar(size / d[axis]);
    g.traverse((o) => { if (!o.isMesh) return; const m = o.material; o.castShadow = o.receiveShadow = true; m.envMapIntensity = 0.4; tweak?.(m, o); if (frost) { m.onBeforeCompile = snowy; m.customProgramCacheKey = () => "local"; } });
    const at = new THREE.Group(); at.add(g); at.position.set(x, y, z); at.rotation.y = yaw; scene.add(at); if (hide && town.swap[hide]) town.swap[hide].visible = false; if (solid) town.colliders.push({ x, z, ...solid }); return at;
  };
  const by = Math.max(0, groundY(B.x, B.z)) - 0.15;
  await Promise.all([
    put("hut", 11.5, "x", { x: B.x, y: by, z: B.z, yaw: 2.5, frost: true, hide: "boat", tweak: (m, o) => { // its outer faces come black: give them stone and thatch
      m.side = THREE.DoubleSide; if (m.transparent && m.opacity < 0.06) { o.visible = m.name.startsWith("Translucent"); m.color.set("#ffb45e"); m.emissive.set("#ff9a3c"); m.emissiveIntensity = 0.9; m.opacity = 0.75; return; }
      if (dark(m.map)) { m.map = null; m.color.set("#544c45"); m.roughness = 1; } } }),
    put("engine", 21, "z", { x: S.x - 28.8, y: 0.3, z: S.z + 21, yaw: -Math.PI / 2, hide: "engine", frost: true }),
    put("wizard", 2.55, "y", { x: K.x - 5.2, y: 0.03, z: K.z - 12, yaw: Math.PI + 0.35, solid: { r: 0.8, h: 3 } }),
    put("boy", 2.1, "y", { x: S.x - 5.4, y: 0.03, z: S.z - 9, yaw: Math.PI - 0.45, solid: { r: 0.7, h: 2.6 } }),
  ]);
}
function dark(map) { // is this picture essentially black?
  if (!map?.image) return false; const c = document.createElement("canvas"); c.width = c.height = 8; const x = c.getContext("2d"); x.drawImage(map.image, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; let s = 0; for (let i = 0; i < 256; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / 192 < 34;
}
