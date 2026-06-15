// Dynamic weather: clear ↔ cloudy ↔ rain. Smoothly lerps sky colours, sun,
// hemisphere, and fog, and drives a falling-rain particle field that follows the
// camera. Auto-cycles, and can be cycled manually from the HUD button.
import * as THREE from "three";

const PRESETS = {
  clear:  { skyTop: "#a6c9e0", skyBottom: "#e9f0ee", fog: "#dde6e4", fogNear: 150, fogFar: 470, sun: 2.45, sunCol: "#fff2d6", hemi: 0.30, rain: 0.0, exposure: 0.82, label: "Clear", icon: "☀️" },
  cloudy: { skyTop: "#9aa7b3", skyBottom: "#ccd3d5", fog: "#c2cacc", fogNear: 110, fogFar: 380, sun: 1.20, sunCol: "#ece9e2", hemi: 0.50, rain: 0.0, exposure: 0.78, label: "Cloudy", icon: "⛅" },
  rain:   { skyTop: "#717a84", skyBottom: "#9aa2a6", fog: "#969ea2", fogNear: 80,  fogFar: 300, sun: 0.70, sunCol: "#cfd2d6", hemi: 0.55, rain: 1.0, exposure: 0.74, label: "Rain", icon: "🌧️" },
};
const ORDER = ["clear", "cloudy", "rain"];

export function createWeather(scene, refs, audio) {
  const { sky, sun, hemi, renderer } = refs;
  const cur = { ...PRESETS.clear };
  let target = PRESETS.clear;
  let name = "clear";
  let autoTimer = 38 + Math.random() * 14;

  // ---- rain field (one LineSegments draw call, follows the camera) ----
  const N = 1500;
  const pos = new Float32Array(N * 6);
  const drops = [];
  for (let i = 0; i < N; i++) {
    drops.push({ ox: (Math.random() * 2 - 1) * 34, oz: (Math.random() * 2 - 1) * 34, y: Math.random() * 50, vy: 42 + Math.random() * 22, len: 0.9 + Math.random() * 0.8 });
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: "#d4dce4", transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  rain.renderOrder = 3;
  scene.add(rain);

  const c1 = new THREE.Color(), c2 = new THREE.Color();
  function applyColor(uniform, hex) { uniform.value.set(hex); }

  function update(dt, camPos, active = true) {
    // ease animated values toward the target preset
    const k = Math.min(1, dt * 0.9);
    cur.sun += (target.sun - cur.sun) * k;
    cur.hemi += (target.hemi - cur.hemi) * k;
    cur.rain += (target.rain - cur.rain) * k;
    cur.fogNear += (target.fogNear - cur.fogNear) * k;
    cur.fogFar += (target.fogFar - cur.fogFar) * k;
    cur.exposure += (target.exposure - cur.exposure) * k;

    sun.intensity = cur.sun;
    sun.color.lerp(c1.set(target.sunCol), k);
    hemi.intensity = cur.hemi;
    renderer.toneMappingExposure = cur.exposure;
    sky.material.uniforms.top.value.lerp(c1.set(target.skyTop), k);
    sky.material.uniforms.bottom.value.lerp(c2.set(target.skyBottom), k);
    if (scene.fog) {
      scene.fog.color.lerp(c1.set(target.fog), k);
      scene.fog.near = cur.fogNear;
      scene.fog.far = cur.fogFar;
    }

    // rain (only while driving — never inside the showroom)
    rainMat.opacity = cur.rain * 0.5;
    rain.visible = active && cur.rain > 0.02;
    if (rain.visible && camPos) {
      const wind = 2.2;
      for (let i = 0; i < N; i++) {
        const d = drops[i];
        d.y -= d.vy * dt;
        if (d.y < camPos.y - 16) { d.y = camPos.y + 20 + Math.random() * 8; d.ox = (Math.random() * 2 - 1) * 34; d.oz = (Math.random() * 2 - 1) * 34; }
        const x = camPos.x + d.ox, z = camPos.z + d.oz, o = i * 6;
        pos[o] = x; pos[o + 1] = d.y; pos[o + 2] = z;
        pos[o + 3] = x + wind * 0.18; pos[o + 4] = d.y - d.len; pos[o + 5] = z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    // auto-cycle
    autoTimer -= dt;
    if (autoTimer <= 0) { autoTimer = 40 + Math.random() * 16; cycle(); }
  }

  function setWeather(n) {
    if (!PRESETS[n]) return;
    name = n; target = PRESETS[n];
    if (n === "rain" && audio) audio.startRain?.();
    else if (audio) audio.stopRain?.();
  }
  function cycle() { setWeather(ORDER[(ORDER.indexOf(name) + 1) % ORDER.length]); autoTimer = 40 + Math.random() * 16; return PRESETS[name]; }

  return { update, setWeather, cycle, get name() { return name; }, get preset() { return PRESETS[name]; }, PRESETS };
}
