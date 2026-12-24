// DOM interface: title screen, driving HUD, project list, touch controls, cards.
import { STR } from "./strings.js";
import { ui as fx } from "./fx.js";
import { QUESTIONS, choose, describe } from "./wands.js";
import { LANES, LAKE, TARN, AREAS, SIGHTS, LOOP, loopAt, laneD } from "./land.js";

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
const ICON = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>',
  moon: '<path d="M19.5 14.2A8 8 0 1 1 9.8 4.5a6.4 6.4 0 0 0 9.7 9.7z"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.8 4.4 12 6.6l2.2-2.2M9.8 19.6l2.2-2.2 2.2 2.2"/>',
  cloud: '<path d="M7 18.5a4 4 0 0 1-.3-8 5.6 5.6 0 0 1 10.8 1.2 3.4 3.4 0 0 1-.4 6.8z"/>',
  rain: '<path d="M7 14.5a4 4 0 0 1-.3-8 5.6 5.6 0 0 1 10.8 1.2 3.4 3.4 0 0 1-.4 6.8zM8.5 18l-1 2.6M12.6 18l-1 2.6M16.7 18l-1 2.6"/>',
  sound: '<path d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5zM15.4 9a4.3 4.3 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5v5h3.4L12 18.6V5.4L7.4 9.5zM16 9.7l4.6 4.6M20.6 9.7 16 14.3"/>',
  camera: '<rect x="3" y="7" width="12.5" height="10.5" rx="2.6"/><path d="m15.5 11 5-2.8v8.2l-5-2.8z"/>',
  note: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  help: '<path d="M9 9.2a3.1 3.1 0 1 1 4.6 2.7c-1 .6-1.6 1.2-1.6 2.5"/><path d="M12 18.1v.1"/>',
  ember: '<path d="M12 3c1 3.6 5 5.4 5 10a5 5 0 0 1-10 0c0-2 1-3.200 2-4.200.3 1.700 1 2.200 1.600 2.200C11 8.500 10.500 6 12 3z"/>',
  frost: '<path d="M12 3 9 10l3 11 3-11zM5.500 9 4 14l5 6M18.500 9 20 14l-5 6"/>',
  gale: '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7a2.300 2.300 0 1 1-2.300 2.300"/>',
  way: '<path d="M4 20c4 0 3-6 7-6s3-6 7-6"/><path d="m18 3 1 2.400L21.500 6 19 7l-1 2.500L17 7l-2.500-1L17 5.400z"/>',
  up: '<path d="m6 14.5 6-6 6 6"/>',
  down: '<path d="m6 9.5 6 6 6-6"/>',
  jump: '<path d="M12 19V7M7 11.500l5-5 5 5M7 21h10"/>',
  walk: '<circle cx="13" cy="4.500" r="1.900"/><path d="m9 21 2.500-6-2-3 .8-4.500 3.200 1 2 3 2.500 1M11.500 15l3 2 1 4M10.300 7.500 7 9.500V13"/>',
  broom: '<path d="M21 3 11.500 12.500M12.500 9.500l2.500 2.500M11.200 11.200c-3 .3-5.700 2.300-8.200 6.300l4 3.500c4-2 6.300-4.500 7-7.200zM6 18.500l2.500-3M9 20l2-3.500"/>',
  boost: '<path d="M13 2.500 5 13.500h6l-1 8 8-11h-6z"/>',
  door: '<path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M3.500 21h17M14.500 12v.6"/>',
  back: '<path d="M19 12H5.5M11 6l-6 6 6 6"/>',
  out: '<path d="M8 16 16.5 7.5M9.5 7.5h7v7"/>',
  close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`;

export class UI {
  constructor() {
    this.isTouch = matchMedia("(pointer: coarse)").matches || new URLSearchParams(location.search).has("touch");
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.touch = { steer: 0, throttle: 0, brake: 0, spark: false, interact: false, mount: false, turbo: false, rise: false, sink: false };
    this.root = document.getElementById("ui");
    document.body.classList.toggle("touch", this.isTouch);
    this._intro(); this._hud(); this._room(); this._modals();
    if (this.isTouch) this._touch();
  }
  _btn(cls, parent, name, label) { const b = el("button", cls, parent); b.innerHTML = icon(name); b.title = label; b.setAttribute("aria-label", label); return b; }

  // ---------- title screen ----------
  _intro() {
    this.intro = el("section", "intro", document.body);
    const box = el("div", "intro-box", this.intro);
    el("h1", "wordmark", box, STR.name);
    el("p", "intro-sub", box, STR.subtitle);
    const row = el("div", "intro-row", box);
    this.startBtn = el("button", "btn big", row, STR.startBtn);
    this.introList = el("button", "btn big quiet", row, STR.listBtn);
  }
  hideIntro() { this.intro.classList.add("gone"); setTimeout(() => this.intro.remove(), 900); }

  // ---------- driving HUD ----------
  _hud() {
    this.hud = el("div", "hud off", this.root);
    const tl = el("div", "hud-tl", this.hud);
    el("span", "hud-name", tl, STR.name);
    this.dots = el("span", "dots", tl);
    const btns = el("div", "hud-btns", this.hud);
    this.weatherBtn = this._btn("round", btns, "sun", STR.a11y.weather);
    this.themeBtn = this._btn("round", btns, "note", STR.a11y.theme);
    this.muteBtn = this._btn("round", btns, "sound", STR.a11y.sound);
    this.camBtn = this._btn("round", btns, "camera", STR.a11y.camera);
    this.helpBtn = this._btn("round", btns, "help", STR.a11y.help);
    this.mapBtn = el("button", "map", this.hud); this.mapBtn.setAttribute("aria-label", STR.a11y.minimap); this.mapBtn.title = STR.list.title;
    this.minimap = el("canvas", "", this.mapBtn);
    this.bar = el("div", "spells off", this.root); this.spellBtns = {};
    Object.entries(STR.spells).forEach(([id, [name, what]], i) => { const b = this._btn("spell", this.bar, id, `${name}: ${what}`); if (!this.isTouch) el("i", "", b, String(i + 1)); b.addEventListener("click", () => this.onSpell?.(id)); this.spellBtns[id] = b; });
    this.toast = el("div", "toast off", this.root); this.toast.setAttribute("role", "status");
    this.banner = el("div", "banner off", document.body); this.banner.setAttribute("role", "status"); this.bnEye = el("span", "eye", this.banner); this.bnTitle = el("strong", "", this.banner); el("i", "rule", this.banner); this.bnSub = el("span", "sub", this.banner);
    this.prompt = el("button", "prompt off", this.root);
    this.bubble = el("div", "bubble off", document.body);
  }
  setSpell(id) { this._spell = id; this._main(); fx.press(this.spellBtns[id]); for (const k in this.spellBtns) this.spellBtns[k].classList.toggle("on", k === id); }
  setFoot(on) { document.body.classList.toggle("on-foot", on); if (this.mountBtn) { this._face(this.mountBtn, on ? "broom" : "walk", on ? STR.touchUI.mountOn : STR.touchUI.mount); this._face(this.riseBtn, on ? "jump" : "up", on ? STR.touchUI.jump : STR.touchUI.rise); } }
  showHUD(on = true) { this.hud.classList.toggle("off", !on); this.bar.classList.toggle("off", !on); this.touchUI?.classList.toggle("off", !on); if (on) { fx.hud([...this.hud.children]); fx.bar(this.bar); } }
  setProgress(shops) {
    this.dots.replaceChildren(...shops.map((s) => { const d = el("i", s.visited ? "on" : ""); d.style.setProperty("--c", s.biz.accent); return d; }));
    const now = shops.filter((s) => s.visited).length; if (this._n !== undefined && now > this._n) shops.forEach((s, i) => { if (s.visited) fx.pop(this.dots.children[i]); }); this._n = now;
    this.dots.title = `${shops.filter((s) => s.visited).length} of ${shops.length} visited`;
  }
  say(text, ms = 4200) { if (this.toast.textContent !== text || this.toast.classList.contains("off")) fx.toast(this.toast); this.toast.replaceChildren(); el("span", "", this.toast, text); this.toast.classList.remove("off"); clearTimeout(this._t); this._t = setTimeout(() => this.toast.classList.add("off"), ms); }
  setTheme(on) { this.themeBtn.classList.toggle("on", on); const t = on ? STR.a11y.themeOff : STR.a11y.theme; this.themeBtn.title = t; this.themeBtn.setAttribute("aria-label", t); this.themeBtn.setAttribute("aria-pressed", on); }
  arrive(title, sub = "", eye = "", ms = 4600) { // the big lettering when you reach somewhere
    this.bnEye.textContent = eye; this.bnTitle.textContent = title; this.bnSub.textContent = sub; this.banner.classList.toggle("bare", !sub); this.banner.classList.remove("off"); this.toast.classList.add("off"); fx.banner(this.banner); clearTimeout(this._b); this._b = setTimeout(() => this.banner.classList.add("off"), ms);
  }
  setMuteIcon(m) { this.muteBtn.innerHTML = icon(m ? "mute" : "sound"); }
  setWeatherIcon(n) { this.weatherBtn.innerHTML = icon(n); }
  setPrompt(text) {
    if (text === this._p) return; // only touch the DOM when it changes
    this._p = text;
    this.prompt.classList.toggle("off", !text); this.visitBtn?.classList.toggle("ready", !!text); this._main();
    if (!text) return;
    this.prompt.replaceChildren(); if (!this.isTouch) el("kbd", "", this.prompt, "E"); el("span", "", this.prompt, text); fx.prompt(this.prompt);
  }
  setBubble(text, x, y) {
    this.bubble.classList.toggle("off", !text); if (!text) return;
    if (this._said !== text) { this._said = text; this.bubble.replaceChildren(); el("b", "", this.bubble, STR.greeterName); el("span", "", this.bubble, text); }
    const half = this.bubble.offsetWidth / 2 + 12; x = Math.max(half, Math.min(innerWidth - half, x)); y = Math.max(this.bubble.offsetHeight + 70, y); // stay on screen
    this.bubble.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`;
  }

  // ---------- map: a parchment drawn once, scrolled under the car ----------
  initMinimap(shops) {
    const px = this.isTouch ? 100 : 156, c = this.minimap, K = 2, S = 1.35, OX = -340, OZ = -400 /* map corner, in world units */, off = document.createElement("canvas"), o = off.getContext("2d"), T = (x, z) => [(x - OX) * S, (z - OZ) * S];
    c.width = c.height = px * K; c.style.width = c.style.height = px + "px"; off.width = 810 * S; off.height = 600 * S;
    o.fillStyle = "#3b3d46"; o.fillRect(0, 0, off.width, off.height); o.lineJoin = o.lineCap = "round";
    const line = (pts, w, col, close) => { o.beginPath(); pts.forEach((p) => o.lineTo(...T(...p))); if (close) o.closePath(); o.strokeStyle = col; o.lineWidth = w * S; o.stroke(); };
    o.fillStyle = "#22303c"; o.strokeStyle = "#7d7a74"; o.lineWidth = 3; o.beginPath(); o.ellipse(...T(LAKE.x, LAKE.z), LAKE.rx * S, LAKE.rz * S, 0, 0, 7); o.fill(); o.stroke(); o.beginPath(); o.ellipse(...T(TARN.x, TARN.z), TARN.rx * S, TARN.rz * S, 0, 0, 7); o.fill(); o.stroke();
    o.fillStyle = "#59635c"; for (let i = 0; i < 90; i++) { const a = i * 2.4, r = Math.sqrt(i / 90), x = -198 + Math.sin(a) * r * 70, z = -86 + Math.cos(a) * r * 96; if (laneD(x, z) < 9 || Math.hypot(x - AREAS.glade.x, z - AREAS.glade.z) < 20) continue; const [u, v] = T(x, z); o.beginPath(); o.moveTo(u, v - 12); o.lineTo(u + 8, v + 7); o.lineTo(u - 8, v + 7); o.fill(); }
    const loop = Array.from({ length: 90 }, (_, i) => { const p = loopAt((i / 90) * LOOP); return [p.x, p.z]; });
    for (const [w, col] of [[14, "#7d7a74"], [11, "#c9ae78"]]) { for (const k in LANES) line(LANES[k], w * 0.75, col); line(loop, w, col, true); }
    for (const k in AREAS) { const a = AREAS[k]; o.beginPath(); o.arc(...T(a.x, a.z), a.r * S * 0.8, 0, 7); o.fillStyle = "#6b675f"; o.fill(); o.lineWidth = 3; o.strokeStyle = "#7d7a74"; o.stroke(); }
    for (const k in SIGHTS) { const [u, v] = T(SIGHTS[k].x, SIGHTS[k].z), q = k === "gloam" ? 20 : 10; o.fillStyle = "#c9c2b4"; o.beginPath(); o.moveTo(u, v - q * 1.5); o.lineTo(u + q, v + q * 0.7); o.lineTo(u - q, v + q * 0.7); o.fill(); }
    o.fillStyle = "#7d7a74"; { const [u, v] = T(0, -302); for (const [x, w, h] of [[-46, 22, 34], [-24, 48, 22], [-8, 16, 52], [20, 26, 30]]) { o.fillRect(u + x, v - h, w, h + 10); o.beginPath(); o.moveTo(u + x - 3, v - h); o.lineTo(u + x + w / 2, v - h - w * 0.9); o.lineTo(u + x + w + 3, v - h); o.fill(); } } // castle
    { const [u, v] = T(0, 152); o.lineWidth = 4; o.strokeStyle = "#7d7a74"; o.beginPath(); o.moveTo(0, v); o.lineTo(off.width, v); o.stroke(); o.setLineDash([3, 9]); o.lineWidth = 14; o.stroke(); o.setLineDash([]); }
    o.beginPath(); o.arc(...T(0, 0), 9 * S, 0, 7); o.fillStyle = "#22303c"; o.fill(); o.lineWidth = 3; o.stroke();
    this._mm = { x: c.getContext("2d"), off, T, shops, n: px * K };
  }
  drawMinimap(cx, cz, h) {
    const { x, off, T, shops, n } = this._mm, [u, v] = T(cx, cz), ox = Math.max(0, Math.min(off.width - n, u - n / 2)), oy = Math.max(0, Math.min(off.height - n, v - n / 2)); x.drawImage(off, ox, oy, n, n, 0, 0, n, n);
    for (const s of shops) { const [a, b] = T(s.doorX, s.doorZ), e = (q) => Math.max(17, Math.min(n - 17, q)); x.beginPath(); x.arc(e(a - ox), e(b - oy), 10, 0, 7); x.fillStyle = s.visited ? s.biz.accent : "#e9e4d8"; x.fill(); x.lineWidth = 5; x.strokeStyle = s.biz.accent; x.stroke(); } // off-map projects wait at the rim
    x.save(); x.translate(u - ox, v - oy); x.rotate(h); x.fillStyle = "#f0b765"; x.strokeStyle = "#e9e4d8"; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -15); x.lineTo(11, 12); x.lineTo(0, 6); x.lineTo(-11, 12); x.closePath(); x.stroke(); x.fill(); x.restore();
  }

  // ---------- touch ----------
  _touch() {
    const t = (this.touchUI = el("div", "touch-ui off", this.root)), base = el("div", "joy", t), knob = el("div", "knob", base), R = 44;
    base.setAttribute("aria-label", STR.a11y.joystick);
    let pid = null;
    const move = (e) => {
      if (e.pointerId !== pid) return;
      const r = base.getBoundingClientRect(); let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const dead = (v) => (Math.abs(v) < 0.14 ? 0 : v);
      this.touch.steer = dead(dx / R); this.touch.throttle = Math.max(0, dead(-dy / R)); this.touch.brake = Math.max(0, dead(dy / R));
    };
    base.addEventListener("pointerdown", (e) => { pid = e.pointerId; base.setPointerCapture(pid); move(e); e.preventDefault(); });
    base.addEventListener("pointermove", move);
    const end = (e) => { if (e.pointerId !== pid) return; pid = null; knob.style.transform = ""; this.touch.steer = this.touch.throttle = this.touch.brake = 0; };
    base.addEventListener("pointerup", end); base.addEventListener("pointercancel", end);
    base.append(...["n", "e", "s", "w"].map((d) => el("i", "tick " + d)));
    base.addEventListener("pointerdown", () => base.classList.add("live")); for (const n of ["pointerup", "pointercancel"]) base.addEventListener(n, () => base.classList.remove("live"));
    const col = el("div", "pads", t), T = STR.touchUI, hold = (key, cls, pic, parent = col, word = T[key]) => {
      const b = el("button", "pad " + cls, parent); this._face(b, pic, word);
      b.addEventListener("pointerdown", (e) => { this.touch[b === this.visitBtn && b.classList.contains("ready") ? "interact" : key] = true; b.setPointerCapture(e.pointerId); b.classList.add("down"); navigator.vibrate?.(8); e.preventDefault(); });
      for (const n of ["pointerup", "pointercancel"]) b.addEventListener(n, () => { this.touch[key] = false; this.touch.interact = false; b.classList.remove("down"); });
      return b;
    };
    this.visitBtn = hold("spark", "main", "ember"); const lift = el("div", "lift", col); this.riseBtn = hold("rise", "half", "up", lift); hold("sink", "half sink", "down", lift); this.mountBtn = hold("mount", "small mount", "walk"); this.turboBtn = hold("turbo", "small turbo hidden", "boost");
  }
  _face(b, pic, word) { b.innerHTML = icon(pic); el("span", "", b, word); b.setAttribute("aria-label", word); }
  _main() { if (this.visitBtn) this._face(this.visitBtn, this._p ? "door" : this._spell ?? "ember", this._p ? (document.body.classList.contains("indoors") ? STR.touchUI.ask : STR.touchUI.visit) : STR.touchUI.spark); }

  // ---------- the wandmaker's five questions ----------
  askWand(done) {
    const c = this.quiz, picks = [], Q = STR.quiz, clear = () => [...c.children].slice(1).forEach((n) => n.remove());
    const step = () => {
      clear(); const n = picks.length; if (n === QUESTIONS.length) return finish();
      el("p", "tag", c, Q.step.replace("{n}", n + 1).replace("{all}", QUESTIONS.length)); const bar = el("div", "steps", c); QUESTIONS.forEach((_, i) => el("i", i <= n ? "on" : "", bar)); el("h2", "", c, QUESTIONS[n].ask); const box = el("div", "answers", c);
      QUESTIONS[n].answers.forEach(([text], i) => { const b = el("button", "answer", box, text); b.addEventListener("click", () => { picks.push(i); step(); }); }); fx.stagger([...box.children]); box.querySelector("button").focus({ preventScroll: true });
    };
    const finish = () => {
      const w = choose(picks), d = describe(w); el("p", "tag", c, Q.made); const art = el("div", "wand-art", c); art.innerHTML = wandSvg(d, w.length); el("h2", "", c, d.title[0].toUpperCase() + d.title.slice(1)); el("p", "blurb", c, `${d.you} ${d.trait}`);
      const facts = el("div", "facts", c); for (const [k, v] of [[Q.heart, d.heart], [Q.length, d.size]]) { const f = el("div", "", facts); el("span", "tag", f, k); el("b", "", f, v); }
      const row = el("div", "links", c), take = el("button", "btn", row, Q.take), redo = el("button", "btn quiet", row, Q.restart); take.addEventListener("click", () => { this.close(); done(w); }); redo.addEventListener("click", () => { picks.length = 0; step(); }); fx.stagger([...c.children].slice(1)); take.focus({ preventScroll: true });
    };
    this.open("quiz"); step();
  }
  unlockTurbo() { this.turboBtn?.classList.remove("hidden"); }

  // ---------- inside a building ----------
  _room() {
    const r = (this.room = el("div", "room off", document.body));
    this.srBack = el("button", "pill", r); this.srBack.innerHTML = icon("back") + `<span>${STR.showroom.back}</span>`;
    this.srHint = el("div", "room-hint", r, this.isTouch ? STR.showroom.hintTouch : STR.showroom.hint);
    const c = (this.srCard = el("article", "room-card off", r));
    this.srShot = el("div", "shot", c); this.srShot.append(this.srImg = el("img")); this.srImg.alt = ""; // the project's own front page, when we have a picture
    const head = el("header", "", c); this.srName = el("h2", "", head); this.srTag = el("p", "", head);
    this.srText = el("p", "blurb", c); this.srFacts = el("dl", "", c); const acts = el("div", "acts", c); this.srVisit = el("a", "btn", acts); this.srNext = el("button", "next", acts); this.srNext.addEventListener("click", () => this.onNext?.());
  }
  showRoom(b, next) {
    this.srName.textContent = b.name; this.srTag.textContent = b.tagline; this.srText.textContent = b.blurb;
    const F = STR.card.facts, rows = b.facts ? [...Object.keys(F).map((k) => [F[k], b.facts[k]]), [STR.card.techLabel, b.tech.join(", ")]] : []; this.srFacts.replaceChildren(...rows.flatMap(([k, v]) => [el("dt", "", null, k), el("dd", "", null, v)])); this.srText.classList.toggle("hidden", !!b.facts);
    this.srShot.classList.toggle("hidden", !b.image); if (b.image) this.srImg.src = b.image; const [bg, fg] = b.sign; this.srCard.style.setProperty("--bg", bg); this.srCard.style.setProperty("--fg", fg);
    this.srNext.classList.toggle("hidden", !next); if (next) this.srNext.textContent = STR.card.next.replace("{name}", next);
    this._link(this.srVisit, b); this.room.style.setProperty("--accent", b.accent);
    this.srCard.classList.add("off"); this.srHint.classList.remove("off"); clearTimeout(this._h); this._h = setTimeout(() => this.srHint.classList.add("off"), 6000); this.room.classList.remove("off"); this.hud.classList.add("off");
    document.body.classList.add("indoors");
  }
  _link(a, b) {
    const mail = b.url?.startsWith("mailto:"); a.classList.toggle("hidden", !b.url); if (!b.url) return;
    a.href = b.url; a.innerHTML = `<span>${mail ? STR.card.contact : STR.card.visit}</span>${icon("out")}`; if (!mail) { a.target = "_blank"; a.rel = "noopener"; } else a.removeAttribute("target");
  }
  revealRoom(on) { if (on && this.srCard.classList.contains("off")) fx.card(this.srCard); this.srCard.classList.toggle("off", !on); if (on) this.srHint.classList.add("off"); }
  hideRoom() { this.room.classList.add("off"); this.hud.classList.remove("off"); document.body.classList.remove("indoors"); }

  // ---------- dialogs ----------
  _dialog(cls) {
    const w = el("div", "modal hidden", document.body), c = el("div", "sheet " + cls, w); c.setAttribute("role", "dialog"); c.setAttribute("aria-modal", "true");
    const x = this._btn("round x", c, "close", "Close"); x.addEventListener("click", () => this.close()); let began = false; w.addEventListener("pointerdown", (e) => { began = e.target === w; }); w.addEventListener("click", (e) => { if (e.target === w && began) this.close(); began = false; }); // only a tap that also started outside closes it
    c._wrap = w; return c;
  }
  _modals() {
    this.about = this._dialog("about"); this.list = this._dialog("list");
    this.quiz = this._dialog("quiz"); this.help = this._dialog("help"); el("h2", "", this.help, STR.controls.title);
    for (const [a, b] of STR.controls.rows) { const r = el("div", "row", this.help); el("span", "", r, a); el("b", "", r, b); }
    el("p", "tag", this.help, STR.controls.foot);
    this.done = this._dialog("done"); el("h2", "", this.done, STR.complete.title); el("p", "blurb", this.done, STR.complete.body);
    this.doneContact = el("a", "btn", this.done, STR.complete.contact); const k = el("button", "btn quiet", this.done, STR.complete.keep); k.addEventListener("click", () => this.close());
  }
  open(which) { this.close(true); this._open = this[which]; this._back = document.activeElement; this._open._wrap.classList.remove("hidden"); fx.sheet(this._open); this._open.querySelector("button,a")?.focus({ preventScroll: true }); }
  close(silent) { if (!this._open) return false; this._open._wrap.classList.add("hidden"); this._open = null; this._back?.blur?.(); if (!silent) this.onClose?.(); return true; }
  get modal() { return !!this._open; }
  showAbout(a) {
    const c = this.about; [...c.children].slice(1).forEach((n) => n.remove());
    el("h2", "", c, a.name); el("p", "tag", c, a.title); el("p", "blurb", c, a.bio); const r = el("div", "links", c);
    for (const l of a.links) { const x = el("a", "btn", r, l.label); x.href = l.url; if (!l.url.startsWith("mailto:")) { x.target = "_blank"; x.rel = "noopener"; } }
    this.open("about");
  }
  showList(shops, go, visit) {
    const c = this.list; [...c.children].slice(1).forEach((n) => n.remove()); el("h2", "", c, STR.list.title);
    for (const s of shops) {
      const r = el("div", "proj", c); r.style.setProperty("--accent", s.biz.accent);
      const t = el("div", "proj-t", r); el("b", "", t, s.biz.name); el("span", "", t, s.biz.tagline);
      const go_ = el("button", "btn small quiet", r, STR.list.drive); go_.addEventListener("click", () => { this.close(); go(s); });
      const a = el("a", "btn small", r); this._link(a, s.biz);
    }
    el("h2", "more", c, STR.list.places);
    for (const [k, name, what] of STR.places) {
      const r = el("div", "proj", c); r.style.setProperty("--accent", "#ffc65c"); const t = el("div", "proj-t", r); el("b", "", t, name); el("span", "", t, what);
      el("button", "btn small quiet", r, STR.list.drive).addEventListener("click", () => { this.close(); visit(k); });
    }
    this.open("list");
  }
  showComplete(url) { this.doneContact.href = url; this.open("done"); }
  confetti(n) {
    if (this.reducedMotion) return;
    const layer = el("div", "confetti-layer", document.body), C = ["#d9a94a", "#8fe3ff", "#c79bff", "#ffe7a8", "#b0405a"];
    for (let i = 0; i < n; i++) { const s = el("i", "", layer); s.style.cssText = `left:${Math.random() * 100}vw;background:${C[i % 5]};animation-duration:${1.8 + Math.random() * 1.8}s;animation-delay:${Math.random() * 0.5}s`; }
    setTimeout(() => layer.remove(), 4500);
  }
}

