// Optional WebAudio: prop hum, spray hiss and small reward sounds.
// Nothing starts until the first key or click, per browser rules.
export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false, lastSpray = 0;
  function ensure() {
    if (ctx || muted) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engine = ctx.createOscillator(); engine.type = 'sawtooth'; engine.frequency.value = 62;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
    } catch { ctx = null; }
  }
  function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(knots, playing) {
      if (!ctx || !engine) return;
      engine.frequency.value = 48 + knots * 0.55;
      engineGain.gain.value = playing && !muted ? 0.035 : 0;
    },
    spray() {
      if (!ctx || muted) return;
      const now = performance.now();
      if (now - lastSpray < 140) return;
      lastSpray = now;
      const len = ctx.sampleRate * 0.12, buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2600;
      const g = ctx.createGain(); g.gain.value = 0.05;
      src.connect(f).connect(g).connect(ctx.destination); src.start();
    },
    chime(combo) { tone(660 + Math.min(combo, 8) * 60, 0.16, 'sine', 0.12); tone(990 + combo * 40, 0.2, 'sine', 0.07); },
    refill() { tone(440, 0.14, 'triangle', 0.12, 220); },
    miss() { tone(196, 0.2, 'triangle', 0.09, -60); },
    thud() { tone(82, 0.3, 'sine', 0.22, -40); },
    fanfare() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.24, 'triangle', 0.12), i * 110)); },
  };
}
