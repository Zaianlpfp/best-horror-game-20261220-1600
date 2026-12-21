// audio.js — procedural WebAudio: room drone, heartbeat, whispers, stings. No assets.
'use strict';
const Audio2 = {
  ctx: null, master: null,
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      // Two detuned low oscillators through a slow filter: the house breathing.
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
      const g = this.ctx.createGain(); g.gain.value = 0.05;
      [55, 55.7, 110.4].forEach(fr => {
        const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = fr;
        o.connect(f); o.start();
      });
      f.connect(g); g.connect(this.master);
      const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lg = this.ctx.createGain(); lg.gain.value = 90;
      lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    } catch (e) { /* silent is also scary */ }
  },
  tone(freq, dur, vol, type, slideTo) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur);
  },
  noise(dur, vol, freq) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  },
  heartbeat(intensity) { // intensity 0..1 as she closes in
    this.tone(58, 0.16, 0.25 + intensity * 0.5, 'sine', 40);
    setTimeout(() => this.tone(52, 0.13, 0.15 + intensity * 0.35, 'sine', 38), 170);
  },
  step(run) { this.noise(0.09, run ? 0.10 : 0.05, 300); },
  pickup() { this.tone(660, 0.25, 0.12, 'triangle'); this.tone(990, 0.4, 0.08, 'triangle'); },
  click() { this.noise(0.04, 0.15, 2400); },
  whisper() { this.noise(0.7, 0.06, 1600); this.noise(0.5, 0.04, 2300); },
  sting() {
    this.tone(1244, 0.9, 0.16, 'sawtooth', 1175);
    this.tone(1318, 0.9, 0.14, 'sawtooth', 1244);
    this.noise(0.5, 0.12, 3000);
  },
  breaker() { this.click(); this.tone(50, 1.2, 0.3, 'square', 50); this.noise(0.3, 0.1, 120); },
  death() { this.sting(); this.tone(220, 2.2, 0.3, 'sawtooth', 36); },
};
