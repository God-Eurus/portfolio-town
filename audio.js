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

    // --- engine: two detuned oscillators through a lowpass ---
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    this.engineGain.connect(lp);
    lp.connect(this.sfxBus);
    this.engOsc = [ctx.createOscillator(), ctx.createOscillator()];
    this.engOsc[0].type = "sawtooth";
    this.engOsc[1].type = "triangle";
    this.engOsc[1].detune.value = 14;
    for (const o of this.engOsc) { o.frequency.value = 55; o.connect(this.engineGain); o.start(); }
  }

  resume() { this.ctx?.resume(); }
  suspend() { this.ctx?.suspend(); }

  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.linearRampToValueAtTime(m ? 0 : 0.9, this.ctx.currentTime + 0.15);
  }

  setEngine(throttle, speedNorm) {
    if (!this.ctx) return;
    const f = 52 + speedNorm * 175 + throttle * 25;
    const g = Math.min(0.16, throttle * 0.07 + speedNorm * 0.07);
    const t = this.ctx.currentTime;
    for (const o of this.engOsc) o.frequency.linearRampToValueAtTime(f, t + 0.08);
    this.engineGain.gain.linearRampToValueAtTime(g, t + 0.08);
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

  horn() {
    for (const w of [0, 0.16]) {
      this._tone(587, 0.14, { type: "square", gain: 0.12, when: w });
      this._tone(740, 0.14, { type: "square", gain: 0.12, when: w });
    }
  }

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

  // --- lofi loop: Fmaj7 → Am7 → Dm7 → Cmaj7 at 76 BPM ---
  startMusic() {
    if (!this.ctx || this._musicOn) return;
    this._musicOn = true;
    const ctx = this.ctx;
    const beat = 60 / 76, bar = beat * 4;
    const chords = [
      [349.23, 440.0, 523.25, 659.25],
      [220.0, 261.63, 329.63, 392.0],
      [293.66, 349.23, 440.0, 523.25],
      [261.63, 329.63, 392.0, 493.88],
    ];
    const bass = [87.31, 110.0, 73.42, 65.41];
    const penta = [523.25, 587.33, 659.25, 783.99, 880.0];
    let nextBar = ctx.currentTime + 0.1;
    let barN = 0;

    const padTone = (f, t) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = "triangle"; o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 8;
      lp.type = "lowpass"; lp.frequency.value = 900;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.085, t + bar * 0.3);
      g.gain.linearRampToValueAtTime(0.05, t + bar * 0.8);
      g.gain.linearRampToValueAtTime(0, t + bar * 1.02);
      o.connect(lp); lp.connect(g); g.connect(this.musicBus);
      o.start(t); o.stop(t + bar * 1.1);
    };
    const bassTone = (f, t, dur) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.musicBus);
      o.start(t); o.stop(t + dur + 0.05);
    };
    const kick = (t) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine";
      o.frequency.setValueAtTime(115, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.1);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      o.connect(g); g.connect(this.musicBus);
      o.start(t); o.stop(t + 0.16);
    };
    const hat = (t, v) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass"; hp.frequency.value = 6500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(hp); hp.connect(g); g.connect(this.musicBus);
      src.start(t); src.stop(t + 0.06);
    };

    this._musicTimer = setInterval(() => {
      if (!this._musicOn) return;
      while (nextBar < ctx.currentTime + 0.35) {
        const t = nextBar, ci = barN % 4;
        for (const f of chords[ci]) padTone(f, t);
        bassTone(bass[ci], t, beat * 1.4);
        bassTone(bass[ci], t + beat * 2.5, beat * 0.9);
        kick(t); kick(t + beat * 2);
        for (let e = 0; e < 8; e++) hat(t + e * beat * 0.5, e % 2 ? 0.035 : 0.07);
        if (Math.random() < 0.45)
          this._pluck(penta[Math.floor(Math.random() * penta.length)], t + beat * (1 + Math.floor(Math.random() * 3)) );
        nextBar += bar;
        barN++;
      }
    }, 90);
  }

  _pluck(f, t) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + 0.55);
  }

  stopMusic() {
    this._musicOn = false;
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
