// Boot, game loop, camera, input and the outdoors ↔ indoors flow.
import * as THREE from "three";
import { SEED, WORLD, FLY, ABOUT, THEME_URL } from "./config.js";
import { STR } from "./strings.js";
import { mulberry32, snow, loadSurfaces, LIT } from "./geo.js";
import { buildTown, wind, glowScale } from "./town.js";
import { loopAt, AREAS, SIGHTS, floorAt } from "./land.js";
import { loadCharacters, makeCharacter, CHARACTERS } from "./characters.js";
import { buildBroom, stepBroom, poseBroom, teleport, touch, buildFlyers } from "./broom.js";
import { buildWalker, stepWalk, poseWalker, raiseArm, dryAt } from "./walk.js";
import { createMagic, setWand, wandGlow, SPELLS } from "./magic.js";
import { savedWand, keepWand, describe } from "./wands.js";
import { buildNPCs } from "./npcs.js";
import { Rooms } from "./rooms.js";
import { createWeather } from "./weather.js";
import { GameAudio } from "./audio.js";
import { UI } from "./ui.js";
import { loadLocal } from "./local.js";
import { cam, settle, kick, applyCam, approach, tween, titleIn, createPicture } from "./fx.js";

const Qs = new URLSearchParams(location.search), rng = mulberry32(SEED);

// ---------- loading screen ----------
const ld = document.getElementById("loading"), ldFill = ld.querySelector(".fill"), ldPct = ld.querySelector(".pct"), ldTip = ld.querySelector(".ld-tip");
let done = 0, tip = 0; const total = CHARACTERS.length + 3; // people, sky, surfaces, building the world
const tick = () => { const p = Math.round((++done / total) * 100); ldFill.style.width = p + "%"; ldPct.textContent = p + "%"; ld.setAttribute("aria-valuenow", p); };
ldTip.textContent = STR.loadingTips[0];
const gaps = []; { let p = 0; const f = (t) => { if (p) gaps.push(t - p); p = t; if (gaps.length < 90) requestAnimationFrame(f); }; requestAnimationFrame(f); } // how often this browser draws at all: an energy saver allows only 30 a second
const tipTimer = setInterval(() => { ldTip.textContent = STR.loadingTips[++tip % STR.loadingTips.length]; }, 2800);

// ---------- renderer ----------
const canvas = document.getElementById("c"); canvas.setAttribute("aria-label", STR.a11y.canvas);
const coarse = matchMedia("(pointer: coarse)").matches, glowOn = !coarse && !Qs.has("plain"); // phones and tablets go without the glow
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !glowOn, powerPreference: "high-performance" });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; renderer.shadowMap.enabled = true; renderer.shadowMap.type = coarse ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.debug.checkShaderErrors = Qs.has("debug");
const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 1100);
const picture = createPicture(renderer, { on: glowOn });
// Picture quality: a budget of pixels per frame, so a big sharp screen costs no more than a small one. Lowered while playing if the device can't keep up.
const LEVELS = [1, 0.7, 0.48, 0.32]; let level = 0;
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2, Math.max(0.6, Math.sqrt(((coarse ? 1.15e6 : 2.8e6) * LEVELS[level]) / (innerWidth * innerHeight))))); renderer.setSize(innerWidth, innerHeight); picture.size(innerWidth, innerHeight, renderer.getPixelRatio());
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

const scene = new THREE.Scene(); scene.fog = new THREE.Fog("#7a6e96", 110, 640);
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { top: { value: new THREE.Color("#1d2459") }, bottom: { value: new THREE.Color("#dc8f7c") }, stars: { value: 0.75 }, t: wind },
  vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
  fragmentShader: `uniform vec3 top, bottom; uniform float stars, t; varying vec3 d;
    float h21(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec3 v = normalize(d); vec3 c = mix(bottom, top, smoothstep(-.03, .42, v.y)); // horizon to zenith, stars, a big moon
      vec3 g = v * 95., id = floor(g); float r = fract(sin(dot(id, vec3(12.99, 78.23, 37.72))) * 43758.55);
      c += vec3(.95, .93, 1.) * step(.982, r) * smoothstep(.34, 0., length(fract(g) - .5)) * smoothstep(.06, .4, v.y) * stars * (.65 + .35 * sin(t * 2. + r * 900.));
      float m = dot(v, normalize(vec3(.30, .30, -.90))); float disc = smoothstep(.99915, .99925, m); vec3 q = v * 34.;
      c += (vec3(1., .86, .62) * pow(max(m, 0.), 260.) * .5 + vec3(.9, .6, .6) * pow(max(m, 0.), 18.) * .16) * (.35 + .65 * stars);
      vec2 u = v.xz / (max(v.y, 0.) + .16) * 1.3 + t * .004; float f = 0., a = .5; for (int i = 0; i < 4; i++) { f += a * vn(u); u = u * 2.1 + 3.7; a *= .5; } // drifting cloud
      c = mix(c, mix(bottom, top, .35) * 1.12, smoothstep(.42, .75, f) * .6 * smoothstep(.0, .12, v.y));
      c = mix(c, vec3(1., .94, .8) * (.62 + .5 * vn(q.xy * 5.)), disc * (.25 + .75 * smoothstep(0., .5, stars)));
      gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}`,
}));
scene.add(sky);
const hemi = new THREE.HemisphereLight("#aeb8dc", "#6d6572", 0.7), sun = new THREE.DirectionalLight("#ffcfa0", 2.3);
const SHADOW = 46, sunDir = new THREE.Vector3(-0.62, 0.55, 0.56).normalize();
sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048); sun.shadow.autoUpdate = false; sun.shadow.normalBias = 0.06; sun.shadow.bias = -0.0004; sun.shadow.radius = 3;
Object.assign(sun.shadow.camera, { left: -SHADOW, right: SHADOW, top: SHADOW, bottom: -SHADOW, near: 1, far: 420 });
const fill = new THREE.DirectionalLight("#8f9ac8", 0.35); fill.position.set(0.6, 0.35, -0.7); // lifts street fronts that face away from the sun
scene.add(hemi, sun, sun.target, fill);
// The shadow area follows the view in whole-texel steps, so shadow edges never crawl.
const sr = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), su = sunDir.clone().cross(sr), tmp = new THREE.Vector3();
function aimSun(x, z) {
  const t = (SHADOW * 2) / sun.shadow.mapSize.x, a = x * sr.x + z * sr.z, b = x * su.x + z * su.z;
  tmp.set(x, 0, z).addScaledVector(sr, Math.round(a / t) * t - a).addScaledVector(su, Math.round(b / t) * t - b);
  sun.target.position.copy(tmp); sun.position.copy(tmp).addScaledVector(sunDir, 110); sun.target.updateMatrixWorld();
}

