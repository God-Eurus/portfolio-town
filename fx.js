// Motion design in one place. GSAP moves the camera and the 3D world, Motion springs the
// menus, Three.js adds glow and grading. Anyone who asks for less motion gets the end state.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const gsap = globalThis.gsap, spring = globalThis.Motion?.animate, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- camera: offsets added to whatever the game camera is doing ----------
export const cam = { back: 0, up: 0, side: 0, fov: 0, roll: 0 };
const REST = { back: 0, up: 0, side: 0, fov: 0, roll: 0 };
export function settle(from, duration = 1.4, ease = "power3.out") { // start displaced, glide home
  if (calm || !gsap) return Object.assign(cam, REST); gsap.killTweensOf(cam); Object.assign(cam, REST, from); gsap.to(cam, { ...REST, duration, ease });
}
export function kick(o, duration = 0.5) { // a short push, then back
  if (calm || !gsap) return; gsap.killTweensOf(cam); gsap.timeline().to(cam, { ...o, duration: duration * 0.22, ease: "power2.out" }).to(cam, { ...REST, duration: duration * 0.78, ease: "elastic.out(1,0.6)" });
}
const F = new THREE.Vector3(), R = new THREE.Vector3();
export function applyCam(camera) { // after the camera has been posed for this frame
  if (cam.back || cam.up || cam.side) { camera.getWorldDirection(F); R.crossVectors(F, camera.up).normalize(); camera.position.addScaledVector(F, -cam.back).addScaledVector(R, cam.side); camera.position.y += cam.up; }
  if (cam.roll) camera.rotateZ(cam.roll);
}
export function tween(target, vars) { if (calm || !gsap) { const { duration, ease, delay, onUpdate, onComplete, ...end } = vars; Object.assign(target, end); onUpdate?.(); onComplete?.(); return null; } return gsap.to(target, vars); }
// push in on a door, then hand over
export function approach(done) { if (calm || !gsap) return done(); gsap.killTweensOf(cam); gsap.to(cam, { back: -4.2, up: -0.9, fov: -9, duration: 0.55, ease: "power2.in" }); setTimeout(done, 240); }

// ---------- title: letters rise out of the snow ----------
export function titleIn(root) {
  if (calm || !gsap) return; const h = root.querySelector("h1"), text = h.textContent; h.setAttribute("aria-label", text); h.replaceChildren(...text.split(" ").map((w, i, all) => { const o = document.createElement("span"); o.className = "word"; o.ariaHidden = "true"; for (const c of w) { const s = document.createElement("span"); s.className = "ch"; s.textContent = c; o.append(s); } if (i < all.length - 1) o.append(" "); return o; }));
  gsap.timeline().from(h.querySelectorAll(".ch"), { yPercent: 70, opacity: 0, filter: "blur(10px)", duration: 1.1, stagger: 0.035, ease: "power4.out", clearProps: "filter" }).from(root.querySelectorAll(".intro-sub, .intro-row > *"), { y: 22, opacity: 0, duration: 0.8, stagger: 0.09, ease: "power3.out", clearProps: "all" }, 0.45);
}

