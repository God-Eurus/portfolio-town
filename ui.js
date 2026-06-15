// DOM interface layer: intro, HUD, minimap, touch controls, info cards, confetti.
import { STR } from "./strings.js";
import { WORLD, PALETTE } from "./config.js";

function el(tag, cls, parent, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}

export class UI {
  constructor() {
    this.isTouch =
      matchMedia("(pointer: coarse)").matches ||
      navigator.maxTouchPoints > 0 ||
      new URLSearchParams(location.search).has("touch");
    this.reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.touch = { steer: 0, throttle: 0, brake: 0, honk: false, interact: false, turbo: false };
    this.root = document.getElementById("ui");
    this._buildIntro();
    this._buildHUD();
    if (this.isTouch) this._buildTouch();
    this._buildModals();
    this.confettiLayer = el("div", "confetti-layer", document.body);
  }

  // ---------- intro ----------
  _buildIntro() {
    this.intro = el("div", "intro", document.body);
    const top = el("div", "intro-top", this.intro);
    el("h1", "intro-title", top, STR.title);
    el("p", "intro-sub", top, STR.subtitle);
    const bottom = el("div", "intro-bottom", this.intro);
    this.startBtn = el("button", "btn btn-start", bottom, STR.startBtn + " 🚗");
    el("p", "intro-hint", bottom, this.isTouch ? STR.controls.touch : `${STR.controls.drive}: ${STR.controls.driveKeys} · ${STR.controls.interact}: ${STR.controls.interactKeys} · ${STR.controls.honk}: ${STR.controls.honkKeys}`);
    this.bubble = el("div", "bubble hidden", document.body);
  }

  onStart(fn) {
    this.startBtn.addEventListener("click", fn, { once: true });
  }
  hideIntro() {
    this.intro.classList.add("gone");
    setTimeout(() => this.intro.remove(), 900);
  }
  setBubble(text, x, y, show) {
    if (!show) { this.bubble.classList.add("hidden"); return; }
    this.bubble.textContent = text;
    this.bubble.classList.remove("hidden");
    this.bubble.style.left = x + "px";
    this.bubble.style.top = y + "px";
  }

  // ---------- HUD ----------
  _buildHUD() {
    this.hud = el("div", "hud hidden", this.root);

    const prog = el("div", "chip progress-chip", this.hud);
    el("span", "", prog, "🚗");
    this.progText = el("span", "", prog, "");
    this.progBar = el("div", "prog-bar", prog);
    this.progFill = el("div", "prog-fill", this.progBar);
    this.turboTag = el("div", "chip turbo-tag hidden", this.hud, "⚡ " + STR.hud.turbo);

    const right = el("div", "hud-right", this.hud);
    this.minimap = el("canvas", "minimap", right);
    this.minimap.setAttribute("aria-label", STR.a11y.minimap);
    const btns = el("div", "hud-btns", right);
    this.weatherBtn = el("button", "round-btn", btns, "☀️");
    this.weatherBtn.title = "Weather";
    this.muteBtn = el("button", "round-btn", btns, "🔊");
    this.camBtn = el("button", "round-btn", btns, "🎥");
    this.helpBtn = el("button", "round-btn", btns, "❓");

    this.prompt = el("div", "chip prompt hidden", this.root);
    this._mm = null;
  }

  setProgress(n, total) {
    this.progText.textContent = STR.hud.progress.replace("{n}", n).replace("{total}", total);
    this.progFill.style.width = (n / total) * 100 + "%";
  }
  showTurbo() { this.turboTag.classList.remove("hidden"); }
  showHUD() { this.hud.classList.remove("hidden"); }
  setMuteIcon(m) { this.muteBtn.textContent = m ? "🔇" : "🔊"; }
  setWeatherIcon(icon) { this.weatherBtn.textContent = icon; }

