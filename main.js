// Boot, simulation loop, camera, input merging, interactions.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { SEED, WORLD, CAR, ABOUT, PALETTE } from "./config.js";
import { STR } from "./strings.js";
import { makeTextures } from "./textures.js";
import { loadAssets } from "./assets.js";
import { buildTown } from "./world.js";
import { buildCar, stepCar, syncCarVisual, loadCarModel } from "./car.js";
import { buildNPCs } from "./npcs.js";
import { buildShowroom } from "./showroom.js";
import { createWeather } from "./weather.js";
import { GameAudio } from "./audio.js";
import { UI } from "./ui.js";

// ---------- seeded rng (determinism: same town every load) ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(SEED);

const loadingEl = document.getElementById("loading");
loadingEl.querySelector("p").textContent = STR.loading;

// ---------- renderer / scene ----------
const canvas = document.getElementById("c");
canvas.setAttribute("aria-label", STR.a11y.canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.82;

// mobile / touch = lite chain; desktop gets MSAA + AO + bloom
const lowEnd = matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("touch");
let composer = null, bloomPass = null;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(PALETTE.fog, 150, 470);

// soft studio environment — gentle, realistic shading on matte surfaces + car gloss
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
const BASE_FOV = 62;

function dprCap() {
  return Math.min(devicePixelRatio || 1, Math.min(innerWidth, innerHeight) < 700 ? 1.5 : 2);
}
function resize() {
  renderer.setPixelRatio(dprCap());
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(dprCap()); composer.setSize(innerWidth, innerHeight); }
}
addEventListener("resize", resize);
addEventListener("orientationchange", resize);
resize();

// gradient sky dome
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(700, 20, 12),
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(PALETTE.skyTop) },
      bottom: { value: new THREE.Color(PALETTE.skyBottom) },
    },
    vertexShader: `varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying float vY;
      void main(){ float k = smoothstep(-0.08, 0.5, vY); gl_FragColor = vec4(mix(bottom, top, k), 1.0); }`,
  })
);
scene.add(sky);

const hemi = new THREE.HemisphereLight(0xdcefff, 0xeadfc8, 0.3);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.45);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -60;
sun.shadow.camera.right = sun.shadow.camera.top = 60;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 240;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 4;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight(0xbcd6ff, 0.22);
fill.position.set(-50, 34, -30);
scene.add(fill);

// ---------- post-processing ----------
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.08 }, uContrast: { value: 1.1 }, uWarm: { value: 0.012 }, uVig: { value: 0.4 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uSat, uContrast, uWarm, uVig; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);                       // saturation boost (objects pop)
      c = (c - 0.5) * uContrast + 0.5;                 // contrast (de-wash)
      c += vec3(uWarm, uWarm * 0.35, -uWarm * 0.55);   // subtle warm grade
      float r = length(vUv - 0.5);
      c *= 1.0 - smoothstep(0.52, 0.95, r) * uVig;     // vignette
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};
// HDR + MSAA render target so post-processing keeps crisp, anti-aliased edges
const composerRT = new THREE.WebGLRenderTarget(1, 1, {
  type: THREE.HalfFloatType,
  samples: lowEnd ? 2 : 4, // anti-aliasing on every device; GTAO/bloom are desktop-only
});
composer = new EffectComposer(renderer, composerRT);
composer.addPass(new RenderPass(scene, camera));
if (!lowEnd) {
  // ground-truth ambient occlusion — soft contact shadows for depth (no haloing)
  const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.updateGtaoMaterial({
    radius: 2.6, distanceExponent: 1.0, thickness: 1.6, scale: 1.05,
    samples: 8, distanceFallOff: 1.0, screenSpaceRadius: false,
  });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 8 });
  composer.addPass(gtao);
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.26, 0.7, 0.86);
  composer.addPass(bloomPass);
}
composer.addPass(new OutputPass());
composer.addPass(new ShaderPass(GradeShader));
composer.setPixelRatio(dprCap());
composer.setSize(innerWidth, innerHeight);

// ---------- world / car / npcs ----------
const textures = makeTextures(rng);
// Load the KayKit kit before building the town (top-level await — the loading
// screen stays up until models are ready).
const [assets, carModel] = await Promise.all([
  loadAssets((d, t) => {
    const p = loadingEl.querySelector("p");
    if (p) p.textContent = `${STR.loading} (${d}/${t})`;
  }),
  loadCarModel(),
]);
const town = buildTown(scene, rng, textures, assets);
const car = buildCar(carModel);
scene.add(car.group);
const npcs = buildNPCs(scene, rng, town.npcPaths, WORLD.npcCount);