// ---------- menus: springs from Motion ----------
const S = { type: "spring", stiffness: 420, damping: 30 }, SOFT = { type: "spring", stiffness: 260, damping: 26 };
const go = (el, frames, o = S) => { if (!calm && spring && el) spring(el, frames, o); };
export const ui = {
  prompt: (el) => go(el, { x: ["-50%", "-50%"], y: [18, 0], scale: [0.92, 1] }),
  toast: (el) => go(el, { x: ["-50%", "-50%"], y: [-14, 0], scale: [0.96, 1] }, SOFT),
  banner: (el) => { const [eye, title, rule, sub] = el.children; go(eye, { opacity: [0, 1], y: [10, 0] }, SOFT); go(title, { opacity: [0, 1], y: [26, 0], filter: ["blur(8px)", "blur(0px)"] }, { duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }); go(rule, { scaleX: [0, 1] }, { duration: 0.8, delay: 0.15, ease: [0.2, 0.8, 0.2, 1] }); go(sub, { opacity: [0, 1], y: [10, 0] }, { ...SOFT, delay: 0.28 }); },
  card: (el) => { go(el, { y: [34, 0], scale: [0.96, 1] }, SOFT); [...el.children].forEach((c, i) => go(c, { opacity: [0, 1], y: [12, 0] }, { ...SOFT, delay: 0.06 + i * 0.05 })); },
  sheet: (el) => { go(el, { opacity: [0, 1], y: [30, 0], scale: [0.96, 1] }, SOFT); [...el.querySelectorAll(":scope > .proj, :scope > .row")].slice(0, 12).forEach((c, i) => go(c, { opacity: [0, 1], x: [-14, 0] }, { ...SOFT, delay: 0.05 + i * 0.03 })); },
  hud: (els) => els.forEach((el, i) => go(el, { opacity: [0, 1], y: [i ? -14 : -14, 0] }, { ...SOFT, delay: i * 0.07 })),
  bar: (el) => [...el.children].forEach((c, i) => go(c, { opacity: [0, 1], y: [20, 0] }, { ...S, delay: 0.25 + i * 0.06 })),
  pop: (el) => go(el, { scale: [1, 1.9, 1] }, { duration: 0.6 }),
  stagger: (els) => els.forEach((c, i) => go(c, { opacity: [0, 1], y: [14, 0] }, { ...SOFT, delay: i * 0.06 })),
  press: (el) => go(el, { scale: [0.82, 1] }, { type: "spring", stiffness: 600, damping: 14 }),
};

// ---------- picture: glow and grading, desktop only, dropped if the machine struggles ----------
const GRADE = { uniforms: { tDiffuse: { value: null }, flash: { value: 0 }, tint: { value: new THREE.Color("#ffffff") } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float flash; uniform vec3 tint; varying vec2 v;
    void main(){ vec3 c = texture2D(tDiffuse, v).rgb; float l = dot(c, vec3(.3, .59, .11)); c = mix(c * vec3(.94, .98, 1.07), c * vec3(1.05, 1.01, .94), smoothstep(.2, .8, l)); // cool shadows, warm lights
      c = mix(c, c * c * (3. - 2. * c), .22); vec2 q = v - .5; float e = dot(q, q); c *= 1. - e * .5; c += tint * flash * (.10 + e * .5); gl_FragColor = vec4(c, 1.); }` };
export function createPicture(renderer, { on = true } = {}) {
  let composer = null, pass, bloom, grade; const flash = { v: 0 };
  if (on) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: devicePixelRatio > 1.3 ? 2 : 4 })); pass = new RenderPass(null, null); bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.34, 0.55, 0.86); grade = new ShaderPass(GRADE);
    composer.addPass(pass); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(grade);
  }
  return {
    get on() { return !!composer; },
    size(w, h, dpr) { composer?.setPixelRatio(dpr); composer?.setSize(w, h); bloom?.setSize((w * dpr) / 3, (h * dpr) / 3); }, // glow at a third of the size: softer and nine times cheaper
    compile(scene, camera) { const old = renderer.getRenderTarget(); renderer.setRenderTarget(composer?.renderTarget1 ?? null); const p = renderer.compileAsync(scene, camera); renderer.setRenderTarget(old); return p; }, // programs differ by target, so prepare the ones draw() uses
    draw(scene, camera) { if (!composer) return renderer.render(scene, camera); pass.scene = scene; pass.camera = camera; grade.uniforms.flash.value = flash.v; composer.render(); },
    flash(color, k = 0.5) { if (!composer || calm || !gsap) return; grade.uniforms.tint.value.set(color); gsap.killTweensOf(flash); flash.v = k; gsap.to(flash, { v: 0, duration: 0.55, ease: "power2.out" }); },
    glow(strength, from) { if (bloom) { bloom.strength = strength; bloom.threshold = from; } }, // pale rooms want far less than a snowy dusk
    drop() { composer?.dispose(); composer = null; },
  };
}