  showPrompt(text) {
    this.prompt.innerHTML = this.isTouch ? text : `<b class="key">${STR.prompt.keyHintDesktop}</b> ${text}`;
    this.prompt.classList.remove("hidden");
    if (this.visitBtn) this.visitBtn.classList.add("pulse");
  }
  hidePrompt() {
    this.prompt.classList.add("hidden");
    if (this.visitBtn) this.visitBtn.classList.remove("pulse");
  }

  // ---------- minimap ----------
  initMinimap() {
    const px = this.isTouch ? 108 : 136;
    const c = this.minimap;
    c.width = c.height = px * 2;
    c.style.width = c.style.height = px + "px";
    const x = c.getContext("2d");
    const off = document.createElement("canvas");
    off.width = off.height = px * 2;
    const o = off.getContext("2d");
    const S = (px * 2) / 360; // world units → px
    const T = (wx) => px + wx * S;
    o.fillStyle = "#cfe6c2";
    o.beginPath(); o.arc(px, px, px, 0, 7); o.fill();
    o.strokeStyle = "#6f7480";
    o.lineWidth = WORLD.roadHalf * 2 * S;
    const R = WORLD.ringRadius;
    o.strokeRect(T(-R), T(-R), 2 * R * S, 2 * R * S);
    o.beginPath(); o.moveTo(T(0), T(-R)); o.lineTo(T(0), T(R));
    o.moveTo(T(-R), T(0)); o.lineTo(T(R), T(0)); o.stroke();
    o.fillStyle = "#e8dfca";
    o.beginPath(); o.arc(px, px, WORLD.plazaRadius * S, 0, 7); o.fill();
    this._mm = { x, off, px, S, T };
  }

  updateMinimap(carX, carZ, heading, shops) {
    if (!this._mm) return;
    const { x, off, px, S, T } = this._mm;
    x.clearRect(0, 0, px * 2, px * 2);
    x.drawImage(off, 0, 0);
    for (const s of shops) {
      x.beginPath();
      x.arc(T(s.doorX), T(s.doorZ), 7, 0, 7);
      x.fillStyle = s.visited ? s.biz.accent : "#ffffff";
      x.fill();
      x.lineWidth = 3;
      x.strokeStyle = s.biz.accent;
      x.stroke();
    }
    x.save();
    x.translate(T(carX), T(carZ));
    x.rotate(heading);
    x.fillStyle = "#ff5a4e";
    x.beginPath();
    x.moveTo(0, -9); x.lineTo(6, 7); x.lineTo(-6, 7);
    x.closePath(); x.fill();
    x.restore();
  }