// ---------- build ----------
async function skyLight() { // a small HDR dusk lights every surface
  const raw = new Uint8Array(await (await fetch("./assets/real/dusk.rgbe")).arrayBuffer()), W = 256, H = 128, f = new Float32Array(W * H * 4); for (let i = 0; i < W * H; i++) { const e = 2 ** (raw[i * 4 + 3] - 128) / 255, o = ((H - 1 - Math.floor(i / W)) * W + (i % W)) * 4; for (let k = 0; k < 3; k++) f[o + k] = raw[i * 4 + k] * e; f[o + 3] = 1; }
  const t = new THREE.DataTexture(f, W, H, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const g = new THREE.PMREMGenerator(renderer), env = g.fromEquirectangular(t).texture; g.dispose(); t.dispose(); return env;
}
const [chars, env] = await Promise.all([loadCharacters(tick), skyLight().finally(tick), loadSurfaces().finally(tick)]); scene.environment = env; chars.env = env;
await new Promise((r) => setTimeout(r, 30)); // let the bar paint before the heavy step
const town = buildTown(scene, rng); wandGlow(town.glowTex); const broom = buildBroom(town.start, chars.Mage); scene.add(broom.group);
const flyers = buildFlyers(scene, [chars.Mage, chars.Rogue], { castle: { x: 10, z: -205 }, course: AREAS.pitch });
const walker = buildWalker(chars.Mage); if (walker.obj) scene.add(walker.obj);
const magic = createMagic(scene, { glowTex: town.glowTex, solids: () => town.colliders, onLand: (id, p) => { npcs.honkAt(p.x, p.z); if (id === "ember") town.scatter(p.x, p.z); } });
const npcs = buildNPCs(scene, rng, town.npcPaths, WORLD.npcCount, chars), rooms = (chars.glowTex = town.glowTex, new Rooms(chars, town.glowTex));
const audio = new GameAudio(), weather = createWeather(scene, { sky, sun, hemi, lit: [LIT, town.ground.material] }, audio), ui = new UI();
ui.initMinimap(town.shops); ui.setWeatherIcon(weather.preset.icon);

// Towny, waving on the pavement
const greeter = { ...town.greeterSpot, cool: 0, talk: 0, line: 0 };
if (chars.Mage) {
  const c = makeCharacter(chars.Mage, { scale: 0.8, tint: "#3f5a52" }); Object.assign(greeter, c); c.obj.position.set(greeter.x, 0.16, greeter.z); c.obj.rotation.y = greeter.rotY; scene.add(c.obj);
  c.actions.Idle?.play();
  c.mixer.addEventListener("finished", () => c.actions.Idle.reset().crossFadeFrom(c.actions.Cheer, 0.3, false).play());
}
function wave() { const a = greeter.actions; if (!a?.Cheer || a.Cheer.isRunning()) return; a.Cheer.reset().setLoop(THREE.LoopOnce, 1); a.Cheer.clampWhenFinished = true; a.Cheer.crossFadeFrom(a.Idle, 0.2, false).play(); }

{ const w = savedWand(); if (w) { const d = describe(w); setWand({ ...d, len: 0.6 + w.length / 36 }); } }

// ---------- saved progress ----------
let turbo = false;
try {
  const v = JSON.parse(localStorage.getItem("gtown.visited") || "[]"); for (const s of town.shops) s.visited = v.includes(s.biz.id);
  turbo = localStorage.getItem("gtown.done") === "1";
} catch { /* private mode: progress lasts for this visit */ }
function save() { try { localStorage.setItem("gtown.visited", JSON.stringify(town.shops.filter((s) => s.visited).map((s) => s.biz.id))); if (turbo) localStorage.setItem("gtown.done", "1"); } catch { /* ignore */ } }
ui.setProgress(town.shops); if (turbo) ui.unlockTurbo();

// ---------- input ----------
const held = new Set(), edges = new Set();
const HOLD = { KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right", Space: "rise", KeyQ: "sink", ShiftLeft: "turbo", ShiftRight: "turbo" };
const EDGE = { KeyE: "interact", Enter: "interact", KeyH: "spark", KeyF: "mount", Digit1: "ember", Digit2: "frost", Digit3: "gale", Digit4: "way", KeyC: "camera", KeyM: "mute", Escape: "close" };
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const onControl = e.target.closest?.("button,a"); // Enter / Space must still press a focused button
  if (onControl && (e.code === "Enter" || e.code === "Space")) return;
  if (state === "intro") { if ((e.code === "Enter" || e.code === "Space") && !ui.modal) { start(); e.preventDefault(); } else if (e.code === "Escape") ui.close(); return; }
  if (HOLD[e.code]) { held.add(HOLD[e.code]); if (!ui.modal) e.preventDefault(); }
  if (EDGE[e.code] && !e.repeat) edges.add(EDGE[e.code]);
});
addEventListener("keyup", (e) => held.delete(HOLD[e.code]));
addEventListener("blur", () => held.clear()); // never leave a key stuck down
document.addEventListener("visibilitychange", () => { held.clear(); if (document.hidden) audio.suspend(); else { last = performance.now(); if (state !== "intro" && state !== "loading") audio.resume(); } });

