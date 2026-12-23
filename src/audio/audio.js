import { WORLDS } from '../worlds.js';
import { BUBBLES, FALL } from '../config.js';
import { Songs } from './songs.js';
import longFall from '../sounds/long-fall.mp3';
import newBest from '../sounds/new-best.mp3';

const SAMPLES = { 'long-fall': longFall, 'new-best': newBest };
// Seconds into the recording where each part lies, and how fast to play it.
const LONG_FALL = { rate: 0.88, whistle: [0.34, 2.40], thud: [4.01, 4.52] };

// All but those two sounds is synthesised: plucked lute-like tones, hand-drum thumps, wood and stone knocks,
// and a pair of natural trumpets used only when a Royal Arch is reached.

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
    this.scene = 'menu';
    this.songs = null;
    this.song = false;
    this.samples = {};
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
      this.loadSamples();
      this.songs = new Songs(this.ctx, this.musicBus);
      if (this.music) this.startDrone();
      this.pickSong();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  // The very first tap is also what starts the sound, so a cue for it waits until that is done.
  cue(name) {
    this.unlock();
    if (!this.ctx) return;
    if (this.ctx.state === 'running') this[name]();
    else this.ctx.resume().then(() => this[name]()).catch(() => {});
  }

  suspend() {
    if (this.songs) this.songs.play(this.wantedSongs(), false);
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    this.pickSong();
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
    this.pickSong();
  }

  // Where the player is: menu, people, camelot, stage or results.
  setScene(name) {
    if (name === this.scene) return;
    this.scene = name;
    this.pickSong();
  }

  wantedSongs() {
    if (this.scene !== 'stage') return [`music-${this.scene}`];
    const stage = `music-stage-${String(this.world + 1).padStart(2, '0')}`;
    return this.rally ? ['music-streak', stage] : [stage];
  }

  // The built-in lute and drone step aside while there is a song to play.
  pickSong() {
    if (!this.songs) return;
    this.song = this.songs.play(this.wantedSongs(), this.music);
    if (this.drone) this.drone.gain.gain.setTargetAtTime(this.song ? 0 : 0.05, this.ctx.currentTime, 0.2);
  }

  setWorld(w) {
    if (w === this.world) return;
    this.world = w;
    this.pickSong();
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

  // A valved brass note: two detuned saws through a narrowing lowpass, with a lip slur on attack.
  horn(freq, when, dur, gain = 0.09) {
    const c = this.ctx;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 2.5;
    f.frequency.setValueAtTime(freq * 1.2, when);
    f.frequency.linearRampToValueAtTime(freq * 5, when + 0.05);
    f.frequency.setTargetAtTime(freq * 3.2, when + 0.08, 0.1);
    const g = c.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.035);
    g.gain.setValueAtTime(gain * 0.85, when + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    for (const det of [0.997, 1.004]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq * det * 0.94, when);
      o.frequency.exponentialRampToValueAtTime(freq * det, when + 0.04);
      o.connect(f);
      o.start(when);
      o.stop(when + dur + 0.05);
    }
    f.connect(g).connect(this.sfx);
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

  // Wood is a hollow double tock; stone is a dry clack. Both end on a small high pluck.
  pickup(material) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.06;
    if (material === 'wood') {
      this.knock(t, 480, 9, 0.3, 0.07);
      this.knock(t + 0.07, 560, 9, 0.22, 0.06);
    } else {
      this.knock(t, 2300, 7, 0.22, 0.04);
      this.knock(t + 0.05, 1900, 7, 0.16, 0.04);
    }
    this.pluck(this.scaleNote(7), t + 0.1, 0.07, 0.35);
  }

  // Tucket for a Royal Arch: two trumpets in thirds, then a held fifth over a drum roll.
  fanfare() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.04;
    const root = WORLDS[this.world].baseNote + 12;
    const lead = [[0, 0.11], [0, 0.11], [0, 0.11], [7, 0.5]];
    const harm = [[-5, 0.11], [-5, 0.11], [-5, 0.11], [4, 0.5]];
    let at = t;
    for (let i = 0; i < lead.length; i++) {
      const dur = lead[i][1];
      this.horn(mtof(root + lead[i][0]), at, dur + 0.04, 0.085);
      this.horn(mtof(root + harm[i][0]), at, dur + 0.04, 0.06);
      at += dur + 0.02;
    }
    for (let i = 0; i < 6; i++) this.thump(t + 0.36 + i * 0.045, 95, 0.18 + i * 0.03, 0.09);
  }

  // Trumpets for setting out: doo, do, doooo.
  tucket() {
    if (!this.ready) return;
    let at = this.ctx.currentTime + 0.05;
    const root = 67;
    for (const [note, under, dur] of [[0, -5, 0.2], [0, -5, 0.1], [7, 4, 0.85]]) {
      this.horn(mtof(root + note), at, dur, 0.1);
      this.horn(mtof(root + under), at, dur, 0.06);
      if (dur > 0.5) this.horn(mtof(root), at, dur, 0.05);
      at += dur + 0.045;
    }
  }

  // Every button: a small wooden tick.
  click() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.knock(t, 2100, 3, 0.3, 0.03);
    this.thump(t, 330, 0.1, 0.04);
  }

  coin() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.pluck(this.scaleNote(9), t, 0.06, 0.25);
  }

  // A round, rising drop for poking a building.
  bloop() {
    if (!this.ready) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    const pitch = 0.92 + Math.random() * 0.2;
    o.type = 'sine';
    o.frequency.setValueAtTime(210 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(150 * pitch, t + 0.05);
    o.frequency.exponentialRampToValueAtTime(620 * pitch, t + 0.17);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.34, t + 0.012);
    g.gain.setValueAtTime(0.34, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.23);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.25);
  }

  strum() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    [0, 4, 7, 9].forEach((s, i) => this.pluck(this.scaleNote(s), t + i * 0.04, 0.12, 0.9));
  }

  rallyStart() {
    this.rally = true;
    this.pickSong();
    if (this.ctx) {
      this.nextDrum = this.ctx.currentTime + 0.05;
      this.drumStep = 0;
    }
  }

  rallyEnd() {
    if (!this.rally) return;
    this.rally = false;
    this.pickSong();
  }

  // Down and down: the falling whistle, a little below its own pitch, and a thud far away.
  plunge(wait) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + wait;
    const { rate, whistle, thud } = LONG_FALL;
    this.sample('long-fall', t, 0.95, rate, whistle, FALL.plunge);
    this.sample('long-fall', t + FALL.plunge + 0.36, 0.9, rate, thud);
  }

  // One of the recorded sounds, or a stretch of it. Slower is also lower. `fade` is how long it
  // takes to die away to nothing.
  sample(name, when, gain, rate = 1, [from, to] = [0], fade = 0) {
    const buffer = this.samples[name];
    if (!buffer) return;
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    s.buffer = buffer;
    s.playbackRate.value = rate;
    g.gain.setValueAtTime(gain, when);
    if (fade) g.gain.linearRampToValueAtTime(0, when + fade);
    s.connect(g).connect(this.sfx);
    if (to) s.start(when, from, to - from);
    else s.start(when);
  }

  loadSamples() {
    for (const [name, url] of Object.entries(SAMPLES)) {
      fetch(url).then((r) => r.arrayBuffer()).then((b) => this.ctx.decodeAudioData(b)).then((d) => {
        this.samples[name] = d;
      }).catch(() => {});
    }
  }

  // Noise through a moving band: a breath of air that swells and dies.
  wind(when, long, from, to, gain) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.6;
    f.frequency.setValueAtTime(from, when);
    f.frequency.exponentialRampToValueAtTime(to, when + long);
    const g = c.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + long * 0.4);
    g.gain.linearRampToValueAtTime(0, when + long);
    s.connect(f).connect(g).connect(this.sfx);
    s.start(when, Math.random() * 0.5);
    s.stop(when + long + 0.05);
  }

  gust() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.wind(t, 1.2, 380, 900, 0.16);
    this.wind(t + 0.8, 1.5, 850, 300, 0.14);
  }

  // The Grail: trumpets in three parts climb to a long chord and bells fall after it.
  triumph() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.15;
    const root = 62;
    let at = t;
    const call = [
      [0, 0.2], [0, 0.1], [0, 0.1], [4, 0.36], [0, 0.18], [4, 0.18], [7, 0.62],
      [7, 0.16], [9, 0.16], [11, 0.16], [12, 1.9],
    ];
    const under = { 0: [-5, -12], 4: [0, -8], 7: [4, -5], 9: [5, 0], 11: [7, 2], 12: [7, 4] };
    for (const [note, dur] of call) {
      this.horn(mtof(root + note), at, dur + 0.04, 0.1);
      for (const low of under[note]) this.horn(mtof(root + low), at, dur + 0.04, 0.05);
      at += dur + 0.03;
    }
    const top = at - 1.93;
    [24, 19, 16, 12, 16, 19, 24, 28].forEach((n, i) => this.pluck(mtof(root + n), top + 0.25 + i * 0.13, 0.09, 1.3));
  }

  // Armour against the edge of a platform.
  bump() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.03;
    this.knock(t, 700, 3, 0.4, 0.07);
    this.thump(t, 150, 0.35, 0.09);
  }

  // The hero meets the ground: a crack, a deep thud under it, and the helm rings on for a moment.
  whack() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.knock(t, 2400, 0.7, 0.8, 0.035);
    this.knock(t, 320, 0.7, 1.1, 0.14, 'lowpass');
    this.thump(t, 62, 1, 0.3);
    this.thump(t + 0.005, 120, 0.6, 0.12);
    this.knock(t + 0.015, 1850, 22, 0.5, 0.3);
    this.knock(t + 0.015, 2930, 26, 0.3, 0.22);
  }

  // One bubble: a round note that slides from pitch to pitch.
  blub(when, notes, gain, long) {
    const c = this.ctx;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(notes[0], when);
    notes.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, when + (long * (i + 1)) / (notes.length - 1)));
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(gain, when + 0.012);
    g.gain.setValueAtTime(gain, when + long * 0.6);
    g.gain.exponentialRampToValueAtTime(0.0008, when + long + 0.04);
    o.connect(g).connect(this.sfx);
    o.start(when);
    o.stop(when + long + 0.06);
  }

  // Into the river: the splash, then bloop, bloop, bloop, deeper and fainter.
  sink() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.knock(t, 1100, 0.6, 0.55, 0.4, 'lowpass');
    this.knock(t + 0.14, 2300, 0.8, 0.16, 0.45);
    BUBBLES.forEach((at, i) => {
      const f = 330 * 0.8 ** i;
      this.blub(t + at, [f, f * 0.8, f * 1.5], 0.17 * 0.6 ** i, 0.22);
    });
  }

  splash(hazardKind) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (['water', 'moat', 'mud'].includes(hazardKind)) {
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
    if (isBest) this.sample('new-best', t, 1);
    else this.pluck(this.scaleNote(0) / 2, t, 0.16, 0.9);
  }

  startDrone() {
    if (this.drone || !this.ctx) return;
    const c = this.ctx;
    const g = c.createGain();
    g.gain.value = this.song ? 0 : 0.05;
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
    this.drone = { a, b, gain: g };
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
    if (this.song) this.nextLute = now + 0.5;
    if (this.music && this.drone && !this.song) {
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