// the "enter the building" interior (hidden above the town; camera teleports in)
const showroom = buildShowroom(scene, assets);

// fade overlay for the enter/exit transition
const fadeEl = document.createElement("div");
fadeEl.className = "fade-overlay";
document.body.appendChild(fadeEl);

const audio = new GameAudio();
const weather = createWeather(scene, { sky, sun, hemi, renderer }, audio);
const ui = new UI();
ui.initMinimap();
ui.setWeatherIcon(weather.preset.icon);
let lastWeatherName = weather.name;

// ---------- progress persistence ----------
let turboUnlocked = false;
let completedBefore = false;
try {
  const saved = JSON.parse(localStorage.getItem("gtown.visited") || "[]");
  for (const s of town.shops) if (saved.includes(s.biz.id)) { s.visited = true; s.marker.material.opacity = 0.25; }
  completedBefore = localStorage.getItem("gtown.done") === "1";
  turboUnlocked = completedBefore;
} catch (e) { /* private mode — session-only progress */ }
function persist() {
  try {
    localStorage.setItem("gtown.visited", JSON.stringify(town.shops.filter((s) => s.visited).map((s) => s.biz.id)));
    if (completedBefore) localStorage.setItem("gtown.done", "1");
  } catch (e) { /* ignore */ }
}
const visitedCount = () => town.shops.filter((s) => s.visited).length;
ui.setProgress(visitedCount(), town.shops.length);
if (turboUnlocked) { ui.showTurbo(); ui.showTurboBtn?.(); }

// ---------- greeter ----------
const greeter = {
  obj: null, mixer: null, actions: {}, current: null,
  x: town.greeterSpot.x, z: town.greeterSpot.z,
  waveCooldown: 0, passbyTimer: 0,
};
function playClip(name, { once = false } = {}) {
  const a = greeter.actions[name];
  if (!a || greeter.current === a && !once) return;
  a.reset();
  if (once) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
  else a.setLoop(THREE.LoopRepeat, Infinity);
  if (greeter.current && greeter.current !== a) { a.crossFadeFrom(greeter.current, 0.35, false); }
  a.play();
  greeter.current = a;
}
function fallbackGreeter() {
  const g = new THREE.Group();
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.9, 3, 10), mat("#7cc7c0"));
  body.position.y = 1.5;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), mat("#f5d3b3"));
  head.position.y = 2.6;
  g.add(body, head);
  return g;
}
new GLTFLoader().load(
  "./assets/greeter.glb",
  (gltf) => {
    const obj = gltf.scene;
    // RobotExpressive is ~6.7 units tall at scale 1 (its rig inflates Box3,
    // so auto-fit can't be trusted) — a fixed scale puts it at ~2.7 units.
    obj.scale.setScalar(0.4);
    obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    obj.position.set(greeter.x, 0, greeter.z);
    obj.rotation.y = town.greeterSpot.rotY;
    scene.add(obj);
    greeter.obj = obj;
    greeter.mixer = new THREE.AnimationMixer(obj);
    for (const clip of gltf.animations) greeter.actions[clip.name] = greeter.mixer.clipAction(clip);
    greeter.mixer.addEventListener("finished", () => playClip("Idle"));
    playClip("Wave");
    ready();
  },
  undefined,
  () => {
    const obj = fallbackGreeter();
    obj.position.set(greeter.x, 0, greeter.z);
    obj.rotation.y = town.greeterSpot.rotY;
    scene.add(obj);
    greeter.obj = obj;
    ready();
  }
);

// ---------- input ----------
const held = new Set();
const edges = new Set();
const HOLD_BIND = {
  KeyW: "throttle", ArrowUp: "throttle",
  KeyS: "brake", ArrowDown: "brake",
  KeyA: "left", ArrowLeft: "left",
  KeyD: "right", ArrowRight: "right",
  Space: "handbrake",
  ShiftLeft: "turbo", ShiftRight: "turbo",
};
const EDGE_BIND = { KeyE: "interact", Enter: "interact", KeyH: "honk", KeyC: "camera", KeyM: "mute", Escape: "close" };
addEventListener("keydown", (e) => {
  if (state === "intro" && (e.code === "Enter" || e.code === "Space")) { startGame(); e.preventDefault(); return; }
  const h = HOLD_BIND[e.code];
  if (h) { held.add(h); e.preventDefault(); }
  const ed = EDGE_BIND[e.code];
  if (ed && !e.repeat) { edges.add(ed); if (e.code !== "Escape") e.preventDefault(); }
});
addEventListener("keyup", (e) => { const h = HOLD_BIND[e.code]; if (h) held.delete(h); });