function wandSvg(d, len) { // a drawing of the wand you were given
  const L = 150 + (len - 9) * 40, x = 34, y = 40; let c = "";
  if (d.carve === "twist") for (let i = 0; i < 16; i++) c += `<path d="M${x + 74 + i * 7} ${y - 5} l5 10" stroke="${d.grip}" stroke-width="2"/>`;
  if (d.carve === "knots") for (let i = 0; i < 4; i++) c += `<ellipse cx="${x + 92 + i * 34}" cy="${y}" rx="8" ry="${8 - i}" fill="${d.shaft}" stroke="rgba(255,255,255,.18)"/>`;
  if (d.carve === "vine") for (let i = 0; i < 13; i++) c += `<ellipse cx="${x + 74 + i * 9}" cy="${y + (i % 2 ? 6 : -6)}" rx="5" ry="2.4" transform="rotate(${i % 2 ? 28 : -28} ${x + 74 + i * 9} ${y + (i % 2 ? 6 : -6)})" fill="${i % 3 ? d.band : "#6d7f45"}"/>`;
  if (d.carve === "rings") for (let i = 0; i < 5; i++) c += `<rect x="${x + 78 + i * 11}" y="${y - 6 + i * 0.4}" width="3" height="${12 - i * 0.8}" fill="${d.band}"/>`;
  return `<svg viewBox="0 0 400 80" fill="none" role="img" aria-label="${d.title}"><defs><radialGradient id="wg"><stop stop-color="${d.color}"/><stop offset="1" stop-color="${d.color}" stop-opacity="0"/></radialGradient></defs><circle cx="${x + 62 + L}" cy="${y}" r="26" fill="url(#wg)" class="spark"/><path d="M${x + 60} ${y - 6} L${x + 62 + L} ${y - 2} L${x + 62 + L} ${y + 2} L${x + 60} ${y + 6}z" fill="${d.shaft}"/><rect x="${x}" y="${y - 9}" width="62" height="18" rx="7" fill="${d.grip}"/><circle cx="${x + 2}" cy="${y}" r="9" fill="${d.band}"/><rect x="${x + 52}" y="${y - 10}" width="5" height="20" rx="2" fill="${d.band}"/>${c}</svg>`;
}
