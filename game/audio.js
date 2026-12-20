// Procedural WebAudio: a low house-drone, a heartbeat that follows the
// Watcher's distance, pickup chimes, footsteps, and a sting when it is seen.
// Everything is synthesized; the game ships no audio files and no network.
'use strict';

const HouseAudio = (() => {
  let ctx = null, master = null, droneGain = null;
  let lastBeatAt = 0, lastStepAt = 0;

  function startHouseDrone() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    droneGain = ctx.createGain(); droneGain.gain.value = 0.05; droneGain.connect(master);
    // Two detuned low oscillators through a slow-breathing filter: the house.
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 220; filter.connect(droneGain);
    for (const freq of [55, 55.7, 110.4]) {
      const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
      osc.connect(filter); osc.start();
    }
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 70;
    lfo.connect(lfoGain); lfoGain.connect(filter.frequency); lfo.start();
    // Rain against the windows: filtered noise, barely there.
    const noise = makeNoiseBuffer();
    const rain = ctx.createBufferSource(); rain.buffer = noise; rain.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass'; rainFilter.frequency.value = 1800; rainFilter.Q.value = 0.4;
    const rainGain = ctx.createGain(); rainGain.gain.value = 0.012;
    rain.connect(rainFilter); rainFilter.connect(rainGain); rainGain.connect(master);
    rain.start();
  }

  function makeNoiseBuffer() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function tone(freq, seconds, type, volume, slideTo) {
    if (!ctx) return;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain); gain.connect(master);
    osc.start(); osc.stop(ctx.currentTime + seconds + 0.02);
  }

  function playPickupChime() { tone(880, 0.35, 'sine', 0.12); tone(1318, 0.5, 'sine', 0.08); }
  function playBatteryClick() { tone(340, 0.09, 'square', 0.05, 210); tone(660, 0.16, 'sine', 0.07); }
  function playLanternToggle(on) { tone(on ? 520 : 300, 0.12, 'triangle', 0.08, on ? 760 : 180); }
  function playBreakerClunk() { tone(90, 0.4, 'square', 0.16, 45); tone(1200, 0.25, 'sine', 0.05); }
  function playWatcherSting() {
    tone(1244, 0.7, 'sawtooth', 0.045, 1174); tone(1318, 0.7, 'sawtooth', 0.04, 1244);
    tone(62, 0.9, 'sine', 0.22, 40);
  }
  function playHurtThud() { tone(70, 0.45, 'sine', 0.3, 38); tone(220, 0.2, 'triangle', 0.1, 110); }
  function playEscapeChord() {
    for (const [f, d] of [[392, 0], [523, 0.18], [659, 0.36], [784, 0.54]]) {
      setTimeout(() => tone(f, 1.6, 'sine', 0.1), d * 1000);
    }
  }

  // Heartbeat tempo is the proximity warning: calm far away, frantic close.
  function updateHeartbeat(watcherDistance, nowMs) {
    if (!ctx || watcherDistance > 460) return;
    const closeness = 1 - watcherDistance / 460;
    const interval = 1150 - closeness * 780;
    if (nowMs - lastBeatAt < interval) return;
    lastBeatAt = nowMs;
    tone(58, 0.16, 'sine', 0.16 + closeness * 0.22, 44);
    setTimeout(() => tone(52, 0.13, 'sine', 0.1 + closeness * 0.14, 40), 170);
    if (droneGain) droneGain.gain.value = 0.05 + closeness * 0.05;
  }

  function playFootstep(sprinting, nowMs) {
    if (!ctx || nowMs - lastStepAt < (sprinting ? 260 : 380)) return;
    lastStepAt = nowMs;
    const src = ctx.createBufferSource(); src.buffer = makeNoiseBuffer();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = sprinting ? 700 : 420;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(sprinting ? 0.07 : 0.04, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(); src.stop(ctx.currentTime + 0.1);
  }

  return { startHouseDrone, playPickupChime, playBatteryClick, playLanternToggle,
           playBreakerClunk, playWatcherSting, playHurtThud, playEscapeChord,
           updateHeartbeat, playFootstep };
})();