const padPrev = {}; let tInteract = false, tSpark = false, tMount = false;
function readInput() {
  const t = ui.touch, o = { steer: t.steer, throttle: t.throttle, brake: t.brake, turbo: t.turbo, climb: (held.has("rise") || t.rise ? 1 : 0) - (held.has("sink") || t.sink ? 1 : 0) };
  if (t.interact && !tInteract) edges.add("interact"); tInteract = t.interact;
  if (t.spark && !tSpark) edges.add("spark"); tSpark = t.spark; if (t.mount && !tMount) edges.add("mount"); tMount = t.mount;
  for (const gp of navigator.getGamepads?.() ?? []) {
    if (!gp) continue;
    if (Math.abs(gp.axes[0] || 0) > 0.15) o.steer += gp.axes[0];
    o.throttle += gp.buttons[7]?.value || 0; o.brake += gp.buttons[6]?.value || 0; o.turbo ||= gp.buttons[5]?.pressed;
    if (state !== "room" && Math.abs(gp.axes[3] || 0) > 0.2) o.climb -= gp.axes[3];
    if (state === "room" && Math.abs(gp.axes[1] || 0) > 0.15) { if (gp.axes[1] < 0) o.throttle -= gp.axes[1]; else o.brake += gp.axes[1]; }
    [[0, "interact"], [2, "spark"], [3, "camera"], [1, "close"], [4, "mount"], [12, "ember"], [14, "frost"], [15, "gale"], [13, "way"]].forEach(([b, c]) => { const p = gp.buttons[b]?.pressed; if (p && !padPrev[b]) edges.add(c); padPrev[b] = p; });
  }
  if (ui.modal || (state !== "play" && state !== "room")) return { steer: 0, throttle: 0, brake: 0, turbo: false, climb: 0 };
  if (held.has("up")) o.throttle = 1; if (held.has("down")) o.brake = 1; if (held.has("turbo")) o.turbo = true;
  o.steer = Math.max(-1, Math.min(1, o.steer + (held.has("right") ? 1 : 0) - (held.has("left") ? 1 : 0)));
  o.throttle = Math.min(1, o.throttle); o.brake = Math.min(1, o.brake);
  return o;
}
// drag to look around
let drag = null, lookYaw = 0, lookPitch = 0;
canvas.addEventListener("pointerdown", (e) => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, at: e.timeStamp }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = (e.clientX - drag.x) * 0.0052, dy = (e.clientY - drag.y) * 0.004; drag.far += Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y); drag.x = e.clientX; drag.y = e.clientY;
  if (state === "room") rooms.look(dx, dy); else if (state === "play" && walker.on) { broom.state.heading += dx; broom.prev.heading += dx; yaw += dx; lookPitch = Math.max(-0.45, Math.min(0.7, lookPitch + dy)); } else if (state === "play") { lookYaw = Math.max(-2.9, Math.min(2.9, lookYaw + dx)); lookPitch = Math.max(-0.2, Math.min(0.7, lookPitch + dy)); }
});
canvas.addEventListener("pointerup", (e) => { if (drag && !ui.isTouch && drag.far < 6 && e.timeStamp - drag.at < 350 && (state === "play" || state === "room")) edges.add("spark"); drag = null; }); // a click casts, a drag looks
canvas.addEventListener("pointercancel", () => { drag = null; });

