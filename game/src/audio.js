// Tiny WebAudio synth: created on first user gesture; M toggles mute.
export function createAudio() {
  let ac = null, master = null, amb = null, muted = false;
  const A = {};
  A.unlock = () => {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ac = new Ctx();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ac.destination);
    startAmbience();
  };
  A.toggleMute = () => { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : 0.5, ac.currentTime, 0.05); return muted; };
  A.muted = () => muted;

  function tone(freq, dur, type = 'sine', vol = 0.3, when = 0, slide = 0) {
    if (!ac) return;
    const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol = 0.3, f = 1200, q = 1, when = 0, type = 'bandpass') {
    if (!ac) return;
    const t = ac.currentTime + when, len = Math.floor(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = vol;
    s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
  }

  const SFX = {
    select: () => tone(880, 0.07, 'square', 0.08),
    blip: () => tone(660, 0.05, 'square', 0.06),
    step: () => noise(0.06, 0.12, 500, 2),
    swing: () => { noise(0.18, 0.35, 2400, 0.8); tone(220, 0.12, 'triangle', 0.08, 0, 0.5); },
    bow: () => { tone(190, 0.22, 'triangle', 0.22, 0, 0.6); noise(0.1, 0.12, 4000, 2); },
    spell: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'sine', 0.12, i * 0.05)); noise(0.4, 0.12, 900, 0.7); },
    heal: () => [523, 659, 784, 988, 1175].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, i * 0.07)),
    hit: () => { noise(0.12, 0.4, 800, 1); tone(120, 0.12, 'square', 0.12, 0, 0.5); },
    crit: () => { noise(0.2, 0.55, 1400, 0.8); tone(90, 0.25, 'sawtooth', 0.2, 0, 0.4); },
    miss: () => noise(0.15, 0.18, 3200, 3),
    ward: () => tone(1320, 0.3, 'sine', 0.15, 0, 0.6),
    thud: () => { tone(70, 0.45, 'sine', 0.5, 0, 0.5); noise(0.3, 0.3, 200, 1, 0, 'lowpass'); },
    horn: () => { tone(196, 0.7, 'sawtooth', 0.09); tone(294, 0.7, 'sawtooth', 0.06, 0.05); },
    fanfare: () => [392, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i === 6 ? 0.9 : 0.2, 'square', 0.1, i * 0.13)),
  };
  A.play = (n) => { if (ac && !muted && SFX[n]) SFX[n](); };

  function startAmbience() {
    // wind: looping filtered noise with a slow LFO on the filter
    const len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; d[i] = last * 6; }
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 500;
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.08; lg.gain.value = 300;
    lfo.connect(lg); lg.connect(fl.frequency);
    const g = ac.createGain(); g.gain.value = 0.08;
    src.connect(fl); fl.connect(g); g.connect(master); src.start(); lfo.start();
    amb = setInterval(() => {
      if (muted || Math.random() < 0.55) return;
      const base = 2200 + Math.random() * 1500;
      for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(base * (1 + Math.random() * 0.1), 0.09, 'sine', 0.025, i * 0.12, 1.3);
    }, 2600);
  }
  return A;
}