  // ---------- touch controls ----------
  _buildTouch() {
    const zone = el("div", "joy-zone", this.root);
    const base = el("div", "joy-base", zone);
    const knob = el("div", "joy-knob", base);
    base.setAttribute("aria-label", STR.a11y.joystick);
    const R = 46;
    let pid = null;
    const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px, ${dy}px)`; };
    base.addEventListener("pointerdown", (e) => {
      pid = e.pointerId;
      base.setPointerCapture(pid);
      e.preventDefault();
    });
    base.addEventListener("pointermove", (e) => {
      if (e.pointerId !== pid) return;
      const r = base.getBoundingClientRect();
      let dx = e.clientX - (r.left + r.width / 2);
      let dy = e.clientY - (r.top + r.height / 2);
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
      setKnob(dx, dy);
      this.touch.steer = dx / R;
      const fwd = -dy / R;
      this.touch.throttle = Math.max(0, fwd);
      this.touch.brake = Math.max(0, -fwd);
    });
    const reset = (e) => {
      if (e.pointerId !== pid) return;
      pid = null;
      setKnob(0, 0);
      this.touch.steer = this.touch.throttle = this.touch.brake = 0;
    };
    base.addEventListener("pointerup", reset);
    base.addEventListener("pointercancel", reset);

    const cluster = el("div", "touch-btns", this.root);
    this.visitBtn = el("button", "fat-btn visit-btn", cluster, STR.touchUI.visit);
    const honkBtn = el("button", "fat-btn", cluster, STR.touchUI.honk);
    this.turboBtn = el("button", "fat-btn turbo-btn hidden", cluster, STR.touchUI.turbo);
    const hold = (btn, key) => {
      btn.addEventListener("pointerdown", (e) => { this.touch[key] = true; btn.setPointerCapture(e.pointerId); e.preventDefault(); });
      const off = () => { this.touch[key] = false; };
      btn.addEventListener("pointerup", off);
      btn.addEventListener("pointercancel", off);
    };
    hold(honkBtn, "honk");
    hold(this.visitBtn, "interact");
    hold(this.turboBtn, "turbo");
  }
  showTurboBtn() { this.turboBtn?.classList.remove("hidden"); }

  // ---------- modals ----------
  _buildModals() {
    // business / about card
    this.cardWrap = el("div", "modal hidden", document.body);
    const card = el("div", "card", this.cardWrap);
    this.cardBanner = el("img", "card-banner hidden", card);
    this.cardBanner.alt = "";
    this.cardBanner.loading = "lazy";
    this.cardBanner.onerror = () => this.cardBanner.classList.add("hidden");
    const head = el("div", "card-head", card);
    this.cardIcon = el("div", "card-icon", head, "🏪");
    const ht = el("div", "", head);
    this.cardName = el("h2", "card-name", ht, "");
    this.cardTag = el("p", "card-tag", ht, "");
    this.cardBadge = el("span", "visited-badge hidden", head, STR.card.visitedBadge);
    this.cardBlurb = el("p", "card-blurb", card, "");
    this.cardTechWrap = el("div", "card-tech", card);
    this.cardLinks = el("div", "card-links", card);
    this.cardClose = el("button", "btn btn-ghost", card, STR.card.close);

    // help
    this.helpWrap = el("div", "modal hidden", document.body);
    const help = el("div", "card", this.helpWrap);
    el("h2", "card-name", help, STR.controls.title);
    const rows = [
      [STR.controls.drive, STR.controls.driveKeys],
      [STR.controls.brake, STR.controls.brakeKeys],
      [STR.controls.handbrake, STR.controls.handbrakeKeys],
      [STR.controls.interact, STR.controls.interactKeys],
      [STR.controls.honk, STR.controls.honkKeys],
      [STR.controls.camera, STR.controls.cameraKeys],
      [STR.controls.mute, STR.controls.muteKeys],
      [STR.controls.turbo, STR.controls.turboKeys],
    ];
    const table = el("div", "help-rows", help);
    for (const [a, b] of rows) {
      const r = el("div", "help-row", table);
      el("span", "", r, a);
      el("b", "", r, b);
    }
    el("p", "card-tag", help, STR.controls.gamepad);
    el("p", "card-tag", help, STR.controls.touch);
    this.helpClose = el("button", "btn", help, STR.controls.closeBtn);

    // completion
    this.doneWrap = el("div", "modal hidden", document.body);
    const done = el("div", "card done-card", this.doneWrap);
    el("h2", "card-name", done, STR.complete.title);
    el("p", "card-blurb", done, STR.complete.body);
    this.doneContact = el("a", "btn", done, STR.complete.contact);
    this.doneClose = el("button", "btn btn-ghost", done, STR.complete.keep);

    // showroom ("enter the building") — a transparent overlay over the 3D interior
    this.showroomEl = el("div", "showroom hidden", document.body);
    this.srBack = el("button", "sr-back", this.showroomEl, "← " + STR.showroom.back);
    this.srSpeech = el("div", "sr-speech", this.showroomEl);
    el("div", "sr-speech-name", this.srSpeech, STR.greeterName);
    this.srSpeechText = el("p", "sr-speech-text", this.srSpeech, "");
    const bar = el("div", "sr-bar", this.showroomEl);
    this.srIcon = el("div", "sr-icon", bar, "");
    const srInfo = el("div", "sr-info", bar);
    this.srName = el("h2", "sr-name", srInfo, "");
    this.srTag = el("p", "sr-tag", srInfo, "");
    this.srTech = el("div", "sr-tech", bar);
    this.srVisit = el("a", "btn sr-visit", bar, "");
    this.srVisit.target = "_blank";
    this.srVisit.rel = "noopener";
  }

  showShowroom(data) {
    document.body.classList.add("in-showroom");
    this.srIcon.textContent = data.icon;
    this.srIcon.style.background = data.accent + "26";
    this.srIcon.style.borderColor = data.accent;
    this.srName.textContent = data.name;
    this.srTag.textContent = data.tagline;
    this.srSpeechText.textContent = data.blurb;
    this.srTech.innerHTML = "";
    for (const t of data.tech || []) el("span", "tech-chip", this.srTech, t);
    if (data.url) {
      this.srVisit.href = data.url;
      this.srVisit.textContent = STR.card.visit + " ↗";
      this.srVisit.style.background = data.accent;
      this.srVisit.classList.remove("hidden");
    } else {
      this.srVisit.classList.add("hidden");
    }
    this.showroomEl.classList.remove("hidden");
    this.srSpeech.classList.remove("show");
    void this.srSpeech.offsetWidth; // restart the slide-in animation
    this.srSpeech.classList.add("show");
  }
  hideShowroom() {
    document.body.classList.remove("in-showroom");
    this.showroomEl.classList.add("hidden");
  }
  get showroomOpen() { return !this.showroomEl.classList.contains("hidden"); }

  showCard(data) {
    if (data.image) {
      this.cardBanner.src = data.image;
      this.cardBanner.style.background = data.accent + "22";
      this.cardBanner.classList.remove("hidden");
    } else {
      this.cardBanner.classList.add("hidden");
      this.cardBanner.removeAttribute("src");
    }
    this.cardIcon.textContent = data.icon;
    this.cardIcon.style.background = data.accent + "22";
    this.cardIcon.style.borderColor = data.accent;
    this.cardName.textContent = data.name;
    this.cardTag.textContent = data.tagline;
    this.cardBlurb.textContent = data.blurb;
    this.cardBadge.classList.toggle("hidden", !data.visited);
    this.cardTechWrap.innerHTML = "";
    if (data.tech?.length) {
      el("span", "tech-label", this.cardTechWrap, STR.card.techLabel + ":");
      for (const t of data.tech) el("span", "tech-chip", this.cardTechWrap, t);
    }
    this.cardLinks.innerHTML = "";
    if (data.links?.length) {
      for (const l of data.links) {
        const a = el("a", "btn", this.cardLinks, l.label + " ↗");
        a.href = l.url;
        a.target = "_blank";
        a.rel = "noopener";
      }
    } else {
      el("p", "card-tag", this.cardLinks, STR.card.comingSoon);
    }
    this.cardWrap.classList.remove("hidden");
  }
  hideCard() { this.cardWrap.classList.add("hidden"); }
  get cardOpen() { return !this.cardWrap.classList.contains("hidden"); }

  toggleHelp(force) {
    this.helpWrap.classList.toggle("hidden", force);
  }
  get helpOpen() { return !this.helpWrap.classList.contains("hidden"); }

  showComplete(contactUrl) {
    this.doneContact.href = contactUrl;
    this.doneWrap.classList.remove("hidden");
  }
  hideComplete() { this.doneWrap.classList.add("hidden"); }
  get completeOpen() { return !this.doneWrap.classList.contains("hidden"); }

  confetti(n, accents) {
    if (this.reducedMotion) return;
    const colors = accents || [PALETTE.car, "#7cc7c0", "#f6b56e", "#9aa8f5", "#8fd49b", "#f3df8f"];
    for (let i = 0; i < n; i++) {
      const s = el("span", "confetti", this.confettiLayer);
      s.style.left = Math.random() * 100 + "vw";
      s.style.background = colors[i % colors.length];
      s.style.animationDuration = 1.6 + Math.random() * 1.8 + "s";
      s.style.animationDelay = Math.random() * 0.5 + "s";
      s.style.transform = `rotate(${Math.random() * 360}deg)`;
      s.addEventListener("animationend", () => s.remove());
    }
  }
}