// ---------- UI wiring ----------
let muted = false;
const toggleMute = () => { muted = !muted; audio.setMuted(muted); ui.setMuteIcon(muted); if (muted) stopSpeak(); };
let themeOn = false; ui.themeBtn.classList.toggle("hidden", !THEME_URL);
ui.themeBtn.onclick = () => { themeOn = !themeOn; audio.restMusic(themeOn); ui.setTheme(themeOn); ui.say(themeOn ? STR.theme.on : STR.theme.off, 2600); if (themeOn) window.open(THEME_URL, "_blank", "noopener"); };
ui.muteBtn.onclick = toggleMute; ui.camBtn.onclick = () => edges.add("camera"); ui.helpBtn.onclick = () => ui.open("help");
ui.onSpell = (id) => edges.add(id); ui.setSpell("ember");
ui.weatherBtn.onclick = () => ui.setWeatherIcon(weather.cycle().icon);
ui.prompt.onclick = () => edges.add("interact"); ui.srBack.onclick = () => leave();
const goTo = (s) => { const go = () => { const a = s.arrive; teleport(broom, a.x, a.z, a.h); lookYaw = 0; snapCam = true; if (state !== "intro") settle({ back: 26, up: 17, side: 9, fov: 6 }, 2.2, "expo.out"); }; if (state === "intro") { go(); start(); } else fadeThrough(go); };
const visit = (k) => { // arrive just outside a landmark, looking at it, wherever there is open ground
  const q = { ...AREAS, ...SIGHTS }[k], far = k === "gloam" ? 40 : k === "pitch" ? 34 : k === "root" ? 26 : 13; let best = null;
  for (let i = 0; i < 16; i++) { const t = ({ boat: 2.5, wands: Math.PI / 2 }[k] ?? Math.atan2(-q.x, 60 - q.z)) + (i % 2 ? -1 : 1) * ((i + 1) >> 1) * 0.39, x = q.x + Math.sin(t) * far, z = q.z + Math.cos(t) * far; if (!town.colliders.some((c) => touch(x, z, 1.6, c))) { best = { x, z, h: Math.atan2(q.x - x, z - q.z) }; break; } }
  goTo({ arrive: best ?? { x: q.x, z: q.z + far, h: 0 } });
};
ui.mapBtn.onclick = ui.introList.onclick = () => ui.showList(town.shops, goTo, visit);
ui.startBtn.onclick = () => start();
// buttons should not keep focus, or Space / Enter would press them again while driving
document.addEventListener("click", (e) => { if (!ui.modal) e.target.closest?.("button")?.blur(); });
ui.onClose = () => { if (party) { party = false; celebrate(); } };

