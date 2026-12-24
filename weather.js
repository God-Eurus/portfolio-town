// Sky and weather: dusk, night, rain, snow. Smoothly lerps sky colours, sun,
// hemisphere, and fog, and drives a falling-rain particle field that follows the
// camera. Changed from the HUD button.
import * as THREE from "three";

const PRESETS = { // env: how much the photographed sky lights the surfaces
  clear: { skyTop: "#33426e", skyBottom: "#d99a7e", fog: "#8a7c92", fogNear: 60, fogFar: 560, sun: 2.6, sunCol: "#ffb98a", hemi: 0.75, env: 0.42, stars: 0.35, rain: 0, icon: "sun" },
  night: { skyTop: "#060a1a", skyBottom: "#1b2646", fog: "#161f3a", fogNear: 40, fogFar: 430, sun: 0.75, sunCol: "#9db4ea", hemi: 0.4, env: 0.12, stars: 1, rain: 0, icon: "moon" },
  rain: { skyTop: "#343b4e", skyBottom: "#6d7386", fog: "#5b6172", fogNear: 20, fogFar: 270, sun: 0.5, sunCol: "#c9d0e6", hemi: 0.8, env: 0.34, stars: 0, rain: 1, icon: "rain" },
  snow: { skyTop: "#434d70", skyBottom: "#978fa6", fog: "#807f98", fogNear: 34, fogFar: 430, sun: 1.7, sunCol: "#ffd0b0", hemi: 0.7, env: 0.36, stars: 0.12, rain: 0, snow: true, icon: "snow" },
};
const ORDER = ["snow", "clear", "night", "rain"];

export function createWeather(scene, refs, audio) {
  const { sky, sun, hemi } = refs;
  const cur = { ...PRESETS.snow };
  let target = PRESETS.snow;
  let name = "snow";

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

  // flakes: soft dots that wrap round the camera, moved on the GPU
  const FN = 1400, fp = new Float32Array(FN * 3).map(() => Math.random()), fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.BufferAttribute(fp, 3));
  const flakes = new THREE.Points(fg, new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, eye: { value: new THREE.Vector3() }, o: { value: 0 }, px: { value: 800 } }, transparent: true, depthWrite: false,
    vertexShader: `uniform float t, px; uniform vec3 eye; varying float f; void main(){ vec3 B = vec3(70., 44., 70.), p = position * B; p.y -= t * (2.2 + position.x * 1.6); p.x += t * .8 + sin(t * .8 + position.z * 40.) * .8;
      p = mod(p - eye, B) - B * .5; vec4 mv = viewMatrix * vec4(p + eye, 1.); f = smoothstep(35., 22., length(p)) * smoothstep(1., 4., -mv.z); gl_PointSize = clamp(.17 * px / -mv.z, 1.5, 9.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: "uniform float o; varying float f; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., 1., 1., smoothstep(.5, .15, d) * f * o); }",
  })); flakes.frustumCulled = false; flakes.renderOrder = 3; scene.add(flakes);

  const c1 = new THREE.Color(), c2 = new THREE.Color();

  function update(dt, camPos, active = true) {
    // ease animated values toward the target preset
    const k = Math.min(1, dt * 0.9);
    cur.sun += (target.sun - cur.sun) * k;
    cur.hemi += (target.hemi - cur.hemi) * k;
    sky.material.uniforms.stars.value = cur.stars += (target.stars - cur.stars) * k;
    cur.rain += (target.rain - cur.rain) * k;
    cur.fogNear += (target.fogNear - cur.fogNear) * k;
    cur.fogFar += (target.fogFar - cur.fogFar) * k;

    sun.intensity = cur.sun;
    sun.color.lerp(c1.set(target.sunCol), k);
    hemi.intensity = cur.hemi; cur.env += (target.env - cur.env) * k; for (const m of refs.lit) m.envMapIntensity = cur.env;
    sky.material.uniforms.top.value.lerp(c1.set(target.skyTop), k);
    sky.material.uniforms.bottom.value.lerp(c2.set(target.skyBottom), k);
    if (scene.fog) {
      scene.fog.color.lerp(c1.set(target.fog), k);
      scene.fog.near = cur.fogNear;
      scene.fog.far = cur.fogFar;
    }

    const u = flakes.material.uniforms; u.o.value += ((target.snow ? 0.9 : 0) - u.o.value) * k; flakes.visible = u.o.value > 0.02;
    if (camPos) { u.t.value += dt; u.eye.value.copy(camPos); u.px.value = innerHeight * Math.min(2, devicePixelRatio || 1); }

    rainMat.opacity = cur.rain * 0.5; rain.visible = active && cur.rain > 0.02;
    if (rain.visible && camPos) {
      for (let i = 0; i < N; i++) {
        const d = drops[i]; d.y -= d.vy * dt;
        if (d.y < camPos.y - 16 || d.y > camPos.y + 30) { d.y = camPos.y + 20 + Math.random() * 8; d.ox = (Math.random() * 2 - 1) * 34; d.oz = (Math.random() * 2 - 1) * 34; }
        const x = camPos.x + d.ox, z = camPos.z + d.oz, o = i * 6;
        pos[o] = x; pos[o + 1] = d.y; pos[o + 2] = z; pos[o + 3] = x + 0.4; pos[o + 4] = d.y - d.len; pos[o + 5] = z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
  }

  function setWeather(n) {
    if (!PRESETS[n]) return;
    name = n; target = PRESETS[n];
    if (n === "rain" && audio) audio.startRain?.();
    else if (audio) audio.stopRain?.();
  }
  function cycle() { setWeather(ORDER[(ORDER.indexOf(name) + 1) % ORDER.length]); return PRESETS[name]; }

  update(9); // start in the snow, no fade
  return { update, setWeather, cycle, get name() { return name; }, get preset() { return PRESETS[name]; }, PRESETS };
}
