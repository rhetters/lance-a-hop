// All sound is synthesised with Web Audio: no audio files to load or license.
export function createAudio() {
  let ctx = null, master = null, sfxBus = null, musicBus = null;
  let sfxVol = 0.8, musicVol = 0.45, musicOn = false, musicTimer = null, nextNoteTime = 0, step = 0;
  let chargeOsc = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(comp);
    musicBus = ctx.createGain(); musicBus.gain.value = musicVol * 0.5; musicBus.connect(comp);
    return ctx;
  }
  function unlock() {
    const c = ensure(); if (!c) return;
    if (c.state === 'suspended') c.resume();
    // iOS: play a silent buffer inside the gesture
    const b = c.createBuffer(1, 1, 22050); const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0);
  }
  const now = () => ctx.currentTime;

  function tone({ type = 'sine', f = 440, f2 = null, t = 0, dur = 0.2, vol = 0.3, attack = 0.005, bus = sfxBus, filter = null, q = 1 }) {
    if (!ctx) return;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; const st = now() + t;
    o.frequency.setValueAtTime(f, st);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, st + dur);
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(vol, st + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    let node = o;
    if (filter) { const fl = ctx.createBiquadFilter(); fl.type = filter.type || 'lowpass'; fl.frequency.value = filter.f; fl.Q.value = q; o.connect(fl); node = fl; }
    node.connect(g); g.connect(bus);
    o.start(st); o.stop(st + dur + 0.05);
  }
  function noise({ t = 0, dur = 0.2, vol = 0.2, f = 1200, type = 'bandpass', q = 1 }) {
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ctx.createBufferSource(); s.buffer = buf;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(fl); fl.connect(g); g.connect(sfxBus);
    s.start(now() + t);
  }
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function brass(n, t, dur, vol = 0.12) {
    for (const det of [-6, 0, 7]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = det;
      const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 2;
      const g = ctx.createGain(); const st = now() + t;
      fl.frequency.setValueAtTime(400, st); fl.frequency.linearRampToValueAtTime(2600, st + 0.06); fl.frequency.linearRampToValueAtTime(1500, st + dur);
      g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(vol, st + 0.03);
      g.gain.setValueAtTime(vol, st + dur - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, st + dur + 0.08);
      o.connect(fl); fl.connect(g); g.connect(sfxBus); o.start(st); o.stop(st + dur + 0.1);
    }
  }

  const api = {
    unlock,
    setVolumes(sfx, music) {
      sfxVol = sfx; musicVol = music;
      if (sfxBus) sfxBus.gain.value = sfxVol;
      if (musicBus) musicBus.gain.value = musicVol * 0.5;
    },
    chargeStart() {
      if (!ensure()) return;
      api.chargeStop();
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(180, now()); o.frequency.linearRampToValueAtTime(720, now() + 1.2);
      g.gain.setValueAtTime(0.0001, now()); g.gain.exponentialRampToValueAtTime(0.07, now() + 0.05);
      const lfo = ctx.createOscillator(); const lg = ctx.createGain(); lfo.frequency.value = 9; lg.gain.value = 12; lfo.connect(lg); lg.connect(o.frequency); lfo.start();
      o.connect(g); g.connect(sfxBus); o.start();
      chargeOsc = { o, g, lfo };
    },
    chargeStop() {
      if (!chargeOsc || !ctx) return;
      const { o, g, lfo } = chargeOsc; chargeOsc = null;
      g.gain.cancelScheduledValues(now()); g.gain.setValueAtTime(g.gain.value, now()); g.gain.exponentialRampToValueAtTime(0.0001, now() + 0.05);
      o.stop(now() + 0.08); lfo.stop(now() + 0.08);
    },
    jump() { tone({ type: 'sine', f: 320, f2: 760, dur: 0.18, vol: 0.18 }); noise({ dur: 0.18, vol: 0.08, f: 2500, q: 0.7 }); },
    land() { tone({ type: 'sine', f: 160, f2: 70, dur: 0.16, vol: 0.35 }); noise({ dur: 0.08, vol: 0.12, f: 500, type: 'lowpass' }); },
    perfect(streak = 1) {
      const base = 72 + Math.min(12, (streak - 1) * 2);
      [0, 4, 7, 12].forEach((iv, i) => tone({ type: 'triangle', f: midi(base + iv), t: i * 0.055, dur: 0.35, vol: 0.13 }));
      tone({ type: 'sine', f: midi(base + 24), t: 0.2, dur: 0.5, vol: 0.06 });
    },
    pickup(mat) {
      if (mat === 'wood') { tone({ type: 'triangle', f: 880, dur: 0.07, vol: 0.25 }); tone({ type: 'triangle', f: 620, t: 0.07, dur: 0.1, vol: 0.22 }); }
      else if (mat === 'stone') { noise({ dur: 0.06, vol: 0.35, f: 1800, q: 3 }); noise({ t: 0.07, dur: 0.07, vol: 0.3, f: 1300, q: 3 }); }
      else { tone({ type: 'sine', f: 1568, dur: 0.4, vol: 0.14 }); tone({ type: 'sine', f: 2093, t: 0.07, dur: 0.5, vol: 0.12 }); }
    },
    counter() { tone({ type: 'sine', f: 1320, dur: 0.06, vol: 0.06 }); },
    fanfare() {
      if (!ctx) return;
      const seq = [[67, 0, 0.14], [67, 0.16, 0.1], [72, 0.28, 0.16], [76, 0.46, 0.16], [79, 0.64, 0.55]];
      for (const [n, t, d] of seq) { brass(n, t, d); brass(n - 12, t, d, 0.06); }
      noise({ t: 0.64, dur: 0.5, vol: 0.05, f: 6000, type: 'highpass' });
    },
    fall() { tone({ type: 'triangle', f: 600, f2: 120, dur: 0.6, vol: 0.16 }); },
    thud() { tone({ type: 'sine', f: 110, f2: 45, dur: 0.3, vol: 0.4 }); noise({ dur: 0.15, vol: 0.2, f: 300, type: 'lowpass' }); },
    click() { tone({ type: 'triangle', f: 660, dur: 0.06, vol: 0.15 }); tone({ type: 'triangle', f: 990, t: 0.03, dur: 0.06, vol: 0.08 }); },
    build() { for (let i = 0; i < 3; i++) { noise({ t: i * 0.16, dur: 0.06, vol: 0.4, f: 900, q: 4 }); tone({ type: 'square', f: 180, t: i * 0.16, dur: 0.05, vol: 0.05 }); } [60, 64, 67, 72].forEach((n, i) => tone({ type: 'triangle', f: midi(n), t: 0.5 + i * 0.08, dur: 0.3, vol: 0.12 })); },
    decree() { [76, 79, 84].forEach((n, i) => tone({ type: 'sine', f: midi(n), t: i * 0.09, dur: 0.6, vol: 0.12 })); },
    world() { [62, 66, 69, 74].forEach((n, i) => tone({ type: 'triangle', f: midi(n), t: i * 0.1, dur: 0.6, vol: 0.09 })); },
    music(on) {
      musicOn = on;
      if (!on) { clearInterval(musicTimer); musicTimer = null; return; }
      if (!ensure() || musicTimer) return;
      nextNoteTime = now() + 0.1;
      musicTimer = setInterval(schedule, 90);
    },
  };

  // A gentle lute-and-recorder loop in D Dorian.
  const BPM = 100, SIX = 60 / BPM / 2;
  const melody = [62, null, 65, 67, 69, null, 67, 65, 64, null, 62, 64, 65, 67, 65, null,
                  69, null, 72, 71, 69, 67, 65, 67, 69, null, 67, null, 64, 62, null, null];
  const bass = [50, 50, 53, 55, 48, 48, 50, 50];
  function pluck(n, t, vol, dur = 0.5) {
    const o = ctx.createOscillator(); const o2 = ctx.createOscillator(); const g = ctx.createGain();
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass';
    o.type = 'triangle'; o2.type = 'square'; o.frequency.value = midi(n); o2.frequency.value = midi(n) * 2.001;
    const g2 = ctx.createGain(); g2.gain.value = 0.15;
    fl.frequency.setValueAtTime(3500, t); fl.frequency.exponentialRampToValueAtTime(600, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); o2.connect(g2); g2.connect(fl); fl.connect(g); g.connect(musicBus);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }
  function schedule() {
    if (!ctx || !musicOn) return;
    while (nextNoteTime < ctx.currentTime + 0.3) {
      const i = step % melody.length;
      const n = melody[i];
      if (n) pluck(n + 12, nextNoteTime, 0.09, 0.45);
      if (i % 4 === 0) pluck(bass[(i / 4) % bass.length], nextNoteTime, 0.12, 0.9);
      if (i % 4 === 2) pluck(bass[Math.floor(i / 4) % bass.length] + 7, nextNoteTime, 0.05, 0.4);
      nextNoteTime += SIX; step++;
    }
  }
  return api;
}