// ---------- flow: loading → intro → flying → play ⇄ room ----------
let state = "loading", flyK = 0, party = false, snapCam = false;
const fadeEl = document.createElement("div"); fadeEl.className = "fade"; document.body.appendChild(fadeEl);
let fading = false;
function fadeThrough(mid) { // cover the screen, swap, then uncover
  if (fading) return; fading = true; fadeEl.classList.add("on");
  setTimeout(() => { mid(); requestAnimationFrame(() => requestAnimationFrame(() => { fadeEl.classList.remove("on"); fading = false; })); }, 340);
}
function start() {
  if (state !== "intro") return;
  audio.init(); audio.resume(); audio.startMusic(); audio.setMuted(muted);
  state = "flying"; flyK = 0; ui.hideIntro(); wave(); const f = { k: 0 }; tween(f, { k: 1, duration: 2.6, ease: "power3.inOut", onUpdate: () => { flyK = f.k; } });
}
function enter(shop) {
  if (fading) return;
  broom.state.vx = broom.state.vy = broom.state.vz = 0; ui.setPrompt(null); ui.setBubble(null);
  approach(() => fadeThrough(() => {
    settle({ back: 3.2, up: 1.3, fov: 10 }, 1.7); ui.setBubble(null); ui.toast.classList.add("off"); greeter.talk = 0; // nothing from the street follows you in
    rooms.enter(shop.biz); state = "room"; cardUntil = 0; spoke = false; near = {}; ui.showRoom(shop.biz, following(shop)?.biz.name); setTimeout(() => state === "room" && ui.arrive(shop.biz.name, shop.biz.tagline, STR.arrive.shop, 3400), 700); rooms.render(camera, 1, 0, true); audio.ding();
    if (!shop.visited) { shop.visited = true; ui.setProgress(town.shops); if (!turbo && town.shops.every((s) => s.visited)) party = true; save(); }
  }));
}
function following(shop) { // the next project along, unvisited ones first
  const S = town.shops, i = S.indexOf(shop), ring = [...S.slice(i + 1), ...S.slice(0, Math.max(0, i))].filter((q) => q !== shop); return ring.find((q) => !q.visited) ?? ring[0];
}
ui.onNext = () => { const q = following(town.shops.find((x) => x.biz === rooms.biz)); leave(() => { const a = q.arrive; teleport(broom, a.x, a.z, a.h); lookYaw = 0; }); };
function leave(then) {
  if (state !== "room" || fading) return;
  stopSpeak(); fadeThrough(() => { state = "play"; ui.banner.classList.add("off"); ui.hideRoom(); ui.setPrompt(null); if (typeof then === "function") then(); snapCam = true; settle(typeof then === "function" ? { back: 26, up: 17, side: 9, fov: 6 } : { back: -4, up: -0.6, fov: -8 }, typeof then === "function" ? 2.2 : 1.5); if (party) { party = false; celebrate(); } });
}
function celebrate() { turbo = true; save(); audio.fireworks(); ui.confetti(140); ui.unlockTurbo(); ui.showComplete(ABOUT.links[1]?.url || ABOUT.links[0].url); }
function speak(text) { if (muted || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = 1.03; u.volume = 0.9; speechSynthesis.speak(u); }
function stopSpeak() { window.speechSynthesis?.cancel(); }

// ---------- on foot, and magic ----------
let cardUntil = 0, landing = 0, spell = "ember", ready = 0; const aim = new THREE.Vector3(), tipAt = new THREE.Vector3();
function mount(on) { // on = true: back on the broom
  if (!walker.obj) return; walker.on = !on; walker.obj.visible = !on; if (broom.rider) broom.rider.obj.visible = on; landing = 0; walker.vy = 0; walker.grounded = true; walker.pace = 0; walker.pet = null; walker.face = broom.state.heading; walker.clip = null; lookYaw = lookPitch = 0;
  broom.state.vx = broom.state.vz = broom.state.vy = 0; Object.assign(broom.prev, broom.state); ui.setFoot(!on); audio.whoosh(); if (!on) ui.say(STR.foot.on, 3200);
}
function nextShop() { const s = broom.state, d = (q) => Math.hypot(q.doorX - s.x, q.doorZ - s.z), left = town.shops.filter((q) => !q.visited).sort((a, b) => d(a) - d(b)); return left[0] ?? null; }
function giveOwnWand(w) { // the wandmaker hands it over
  keepWand(w); const d = describe(w); setWand({ ...d, len: 0.6 + w.length / 36 }); rooms.showWand(d.color); audio.cast("way"); audio.ding(); picture.flash(d.color, 0.7); kick({ back: 1.2, fov: 8 }, 1.2); ui.say(STR.quiz.kept, 3200);
}
function castFromKeys() { if (ui.modal) return; for (const { id } of SPELLS) if (edges.has(id)) castSpell(id); if (edges.has("spark")) castSpell(spell); }
function castSpell(id) {
  if (simT < ready) return; ready = simT + 0.42; spell = id; ui.setSpell(id); audio.cast(id);
  picture.flash(SPELLS.find((q) => q.id === id).color, id === "gale" ? 0.5 : 0.28); kick(id === "gale" ? { back: 1.8, fov: 13 } : { back: 0.35, fov: 1.6 }, id === "gale" ? 1.1 : 0.5);
  if (state === "room") { rooms.cast(id); if (id === "way") cardUntil = simT + 6; return; }
  const s = broom.state, who = walker.on ? walker : broom.rider, a = s.heading + (walker.on ? 0 : lookYaw); if (who) who.cast = 0.75; walker.face = walker.on ? a : walker.face;
  if (who?.tip && !walker.on) who.tip.getWorldPosition(tipAt); else tipAt.set(s.x + Math.sin(a) * 1.1 + Math.cos(a) * 1.05, s.y + 1.05, s.z - Math.cos(a) * 1.1 + Math.sin(a) * 1.05); // where the raised wand ends
  aim.set(Math.sin(a), walker.on ? 0.14 - lookPitch * 0.8 : -0.05 - lookPitch * 0.6, -Math.cos(a)).normalize(); let to = null;
  if (id === "gale") { if (walker.on) { walker.vy = 17; walker.grounded = false; } else { s.vx += Math.sin(s.heading) * 14; s.vz -= Math.cos(s.heading) * 14; } npcs.honkAt(s.x, s.z); }
  if (id === "ember") town.scatter(s.x, s.z);
  if (id === "way") { const q = nextShop(); to = q ? { x: q.doorX, z: q.doorZ } : { x: 0, z: -283 }; ui.say(q ? STR.arrive.way.replace("{name}", q.biz.name) : STR.allSeen, 3000); }
  magic.cast(id, tipAt, aim, to); if (Math.hypot(s.x - greeter.x, s.z - greeter.z) < 20) wave();
}
function nearest() {
  const s = broom.state; if (s.y - floorAt(s.x, s.z) > 7) return null; let best = null, bd = WORLD.shopTrigger;
  for (const shop of town.shops) { const d = Math.hypot(s.x - shop.doorX, s.z - shop.doorZ); if (d < bd) { best = shop; bd = d; } }
  for (const p of town.extras) { const d = Math.hypot(s.x - p.doorX, s.z - p.doorZ); if (d < 5.5 && d < bd) { best = p; bd = d; } }
  return best ?? (Math.hypot(s.x - greeter.x, s.z - greeter.z) < 6 && Math.abs(s.speed) < 3 ? "greeter" : null);
}

// ---------- things to find: named places, and the ring run on the broom pitch ----------
const PLACES = { ...AREAS, ...SIGHTS }; let place = "station", ringT = 0;
function explore() {
  const { x, y, z } = broom.state; let here = null;
  for (const k in PLACES) if (Math.hypot(x - PLACES[k].x, z - PLACES[k].z) < PLACES[k].r) here = k;
  if (state === "play" && here && here !== place) { place = here; const [, title, sub] = PLACES[here].name.match(/^(.*?)(?:[.,:]\s+(.*))?$/); ui.arrive(title, here === "pitch" ? STR.rings.hint : sub ? sub[0].toUpperCase() + sub.slice(1) : ""); } // "Name. A line about it" becomes a title and a subtitle
  if (state === "play" && !fading && y < 7) for (const g of town.gates) if (Math.hypot(x - g.x, z - g.z) < 1.7) { audio.whoosh(); fadeThrough(() => { teleport(broom, g.to.x, g.to.z, g.to.h); lookYaw = 0; snapCam = true; settle({ back: -5, fov: 34, roll: 0.35 }, 1.6, "expo.out"); }); }
  const lit = town.rings.filter((r) => r.lit).length; if (lit) ringT += STEP;
  for (const r of town.rings) if (!r.lit && Math.hypot(x - r.x, y - r.y, z - r.z) < 3) {
    if (!lit) ringT = 0;
    r.lit = true; r.m.material.color.set("#8ff0ff"); audio.ding();
    if (lit + 1 < town.rings.length) ui.say(STR.rings.count.replace("{n}", lit + 1).replace("{all}", town.rings.length), 1600);
    else { audio.fireworks(); ui.confetti(90); ui.say(STR.rings.done.replace("{t}", ringT.toFixed(1)), 6000); setTimeout(() => town.rings.forEach((q) => (q.lit = false)), 7000); }
  }
}

// ---------- fixed-rate simulation ----------
const STEP = 1 / 60; let simT = 0, chirpAt = 6, spoke = false, near = {}, shake = 0, turboOn = false, helped = false;
function update() {
  simT += STEP; const input = readInput();
  if (edges.has("close") && !ui.close() && state === "room") leave();
  if (edges.has("mute")) toggleMute();
  if (state === "play" || state === "flying") {
    let ev = { bump: 0, turbo: false }; const s = broom.state;
    if (walker.on) stepWalk(walker, s, broom.prev, STEP, input, town.colliders);
    else {
      const y0 = s.y; if (landing) Object.assign(input, { throttle: 0, brake: Math.abs(s.speed) > 1 ? 1 : 0, climb: -1 }); ev = stepBroom(broom, STEP, input, town.colliders, turbo);
      if (landing && (landing += STEP) > 0.35 && y0 - s.y < 0.015) { if (dryAt(s.x, s.z)) mount(false); else { landing = 0; ui.say(STR.foot.wet, 2600); } }
    }
    turboOn = ev.turbo; explore();
    if (ev.bump > 4) { audio.bump(); if (!ui.reducedMotion) shake = Math.min(0.35, ev.bump * 0.02); }
    if (simT > chirpAt) { chirpAt = simT + 6 + Math.random() * 9; audio.chirp(); }
  }
  if (state === "play" && !fading) {
    if (edges.has("camera")) camMode = (camMode + 1) % 3;
    greeter.cool -= STEP; greeter.talk -= STEP;
    if (greeter.cool <= 0 && Math.hypot(broom.state.x - greeter.x, broom.state.z - greeter.z) < 13) { greeter.cool = 16; greeter.talk = 3.4; greeter.line = (greeter.line + 1) % STR.greeterPassby.length; wave(); }
    const t = ui.modal ? null : nearest();
    ui.setPrompt(!t ? null : t === "greeter" ? STR.prompt.talk : STR.prompt.visit.replace("{name}", t.biz.name));
    if (t && edges.has("interact")) { if (t === "greeter") { wave(); ui.showAbout(ABOUT); } else enter(t); }
    if (!ui.modal) { if (edges.has("mount")) { if (walker.on) mount(true); else landing = landing ? 0 : 1e-3; } castFromKeys(); }
  } else if (state === "room" && !fading) {
    near = rooms.step(STEP, input);
    const show = near.screen || (near.staff && rooms.biz.id !== "wands") || simT < cardUntil; ui.revealRoom(show);
    if (near.staff && !spoke) { spoke = true; rooms.greet(); speak(rooms.biz.blurb); }
    const ask = rooms.biz.id === "wands" && near.staff && !ui.modal; ui.setPrompt(ask ? (savedWand() ? rooms.biz.again : rooms.biz.prompt) : null); if (ask && edges.has("interact")) ui.askWand(giveOwnWand);
    if (edges.has("interact") && show && rooms.biz.url) ui.srVisit.click();
    if (near.door) leave();
    castFromKeys();
  }
  edges.clear();
}

// ---------- outdoor camera ----------
let camMode = 0, yaw = town.start.heading, reach = 10, steerLook = 0; // chase, far, low
const MODES = [[9.4, 4.5, 1.7], [15, 9.5, 1.4], [6.4, 2.5, 1.7]], FOOT = [[5.6, 3, 1.95], [9, 4.6, 1.9], [3.8, 2.5, 2.05]], pos = new THREE.Vector3(), look = new THREE.Vector3(), introPos = new THREE.Vector3(), introLook = new THREE.Vector3();
function blocked(x, z, y, list) { for (const c of list) if (c.h && c.h > y - 1.5 && Math.abs(x - c.x) < 14 && Math.abs(z - c.z) < 14 && (c.cam ? Math.hypot(x - c.x, z - c.z) < c.cam + 0.6 : touch(x, z, 0.9, c))) return true; return false; }
function chase(dt) {
  const v = broom.view, [D0, H0, L0] = (walker.on ? FOOT : MODES)[camMode];
  if (!drag) { const e = Math.exp(-(Math.abs(v.speed) > 2 ? 2.4 : 0.25) * dt); lookYaw *= e; if (!walker.on) lookPitch *= e; }
  let d = v.heading - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += snapCam ? d : d * (1 - Math.exp(-4.2 * dt));
  steerLook += (v.steer * Math.min(1, Math.abs(v.speed) / 12) - steerLook) * (1 - Math.exp(-3 * dt));
  const a = yaw + lookYaw, sx = Math.sin(a), sz = -Math.cos(a), alt = v.y - 1.2, y = H0 + alt + lookPitch * (walker.on ? 3.4 : 9) - v.vy * 0.1, tall = innerHeight > innerWidth ? 1.25 : 1;
  let want = (D0 + Math.max(0, v.speed) * 0.09) * tall; // pull in rather than sink into a wall
  const by = town.colliders.filter((c) => c.h && Math.abs(v.x - c.x) < 34 && Math.abs(v.z - c.z) < 34);
  for (let k = 2.5; k <= want; k += 0.75) if (blocked(v.x - sx * k, v.z - sz * k, y, by)) { want = Math.max(walker.on ? 2.4 : 3.8, k - 0.75); break; }
  reach += (want - reach) * (snapCam ? 1 : 1 - Math.exp(-(want < reach ? 12 : 2.5) * dt)); snapCam = false;
  pos.set(v.x - sx * reach, y, v.z - sz * reach);
  pos.y = Math.max(pos.y, floorAt(pos.x, pos.z) + 1.4);
  const side = walker.on ? 0.75 : 0; pos.x += Math.cos(a) * side; pos.z += Math.sin(a) * side; // over the wand shoulder
  look.set(v.x + sx * 4.5 + Math.cos(a) * steerLook * 1.6, L0 + alt + v.vy * 0.12, v.z + sz * 4.5 + Math.sin(a) * steerLook * 1.6); look.x += Math.cos(a) * side; look.z += Math.sin(a) * side;
}
function introCam(t) { // slow drift over the rooftops, castle beyond
  const a = Math.sin(t * 0.06) * 0.42 + 0.1, wide = Math.min(1.5, Math.max(1, 1.35 / camera.aspect));
  introPos.set(Math.sin(a) * 160 * wide, 40 * wide, Math.cos(a) * 138 * wide); introLook.set(Math.sin(a) * -14, 7, -140);
}

let tock = 0;
function render(now, k, dt) {
  const redraw = !(++tock % (coarse || level > 1 ? 2 : 1)); // every frame where it can be afforded: a shadow that skips frames stutters behind its owner
  if (state === "room") rooms.room.key.shadow.needsUpdate = redraw || rooms.room.key.shadow.map === null; else sun.shadow.needsUpdate = redraw || state === "loading";
  if (state === "room") { snow.value = 0; if (rooms.room.rustic) picture.glow(0.34, 0.86); else picture.glow(0.1, 1.4); rooms.render(camera, k, dt); setFov(56, dt); applyCam(camera); picture.draw(rooms.scene, camera); return; }
  picture.glow(0.34, 0.86); wind.value = now / 1000; poseBroom(broom, k, dt, simT); snow.value = 1; if (walker.on) poseWalker(walker, broom, dt, simT); else if (broom.rider) raiseArm(broom.rider, dt); magic.update(dt, renderer.domElement.height * 0.9); glowScale.value = renderer.domElement.height; const v = broom.view;
  npcs.update(dt, simT, v.x, v.z, v.y > 4 ? 0 : v.speed); greeter.mixer?.update(dt); weather.update(dt, camera.position, state !== "intro");
  flyers(simT, dt, camera.position); const ev = town.animate(now / 1000, dt, state === "play" && !ui.modal ? broom.state : null);
  if (ev) { const s = broom.state, d = Math.hypot(s.x - ev.x, s.z - ev.z) || 1; s.vx = ((s.x - ev.x) / d) * 11; s.vz = ((s.z - ev.z) / d) * 11; audio.bump(); if (!ui.reducedMotion) shake = 0.3; ui.say(STR.hits[ev.kind], 2200); }
  town.shops.forEach((s, i) => {
    s.tag.position.y = s.tagY + Math.sin(simT * 1.6 + i) * 0.2; s.marker.scale.setScalar(s.visited ? 1 : 1 + Math.sin(simT * 3 + i) * 0.05); s.marker.material.opacity = s.visited ? 0.45 : 0.95;
    const near = Math.hypot(v.x - s.doorX, v.z - s.doorZ) < 46; if (near !== s.near) { s.near = near; s.pop ??= { k: 1 }; tween(s.pop, { k: near ? 1.22 : 1, duration: near ? 0.7 : 0.4, ease: near ? "back.out(2.6)" : "power2.out" }); } s.size ??= s.tag.scale.clone(); s.tag.scale.copy(s.size).multiplyScalar(s.pop?.k ?? 1);
    s.tag.material.opacity = state === "intro" ? (tmp.copy(s.tag.position).project(camera).y > 0.05 ? 1 : 0) : Math.min(1, Math.max(0, (Math.hypot(v.x - s.doorX, v.z - s.doorZ) - 9) / 8)); // fades as you arrive: the shop sign takes over
  });
  chase(dt);
  if (state === "intro" || state === "loading") { introCam(now / 1000); camera.position.copy(introPos); camera.lookAt(introLook); applyCam(camera); aimSunWide(true); }
  else {
    aimSunWide(false);
    if (state === "flying") {
      const e = flyK; // eased by GSAP in start()
      pos.lerpVectors(introPos, pos, e); look.lerpVectors(introLook, look, e); pos.y += Math.sin(e * Math.PI) * 9; pos.x += Math.sin(e * Math.PI) * 14; // a swoop, not a straight line
      if (flyK >= 1) { state = "play"; ui.showHUD(); if (!helped) { helped = true; ui.arrive(STR.start.title, ui.isTouch ? STR.start.touch : STR.start.keys, "", 7500); } }
    }
    camera.position.copy(pos); if (shake > 0) { shake = Math.max(0, shake - dt * 1.3); camera.position.y += Math.sin(now * 0.09) * shake * 0.5; } camera.lookAt(look); applyCam(camera);
    aimSun(v.x + Math.sin(yaw) * 20, v.z - Math.cos(yaw) * 20);
  }
  if (state === "play" && greeter.talk > 0) { tmp.set(greeter.x, 3.5, greeter.z).project(camera); ui.setBubble(tmp.z < 1 ? STR.greeterPassby[greeter.line] : null, (tmp.x * 0.5 + 0.5) * innerWidth, (-tmp.y * 0.5 + 0.5) * innerHeight); } else ui.setBubble(null);
  setFov(state === "intro" ? 42 : 52 + (turboOn ? 9 : 0) + Math.max(0, v.speed) * 0.14, dt); sky.position.copy(camera.position);
  audio.setWind(state === "play" ? Math.abs(v.speed) / FLY.max : 0); if (state === "play" && !(tock % 4)) ui.drawMinimap(v.x, v.z, v.heading);
  picture.draw(scene, camera);
}
function setFov(f0, dt) { const f = f0 + cam.fov, n = camera.fov + (f - camera.fov) * (1 - Math.exp(-(cam.fov ? 14 : 4) * dt)); if (Math.abs(n - camera.fov) > 0.002) { camera.fov = n; camera.updateProjectionMatrix(); } }
let wide = null; // the title view sees the whole village, driving only needs the street
function aimSunWide(on) {
  if (wide !== on) { wide = on; const s = on ? 160 : SHADOW, c = sun.shadow.camera; c.left = c.bottom = -s; c.right = c.top = s; c.updateProjectionMatrix(); }
  if (on) { sun.target.position.set(0, 0, -10); sun.position.copy(sunDir).multiplyScalar(190); sun.position.z -= 10; sun.target.updateMatrixWorld(); }
}

// ---------- main loop ----------
const dev = Qs.has("dev"), devEl = document.getElementById("dev"); if (dev) devEl.style.display = "block";
let last = performance.now(), acc = 0, frames = 0, ms = 0, slow = 0, fps = 0, first = 0, settled = false;
function frame(now) {
  requestAnimationFrame(frame);
  const gap = now - last; if (gap < 9 || (!dev && gap < 30 && !document.hasFocus())) return; // a 120 Hz screen gets an even 60, never a mix of the two; a window you aren't using idles
  const raw = gap / 1000, dt = Math.min(0.1, Math.max(0, raw)); last = now; acc += dt;
  while (acc >= STEP) { update(); acc -= STEP; }
  renderer.info.reset(); render(now, acc / STEP, dt);
  if (raw > 0.25 || (state !== "play" && state !== "room")) return; // hitches and the title screen don't count
  frames++; ms += raw;
  if (ms < 1) return;
  fps = Math.round(frames / ms); frames = ms = 0; slow = fps < goal * 0.83 && document.hasFocus() ? slow + 1 : 0;
  if (slow >= 2 && !settled) {
    slow = 0; first ||= fps;
    if (level === LEVELS.length - 1 && fps < first * 1.1) { level = 0; settled = true; } // fewer pixels didn't help (a battery saver's 30 fps, say): keep the sharp picture
    else if (level < LEVELS.length - 1) { level++; if (level === 2 && picture.on) { picture.drop(); } } else settled = true;
    resize();
  }
  if (dev) devEl.textContent = `${fps} fps, ${renderer.info.render.calls} calls, ${(renderer.info.render.triangles / 1000) | 0}k tris, dpr ${renderer.getPixelRatio()}`;
}
if (dev) window.__game = { scene, camera, broom, town, rooms, renderer, ui, held, edges, greeter, npcs, weather, enter, leave, goTo, teleport, walker, magic, audio, picture, cam, castSpell, mount, loopAt, AREAS, SIGHTS, start, THREE, get state() { return state; }, get fps() { return fps; }, set orbit(v) { lookYaw = v; } };

gaps.sort((a, b) => a - b); const goal = gaps[gaps.length >> 3] > 28 ? 30 : 60;
await picture.compile(scene, camera); renderer.info.autoReset = false;
{ const skip = []; scene.traverse((o) => { if (o.frustumCulled) { skip.push(o); o.frustumCulled = false; } }); render(performance.now(), 1, 0); for (const o of skip) o.frustumCulled = true; } // send the whole town to the graphics chip now, not piece by piece as it comes into view
{ rooms.enter(town.shops[0].biz); state = "room"; rooms.render(camera, 1, 0, true); await picture.compile(rooms.scene, camera); render(performance.now(), 1, 0); state = "loading"; audio.init(); } // the first room and the sound get ready behind the loading screen, not mid-game render(performance.now(), 1, 0); last = performance.now();
tick(); clearInterval(tipTimer); state = "intro"; settle({ back: 46, up: 24 }, 4.2, "power2.out"); titleIn(ui.intro);
setTimeout(() => { ld.classList.add("gone"); setTimeout(() => ld.remove(), 750); }, 350);
requestAnimationFrame(frame);
loadLocal(scene, town); // your own models, on this computer only