const padPrev = {};
function pollPad() {
  const out = { steer: 0, throttle: 0, brake: 0, turbo: false };
  for (const gp of navigator.getGamepads?.() ?? []) {
    if (!gp) continue;
    const ax = gp.axes[0] || 0;
    if (Math.abs(ax) > 0.15) out.steer += ax;
    out.throttle = Math.max(out.throttle, gp.buttons[7]?.value || 0);
    out.brake = Math.max(out.brake, gp.buttons[6]?.value || 0);
    out.turbo = out.turbo || gp.buttons[5]?.pressed;
    for (const [btn, cmd] of [[0, "interact"], [2, "honk"], [3, "camera"], [1, "close"]]) {
      const p = gp.buttons[btn]?.pressed;
      if (p && !padPrev[btn]) edges.add(cmd);
      padPrev[btn] = p;
    }
  }
  return out;
}

let touchInteractPrev = false, touchHonkPrev = false;
function mergedInput() {
  const pad = pollPad();
  const t = ui.touch;
  if (t.interact && !touchInteractPrev) edges.add("interact");
  touchInteractPrev = t.interact;
  if (t.honk && !touchHonkPrev) edges.add("honk");
  touchHonkPrev = t.honk;
  const anyModal = ui.cardOpen || ui.helpOpen || ui.completeOpen;
  if (anyModal || state !== "play") {
    return { steer: 0, throttle: 0, brake: 0, handbrake: false, turbo: false };
  }
  let steer = (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0);
  steer += pad.steer + t.steer;
  return {
    steer: Math.max(-1, Math.min(1, steer)),
    throttle: Math.min(1, (held.has("throttle") ? 1 : 0) + pad.throttle + t.throttle),
    brake: Math.min(1, (held.has("brake") ? 1 : 0) + pad.brake + t.brake),
    handbrake: held.has("handbrake"),
    turbo: held.has("turbo") || pad.turbo || t.turbo,
  };
}

// ---------- ui wiring ----------
let muted = false;
function toggleMute() {
  muted = !muted;
  audio.setMuted(muted);
  ui.setMuteIcon(muted);
}
ui.muteBtn.addEventListener("click", toggleMute);
ui.weatherBtn.addEventListener("click", () => { const p = weather.cycle(); ui.setWeatherIcon(p.icon); });
ui.camBtn.addEventListener("click", () => edges.add("camera"));
ui.helpBtn.addEventListener("click", () => ui.toggleHelp());
ui.helpClose.addEventListener("click", () => ui.toggleHelp(true));
ui.cardClose.addEventListener("click", closeCard);
ui.cardWrap.addEventListener("click", (e) => { if (e.target === ui.cardWrap) closeCard(); });
ui.helpWrap.addEventListener("click", (e) => { if (e.target === ui.helpWrap) ui.toggleHelp(true); });
ui.doneClose.addEventListener("click", () => ui.hideComplete());
ui.doneWrap.addEventListener("click", (e) => { if (e.target === ui.doneWrap) ui.hideComplete(); });
ui.srBack.addEventListener("click", () => exitShowroom());

let pendingComplete = false;
function closeCard() {
  ui.hideCard();
  if (pendingComplete) {
    pendingComplete = false;
    celebrate();
  }
}
function celebrate() {
  completedBefore = true;
  turboUnlocked = true;
  persist();
  audio.fireworks();
  ui.confetti(150);
  ui.showTurbo();
  ui.showTurboBtn?.();
  ui.showComplete(ABOUT.links[1]?.url || ABOUT.links[0]?.url || "#");
}

// ---------- interactions ----------
function nearestTarget() {
  const s = car.state;
  let best = null, bestD = 1e9;
  for (const shop of town.shops) {
    const d = Math.hypot(s.x - shop.doorX, s.z - shop.doorZ);
    if (d < WORLD.shopTrigger && d < bestD) { best = { kind: "shop", shop }; bestD = d; }
  }
  const gd = Math.hypot(s.x - greeter.x, s.z - greeter.z);
  if (gd < 8 && gd < bestD) best = { kind: "greeter" };
  return best;
}

