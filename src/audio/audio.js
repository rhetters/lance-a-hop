import { WORLDS } from '../worlds.js';


// Everything is synthesised: plucked lute-like tones, hand-drum thumps, wood and stone knocks.
const DORIAN = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  constructor() {
    this.ctx = null;
    this.sound = true;
    this.music = false;
    this.world = 0;
    this.chargeOsc = null;
    this.rally = false;
    this.nextDrum = 0;
    this.drumStep = 0;
    this.nextLute = 0;
    this.luteDegree = 4;
    this.drone = null;
  }

  // iOS only allows audio to start from a gesture; called on the first pointerup.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      } catch (e) { /* not supported */ }
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.sound ? 0.9 : 0;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      this.sfx.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.music ? 0.5 : 0;
      this.musicBus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      if (this.music) this.startDrone();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  setSound(on) {
    this.sound = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.02);
  }

  setMusic(on) {
    this.music = on;
    if (!this.ctx) return;
    this.musicBus.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.2);
    if (on) this.startDrone();
  }

  setWorld(w) {
    if (w === this.world) return;
    this.world = w;
    if (this.drone) this.retuneDrone();
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running' && this.sound;
  }

  pluck(freq, when, gain = 0.2, decay = 0.6, bus = this.sfx) {
    const c = this.ctx;
    const o = c.createOscillator();
    const o2 = c.createOscillator();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    o.type = 'triangle';
    o2.type = 'sawtooth';
    o.frequency.value = freq;
    o2.frequency.value = freq * 1.003;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq * 8, when);
    f.frequency.exponentialRampToValueAtTime(freq * 1.5, when + decay * 0.6);
    const g2 = c.createGain();
    g2.gain.value = 0.25;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0008, when + decay);
    o.connect(f);
    o2.connect(g2).connect(f);
    f.connect(g).connect(bus);
    o.start(when);
    o2.start(when);
    o.stop(when + decay + 0.05);
    o2.stop(when + decay + 0.05);
  }

  thump(when, pitch = 110, gain = 0.5, decay = 0.18, bus = this.sfx) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(pitch * 1.8, when);
    o.frequency.exponentialRampToValueAtTime(pitch, when + 0.04);
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.0008, when + decay);
    o.connect(g).connect(bus);
    o.start(when);
    o.stop(when + decay + 0.02);
  }

  knock(when, freq, q, gain, decay, type = 'bandpass') {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.0008, when + decay);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(when, Math.random() * 0.5);
    s.stop(when + decay + 0.02);
  }

  scaleNote(step) {
    const base = WORLDS[this.world].baseNote + 12;
    return mtof(base + DORIAN[Math.min(step, DORIAN.length - 1)]);
  }

  chargeStart() {
    if (!this.ready) return;
    const c = this.ctx;
    const base = mtof(WORLDS[this.world].baseNote + 12);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'triangle';
    o.frequency.value = base;
    g.gain.setValueAtTime(0, c.currentTime);
    g.gain.linearRampToValueAtTime(0.05, c.currentTime + 0.03);
    o.connect(g).connect(this.sfx);
    o.start();
    this.chargeOsc = { o, g, base };
  }

  chargeUpdate(charge) {
    if (!this.chargeOsc) return;
    const { o, base } = this.chargeOsc;
    o.frequency.setTargetAtTime(base * Math.pow(2, charge), this.ctx.currentTime, 0.01);
  }

  chargeStop() {
    if (!this.chargeOsc) return;
    const { o, g } = this.chargeOsc;
    const t = this.ctx.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(g.gain.value, t);
    g.gain.linearRampToValueAtTime(0, t + 0.02);
    o.stop(t + 0.03);
    this.chargeOsc = null;
  }

  release(charge) {
    if (!this.ready) return;
    this.knock(this.ctx.currentTime, 1400 + 600 * charge, 2.5, 0.05, 0.06);
  }

  land(kind, streak) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const mat = WORLDS[this.world].landing;
    if (mat === 'straw') {
      this.knock(t, 900, 0.7, 0.22, 0.09);
      this.thump(t, 90, 0.35, 0.12);
    } else if (mat === 'wood') {
      this.knock(t, 620, 6, 0.35, 0.08);
      this.thump(t, 140, 0.3, 0.1);
    } else if (mat === 'stone') {
      this.knock(t, 1800, 5, 0.25, 0.05);
      this.thump(t, 80, 0.35, 0.1);
    } else if (mat === 'ice') {
      this.knock(t, 3200, 8, 0.18, 0.05);
      this.pluck(1700, t, 0.04, 0.2);
    } else {
      this.knock(t, 500, 0.8, 0.18, 0.1, 'lowpass');
    }
    if (kind === 'perfect') this.pluck(this.scaleNote(Math.max(0, streak - 1)), t + 0.01, 0.2, 0.7);
  }

  rallyStart() {
    this.rally = true;
    if (this.ctx) {
      this.nextDrum = this.ctx.currentTime + 0.05;
      this.drumStep = 0;
    }
  }

  rallyEnd() {
    this.rally = false;
  }

  fall() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 5; i++) this.knock(t + i * (0.05 + i * 0.012), 2600 + Math.random() * 900, 12, 0.18 - i * 0.025, 0.04);
  }

  splash(hazardKind) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (['water', 'moat', 'icewater', 'mud'].includes(hazardKind)) {
      this.knock(t, 1200, 0.6, 0.35, 0.35, 'lowpass');
      this.knock(t + 0.04, 3000, 1.5, 0.08, 0.25);
    } else if (hazardKind === 'cloud') {
      this.knock(t, 700, 0.5, 0.2, 0.4, 'lowpass');
    } else {
      this.knock(t, 400, 0.8, 0.35, 0.22, 'lowpass');
      this.thump(t, 60, 0.4, 0.2);
    }
  }

  results(isBest) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.05;
    if (isBest) {
      this.pluck(this.scaleNote(0), t, 0.18, 0.6);
      this.pluck(this.scaleNote(4), t + 0.13, 0.18, 0.6);
      this.pluck(this.scaleNote(7), t + 0.26, 0.2, 1.1);
      this.thump(t + 0.26, 98, 0.3, 0.25);
    } else {
      this.pluck(this.scaleNote(0) / 2, t, 0.16, 0.9);
    }
  }

  startDrone() {
    if (this.drone || !this.ctx) return;
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = 0.05;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 420;
    const a = c.createOscillator();
    const b = c.createOscillator();
    a.type = 'triangle';
    b.type = 'triangle';
    a.connect(f);
    b.connect(f);
    f.connect(g).connect(this.musicBus);
    a.start();
    b.start();
    this.drone = { a, b };
    this.retuneDrone();
    this.nextLute = c.currentTime + 0.5;
  }

  retuneDrone() {
    const base = mtof(WORLDS[this.world].baseNote - 12);
    const t = this.ctx.currentTime;
    this.drone.a.frequency.setTargetAtTime(base, t, 0.6);
    this.drone.b.frequency.setTargetAtTime(base * 1.5 * 1.002, t, 0.6);
  }

  // Look-ahead scheduler for the Rally drum and the slow lute line. Called every frame.
  update(charge) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.chargeOsc) this.chargeUpdate(charge);
    const now = this.ctx.currentTime;
    const ahead = now + 0.12;
    if (this.rally && this.sound) {
      const beat = 60 / 132 / 2;
      while (this.nextDrum < ahead) {
        const s = this.drumStep % 8;
        if (s === 0 || s === 3 || s === 6) this.thump(this.nextDrum, s === 0 ? 75 : 95, 0.32, 0.16);
        if (s === 2 || s === 5 || s === 7) this.knock(this.nextDrum, 1500, 3, 0.07, 0.05);
        this.nextDrum += beat;
        this.drumStep += 1;
      }
    } else if (this.ctx) {
      this.nextDrum = now;
    }
    if (this.music && this.drone) {
      while (this.nextLute < ahead) {
        const move = [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)];
        this.luteDegree = Math.max(0, Math.min(7, this.luteDegree + move));
        const base = WORLDS[this.world].baseNote;
        this.pluck(mtof(base + DORIAN[this.luteDegree]), this.nextLute, 0.07, 1.4, this.musicBus);
        this.nextLute += [1.2, 1.2, 0.6, 1.8][Math.floor(Math.random() * 4)];
      }
    }
  }
}

