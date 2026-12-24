// All sound is synthesized in WebAudio — no audio files, no credits needed.
// Mix targets: music ≈ −18 dBFS, SFX ≈ −12 dBFS, nothing near clipping.

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._musicOn = false;
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC();
    const ctx = this.ctx;

    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.13;
    this.musicBus.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.3;
    this.sfxBus.connect(this.master);

    // 1s noise buffer reused by hats / bumps / fireworks
    const len = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // --- wind: looped noise through a lowpass ---
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0; this.windLp = ctx.createBiquadFilter(); this.windLp.type = "lowpass"; this.windLp.frequency.value = 240;
    const w = ctx.createBufferSource(); w.buffer = this.noise; w.loop = true; w.connect(this.windLp); this.windLp.connect(this.windGain); this.windGain.connect(this.sfxBus); w.start();
  }

  resume() { this.ctx?.resume(); }
  suspend() { this.ctx?.suspend(); }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.linearRampToValueAtTime(m ? 0 : 0.9, this.ctx.currentTime + 0.15);
  }

  setWind(speedNorm) { // air rushing past the broom
    if (!this.ctx || Math.abs(speedNorm - (this._w ?? -1)) < 0.02) return;
    this._w = speedNorm; const t = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(Math.min(0.4, speedNorm * 0.24), t, 0.15); this.windLp.frequency.setTargetAtTime(240 + speedNorm * 900, t, 0.2);
  }

  _tone(freq, dur, { type = "sine", gain = 0.25, when = 0, slide = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.sfxBus);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  _noiseBurst(dur, { freq = 800, q = 1, gain = 0.3, when = 0, type = "bandpass" } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start(t); src.stop(t + dur + 0.05);
  }

  spark() { for (let i = 0; i < 5; i++) this._tone(1100 + i * 260, 0.35, { type: "triangle", gain: 0.1, when: i * 0.035 }); this._noiseBurst(0.3, { freq: 3800, q: 0.7, gain: 0.12 }); }
  cast(id) { // four small signatures
    if (id === "ember") { this._tone(420, 0.5, { type: "triangle", gain: 0.16, slide: 640 }); this._noiseBurst(0.35, { freq: 1500, q: 0.8, gain: 0.12 }); }
    else if (id === "frost") for (let i = 0; i < 6; i++) this._tone(1500 + i * 310 + (i % 2) * 90, 0.3, { type: "sine", gain: 0.07, when: 0.15 + i * 0.05 });
    else if (id === "gale") { this._noiseBurst(0.9, { freq: 520, q: 0.5, gain: 0.34 }); this._tone(180, 0.7, { gain: 0.1, slide: 420 }); }
    else for (const [i, f] of [587, 740, 880, 1175].entries()) this._tone(f, 0.6, { type: "triangle", gain: 0.1, when: i * 0.1 });
  }
  whoosh() { this._noiseBurst(0.7, { freq: 700, q: 0.6, gain: 0.3 }); this._tone(300, 0.7, { gain: 0.12, slide: 700 }); }

  ding() {
    this._tone(880, 0.5, { type: "triangle", gain: 0.22 });
    this._tone(1318, 0.7, { type: "triangle", gain: 0.18, when: 0.12 });
  }

  bump() { this._noiseBurst(0.12, { freq: 160, type: "lowpass", gain: 0.25 }); }

  chirp() {
    const base = 2400 + Math.random() * 1400;
    for (let i = 0; i < 2 + Math.floor(Math.random() * 2); i++)
      this._tone(base + Math.random() * 300, 0.09, { gain: 0.035, when: i * 0.13, slide: 500 });
  }

  fireworks() {
    for (let i = 0; i < 8; i++) {
      const w = i * 0.28 + Math.random() * 0.1;
      this._noiseBurst(0.45, { freq: 380 + Math.random() * 900, q: 0.8, gain: 0.22, when: w });
      for (let c = 0; c < 4; c++)
        this._noiseBurst(0.04, { freq: 2500 + Math.random() * 2500, q: 3, gain: 0.1, when: w + 0.1 + c * 0.06 });
    }
  }

  // --- "Lanterns in the Snow": an original music-box tune in D dorian, 4/4 at 92 BPM ---
  // Your own track plays on this computer only (private/music.mp3, kept out of git);
  // everyone else, and any failure to load it, gets the original tune.
  async startMusic() {
    if (!this.ctx || this._musicOn) return;
    this._musicOn = true;
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) try {
      const res = await fetch("./private/music.mp3"); if (!res.ok) throw 0;
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = await this.ctx.decodeAudioData(await res.arrayBuffer()); src.loop = true;
      g.gain.setValueAtTime(0, this.ctx.currentTime); g.gain.linearRampToValueAtTime(0.32, this.ctx.currentTime + 1.5); src.connect(g).connect(this.master); if (this._musicOn) { src.start(); this.track = src; this.trackGain = g; } return;
    } catch { /* no private track here */ }
    this._tune();
  }
  // "Lanterns in the Snow": our own piece. D minor, 92 bpm. A (plucked bells), B (a low
  // singing line), then both together, over strings, a soft choir and a slow drum, in a big stone room.
  _tune() {
    const ctx = this.ctx, beat = 60 / 92, bar = beat * 4, hz = (m) => 440 * 2 ** ((m - 69) / 12);
    if (!this.hall) { const L = ctx.sampleRate * 3.2, b = ctx.createBuffer(2, L, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < L; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / L) ** 3.2; } this.hall = ctx.createConvolver(); this.hall.buffer = b; const wet = ctx.createGain(); wet.gain.value = 0.55; this.hall.connect(wet).connect(this.musicBus); }
    const A = { chords: [[62, 65, 69], [60, 64, 67], [55, 59, 62], [57, 60, 64], [62, 65, 69], [65, 69, 72], [55, 59, 62], [62, 65, 69]], bass: [38, 36, 43, 45, 38, 41, 43, 38], tune: [
      [[0, 74], [1, 77], [2, 81], [5, 79], [6, 77]], [[0, 76], [3, 72], [4, 74], [6, 76]], [[0, 71], [1, 74], [2, 79], [6, 81]], [[0, 76], [4, 72], [5, 71], [6, 69]],
      [[0, 81], [2, 77], [3, 79], [4, 81], [7, 84]], [[0, 84], [3, 81], [4, 77], [6, 72]], [[0, 74], [2, 71], [4, 67], [5, 71], [6, 76]], [[0, 74]]] };
    const B = { chords: [[58, 62, 65], [60, 64, 67], [57, 60, 65], [62, 65, 69], [55, 58, 62], [60, 64, 67], [57, 61, 64], [57, 61, 64]], bass: [34, 36, 41, 38, 43, 36, 45, 33], tune: [
      [[0, 62], [3, 65], [4, 70]], [[0, 67], [6, 64]], [[0, 65], [3, 69], [4, 72]], [[0, 69]], [[0, 70], [3, 67], [4, 62]], [[0, 64], [4, 67], [6, 72]], [[0, 69], [4, 73]], [[0, 76], [4, 73]]] };
    const voice = (type, f, t, len, { gain, attack = 0.4, cut = 1200, q = 0.5, detune = 0, vib = 0 }) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = type; o.frequency.value = f; o.detune.value = detune; lp.type = "lowpass"; lp.frequency.value = cut; lp.Q.value = q;
      if (vib) { const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 5; vg.gain.value = vib; v.connect(vg).connect(o.detune); v.start(t); v.stop(t + len + 0.6); }
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.setValueAtTime(gain, Math.max(t + attack, t + len * 0.7)); g.gain.linearRampToValueAtTime(0, t + len + 0.5); o.connect(lp).connect(g); g.connect(this.musicBus); g.connect(this.hall); o.start(t); o.stop(t + len + 0.6);
    };
    const drum = (t, k) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(92, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.18); g.gain.setValueAtTime(k, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9); o.connect(g); g.connect(this.musicBus); g.connect(this.hall); o.start(t); o.stop(t + 1); };
    const form = ["A", "A2", "B", "AB", "rest"]; let next = ctx.currentTime + 0.1, n = 0;
    this._musicTimer = setInterval(() => {
      if (!this._musicOn) return;
      while (next < ctx.currentTime + 0.4) {
        const t = next, i = n % 8, part = form[(n >> 3) % form.length], S = part === "B" ? B : A, full = part === "AB" || part === "B";
        for (const m of S.chords[i]) { for (const d of [-7, 6]) voice("sawtooth", hz(m), t, bar, { gain: full ? 0.028 : 0.018, attack: bar * 0.3, cut: full ? 1100 : 750, detune: d }); if (full) voice("triangle", hz(m + 12), t, bar, { gain: 0.03, attack: bar * 0.4, cut: 950, q: 4, vib: 9 }); }
        voice("sine", hz(S.bass[i]), t, bar * 0.8, { gain: 0.2, attack: 0.04, cut: 500 }); if (part !== "A" && part !== "rest") { drum(t, 0.3); if (i % 2) drum(t + beat * 3, 0.16); }
        if (part === "A" || part === "A2" || part === "AB") for (const [e, m] of A.tune[i]) { this._pluck(hz(m + (part === "A2" ? 12 : 0)), t + (e * beat) / 2); }
        if (part === "B") S.tune[i].forEach(([e, m], k, L) => voice("sawtooth", hz(m), t + (e * beat) / 2, (((L[k + 1]?.[0] ?? 8) - e) * beat) / 2 - 0.1, { gain: 0.075, attack: 0.12, cut: 1500, q: 1, vib: 12 }));
        for (let e = 0; e < 8; e += part === "rest" ? 2 : 1) if (part !== "A") this._pluck(hz(S.chords[i][[0, 1, 2, 1, 2, 0, 1, 2][e]] + (e > 3 ? 12 : 0)), t + (e * beat) / 2, 0.028); // harp
        next += bar; n++;
      }
    }, 90);
  }

  _pluck(f, t, gain = 0.085) { // a struck bell: the note, plus two quiet overtones that die sooner
    const ctx = this.ctx; for (const [k, a, len] of [[1, 1, 1.7], [2.76, 0.22, 0.6], [5.4, 0.08, 0.25]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(gain * a, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); o.connect(g); g.connect(this.musicBus); if (this.hall) g.connect(this.hall); o.start(t); o.stop(t + len + 0.05); }
  }

  restMusic(on) { // fade the town's tune out while the visitor listens to something else
    if (this.ctx) this.musicBus.gain.setTargetAtTime(on ? 0 : 0.13, this.ctx.currentTime, 0.4);
    if (this.trackGain) this.trackGain.gain.setTargetAtTime(on ? 0 : 0.32, this.ctx.currentTime, 0.4);
  }
  stopMusic() {
    this._musicOn = false; this.track?.stop(); this.track = null;
    clearInterval(this._musicTimer);
  }

  // looping rain ambience (filtered noise)
  startRain() {
    if (!this.ctx || this._rainSrc) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 420;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.12, ctx.currentTime + 1.6);
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.sfxBus);
    src.start();
    this._rainSrc = src; this._rainGain = g;
  }
  stopRain() {
    if (!this._rainSrc) return;
    const t = this.ctx.currentTime;
    try { this._rainGain.gain.linearRampToValueAtTime(0.0001, t + 1.2); this._rainSrc.stop(t + 1.3); } catch (e) { /* already stopped */ }
    this._rainSrc = null; this._rainGain = null;
  }
}