function openTarget(target) {
  if (target.kind === "greeter") {
    playClip("Wave", { once: true });
    ui.showCard({
      icon: "👋", name: ABOUT.name, tagline: ABOUT.title, blurb: ABOUT.bio,
      tech: [], links: ABOUT.links, accent: "#f4c84a", visited: false,
    });
    return;
  }
  const shop = target.shop;
  const biz = shop.biz;
  const first = !shop.visited;
  if (first) {
    shop.visited = true;
    shop.marker.material.opacity = 0.25;
    persist();
    ui.setProgress(visitedCount(), town.shops.length);
    audio.ding();
    if (visitedCount() === town.shops.length && !completedBefore) pendingComplete = true;
  }
  enterShowroom(biz);
}

// ---------- showroom (enter the building) ----------
let fade = 0, fadeTarget = 0, pendingShop = null;
function enterShowroom(biz) {
  pendingShop = biz;
  fadeEl.style.background = biz.accent;
  fadeTarget = 1;
  state = "entering";
}
function doEnterSwitch() {
  const biz = pendingShop; pendingShop = null;
  showroom.setProject(biz);
  showroom.greet();
  camera.position.copy(showroom.camPos);
  camera.lookAt(showroom.camLook);
  ui.showShowroom({ icon: biz.icon, name: biz.name, tagline: biz.tagline, blurb: biz.blurb, tech: biz.tech, url: biz.url, accent: biz.accent });
  speak(biz.blurb);
  state = "showroom";
  fadeTarget = 0;
}
function exitShowroom() {
  if (state !== "showroom" && state !== "entering") return;
  stopSpeak();
  fadeEl.style.background = "#0e0f13";
  fadeTarget = 1;
  state = "exiting";
}
function doExitSwitch() {
  ui.hideShowroom();
  state = "play";
  fadeTarget = 0;
  if (pendingComplete) { pendingComplete = false; celebrate(); }
}
function speak(text) {
  if (muted || !("speechSynthesis" in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.03; u.pitch = 1.05; u.volume = 0.95;
    speechSynthesis.speak(u);
  } catch (e) { /* unsupported */ }
}
function stopSpeak() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* ignore */ } }

// ---------- camera ----------
let camMode = "chase"; // chase | orbit
let orbitAngle = 0;
let shake = 0;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
const introAnchor = new THREE.Vector3(), introLook = new THREE.Vector3();
{
  const g = town.greeterSpot;
  const fx = Math.sin(g.rotY), fz = Math.cos(g.rotY);
  introAnchor.set(g.x + fx * 4.8 + fz * 1.2, 2.35, g.z + fz * 4.8 - fx * 1.2);
  introLook.set(g.x, 1.75, g.z);
}
camera.position.copy(introAnchor);
camera.lookAt(introLook);

function chaseTargets(out, lookOut, rdt) {
  const s = car.state;
  const D = 10.5 + Math.abs(s.speed) * 0.12;
  out.set(s.x - Math.sin(s.heading) * D, 6.2, s.z + Math.cos(s.heading) * D);
  lookOut.set(s.x + Math.sin(s.heading) * 5, 1.7, s.z - Math.cos(s.heading) * 5);
}

// ---------- state machine ----------
let state = "loading"; // loading → intro → starting → play
let startK = 0;
let bubbleIdx = 0, bubbleTimer = 0;

function ready() {
  loadingEl.classList.add("gone");
  setTimeout(() => loadingEl.remove(), 700);
  state = "intro";
  ui.onStart(startGame);
}
function startGame() {
  if (state !== "intro") return;
  audio.init();
  audio.resume();
  audio.startMusic();
  audio.setMuted(muted);
  state = "starting";
  startK = 0;
  ui.hideIntro();
  ui.showHUD();
  ui.setBubble("", 0, 0, false);
  playClip("Idle");
}

// ---------- fixed-timestep loop ----------
const STEP = 1000 / 60;
let acc = 0, last = performance.now(), paused = false;
let frames = 0, fpsAt = last, fps = 0;
addEventListener("blur", () => { paused = true; audio.suspend(); });
addEventListener("focus", () => { paused = false; last = performance.now(); if (state !== "intro" && state !== "loading") audio.resume(); });

const dev = new URLSearchParams(location.search).has("dev");
const devEl = document.getElementById("dev");
if (dev) devEl.style.display = "block";

// debug handle — only when ?dev, so the shipped build stays clean
if (dev) {
  window.__game = { scene, camera, car, town, greeter, showroom, renderer, ui, get state() { return state; }, get held() { return held; }, get paused() { return paused; }, get edges() { return edges; }, mergedInput, nearestTarget, openTarget, THREE };
}

let simT = 0, chirpAt = 5, mmFlip = false;
let lastSurface = "road", lastEv = { surface: "road" };
let lastInput = { steer: 0, throttle: 0, brake: 0, handbrake: false, turbo: false };

function update(dtMs) {
  const dt = dtMs / 1000;
  simT += dt;
  const input = mergedInput();
  lastInput = input;

  if (edges.has("close")) {
    if (ui.cardOpen) closeCard();
    else if (ui.helpOpen) ui.toggleHelp(true);
    else if (ui.completeOpen) ui.hideComplete();
    else if (state === "showroom") exitShowroom();
  }
  if (edges.has("mute")) toggleMute();
  if (edges.has("camera") && state === "play") {
    camMode = camMode === "chase" ? "orbit" : "chase";
    orbitAngle = Math.atan2(camera.position.x - car.state.x, camera.position.z - car.state.z);
  }

  if (state === "play" || state === "starting") {
    lastEv = stepCar(car, dt, input, { surfaceAt: town.surfaceAt, colliders: town.colliders, bound: WORLD.bound }, { turboUnlocked });
    lastSurface = lastEv.surface;
    if (lastEv.bumped) { audio.bump(); if (!ui.reducedMotion) shake = 0.3; }
    npcs.update(dt, simT, car.state.x, car.state.z, car.state.speed);
    if (greeter.waveCooldown > 0) greeter.waveCooldown -= dt;
    if (greeter.passbyTimer > 0) greeter.passbyTimer -= dt;

    // drive-by greeting
    const gd = Math.hypot(car.state.x - greeter.x, car.state.z - greeter.z);
    if (gd < 11 && greeter.waveCooldown <= 0 && state === "play") {
      greeter.waveCooldown = 14;
      greeter.passbyTimer = 2.6;
      playClip("Wave", { once: true });
    }

    // interaction prompt + action
    const anyModal = ui.cardOpen || ui.helpOpen || ui.completeOpen;
    const target = anyModal ? null : nearestTarget();
    if (target) {
      ui.showPrompt(target.kind === "shop"
        ? STR.prompt.visit.replace("{name}", target.shop.biz.name)
        : `${STR.prompt.talk} — ${STR.greeterName}`);
      if (edges.has("interact")) openTarget(target);
    } else {
      ui.hidePrompt();
      if (edges.has("interact") && ui.cardOpen) closeCard();
    }

    if (edges.has("honk") && !anyModal) {
      audio.horn();
      npcs.honkAt(car.state.x, car.state.z);
      playClip("Wave", { once: true });
    }

    // ambient chirps
    if (simT > chirpAt) { chirpAt = simT + 5 + Math.random() * 9; audio.chirp(); }
  }

  if (state === "intro") {
    bubbleTimer -= dt;
    if (bubbleTimer <= 0) { bubbleTimer = 3.8; bubbleIdx = (bubbleIdx + 1) % STR.introLines.length; }
  }

  edges.clear();
}

function render(now, rdt) {
  // greeter anim + badge bobbing + marker pulse
  greeter.mixer?.update(rdt);
  showroom.update(rdt);
  weather.update(rdt, camera.position, state === "play" || state === "starting");
  if (weather.name !== lastWeatherName) { lastWeatherName = weather.name; ui.setWeatherIcon(weather.preset.icon); }
  town.shops.forEach((s, i) => {
    s.badge.position.y = s.baseY + Math.sin(simT * 2 + i) * 0.3;
    const k = 1 + Math.sin(simT * 3 + i * 1.3) * 0.1;
    s.marker.scale.setScalar(s.visited ? 1 : k);
  });
  town.cloudMesh.rotation.y += rdt * 0.0045;

  syncCarVisual(car, simT, lastSurface);

  // sun follows the car so shadows stay crisp everywhere
  sun.position.set(car.state.x + 45, 75, car.state.z + 28);
  sun.target.position.set(car.state.x, 0, car.state.z);
  sun.target.updateMatrixWorld();

  // camera
  if (state === "intro") {
    const sway = Math.sin(now * 0.0004) * 0.5;
    camera.position.set(introAnchor.x + sway * 0.4, introAnchor.y + Math.sin(now * 0.0006) * 0.1, introAnchor.z);
    camera.lookAt(introLook);
    // speech bubble above the greeter, clamped below the title text on tall screens
    const v = new THREE.Vector3(greeter.x, 3.2, greeter.z).project(camera);
    const topEl = document.querySelector(".intro-top");
    const minY = topEl ? topEl.getBoundingClientRect().bottom + 56 : 0;
    const by = Math.max((-v.y * 0.5 + 0.5) * innerHeight, minY);
    ui.setBubble(STR.introLines[bubbleIdx], (v.x * 0.5 + 0.5) * innerWidth, by, v.z < 1);
  } else if (state === "starting") {
    startK = Math.min(1, startK + rdt / 1.7);
    const e = startK < 0.5 ? 4 * startK ** 3 : 1 - Math.pow(-2 * startK + 2, 3) / 2;
    chaseTargets(camPos, camLook, rdt);
    camera.position.lerpVectors(introAnchor, camPos, e);
    const look = new THREE.Vector3().lerpVectors(introLook, camLook, e);
    camera.lookAt(look);
    if (startK >= 1) state = "play";
  } else if (state === "play") {
    if (camMode === "chase") {
      chaseTargets(camPos, camLook, rdt);
      camera.position.lerp(camPos, 1 - Math.exp(-4.6 * rdt));
      camera.lookAt(camLook);
    } else {
      orbitAngle += rdt * 0.32;
      const s = car.state;
      camera.position.lerp(new THREE.Vector3(s.x + Math.sin(orbitAngle) * 13.5, 7.6, s.z + Math.cos(orbitAngle) * 13.5), 1 - Math.exp(-5 * rdt));
      camera.lookAt(s.x, 1.4, s.z);
    }
    if (shake > 0) {
      shake = Math.max(0, shake - rdt * 1.4);
      camera.position.x += (Math.random() - 0.5) * shake * 0.5;
      camera.position.y += (Math.random() - 0.5) * shake * 0.4;
    }
    // passby bubble
    if (greeter.passbyTimer > 0) {
      const v = new THREE.Vector3(greeter.x, 3.2, greeter.z).project(camera);
      ui.setBubble(STR.greeterPassby, (v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight, v.z < 1);
    } else if (state === "play") {
      ui.setBubble("", 0, 0, false);
    }
  } else if (state === "showroom") {
    const t = now * 0.0004;
    camera.position.set(showroom.camPos.x + Math.sin(t) * 0.22, showroom.camPos.y + Math.sin(t * 0.8) * 0.1, showroom.camPos.z);
    camera.lookAt(showroom.camLook);
  }

  // turbo fov kick
  const targetFov = BASE_FOV + (lastEv.turboActive ? 9 : 0);
  if (Math.abs(camera.fov - targetFov) > 0.1) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, 6 * rdt);
    camera.updateProjectionMatrix();
  }

  // engine + minimap (cheap, alternating frames)
  audio.setEngine(state === "play" ? lastInput.throttle : 0, Math.abs(car.state.speed) / CAR.maxSpeedRoad);
  if ((mmFlip = !mmFlip)) ui.updateMinimap(car.state.x, car.state.z, car.state.heading, town.shops);

  // enter/exit fade + content switch at the opaque midpoint
  fade += (fadeTarget - fade) * Math.min(1, rdt * 7);
  fadeEl.style.opacity = fade.toFixed(3);
  fadeEl.style.pointerEvents = fade > 0.5 ? "auto" : "none";
  if (state === "entering" && fade > 0.96 && pendingShop) doEnterSwitch();
  else if (state === "exiting" && fade > 0.96) doExitSwitch();

  composer.render();
}

function frame(now) {
  requestAnimationFrame(frame);
  if (paused) return;
  let delta = now - last;
  last = now;
  if (delta > 250) delta = 250; // tab jank guard
  acc += delta;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  render(now, Math.min(delta, 100) / 1000);

  if (dev) {
    frames++;
    if (now - fpsAt >= 500) {
      fps = Math.round((frames * 1000) / (now - fpsAt));
      frames = 0; fpsAt = now;
      const ri = renderer.info.render;
      devEl.textContent = `${fps} fps · ${ri.calls} calls · ${(ri.triangles / 1000).toFixed(0)}k tris`;
    }
  }
}

requestAnimationFrame(frame);
