import { LANDS } from '../data/worlds.js';
import { respectSilentSwitch, soundMayBeDeaf } from '../platform/app.js';
import { FALL } from '../data/config.js';
import { ONCE, Songs } from './songs.js';
import { streakChord } from './tunes.js';
import { Waker } from './waker.js';
import longFall from '../assets/sounds/long-fall.mp3';
import bigBubble from '../assets/sounds/big-bubble.mp3';
import tada from '../assets/sounds/tada.mp3';
import chime from '../assets/sounds/chime.mp3';
import gift from '../assets/sounds/gift.mp3';
import chains from '../assets/sounds/chains.wav';
import coin1 from '../assets/sounds/coin-1.wav';
import coin2 from '../assets/sounds/coin-2.wav';
import coinsFew from '../assets/sounds/coins-few.wav';
import coinsSpend from '../assets/sounds/coins-spend.wav';
import coinsBag from '../assets/sounds/coins-bag.wav';

const SAMPLES = { 'long-fall': longFall, 'big-bubble': bigBubble, tada, chime, gift, chains, 'coin-1': coin1, 'coin-2': coin2, 'coins-few': coinsFew, 'coins-spend': coinsSpend, 'coins-bag': coinsBag };
// Seconds into the recording where each part lies, and how fast to play it.
const LONG_FALL = { rate: 0.88, whistle: [0.34, 2.40], thud: [4.01, 4.52] };

// Seconds for the music to be gone before the fanfare for a gift, and until that has died away.
const GIFT = { wait: 0.15, long: 3.2 };

// All but those sounds is synthesised: plucked lute-like tones, hand-drum thumps, wood and stone knocks,
// and trumpets for the trumpeters and setting out.

// With the slider all the way up. The volume covers everything, the music included.
const LOUDEST = { all: 0.9, music: 0.5 };

// Seconds for one stage's song to give way to the next.
const STAGE_FADE = 5;

const DORIAN = [0, 2, 3, 5, 7, 9, 10, 12, 14, 15, 17, 19];
const MAJOR = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class Audio {
  constructor() {
    this.ctx = null;
    this.sound = true;
    this.music = false;
    this.world = 0;
    // A song of its own for a while on the road, or nothing.
    this.passing = '';
    this.chargeOsc = null;
    this.loud = LOUDEST.all;
    this.musicLoud = LOUDEST.music;
    this.perfects = 0;
    this.encore = false;
    this.nextLute = 0;
    this.luteDegree = 4;
    this.drone = null;
    this.scene = 'menu';
    this.songs = null;
    this.song = false;
    this.samples = {};
    this.waker = new Waker({
      deaf: soundMayBeDeaf,
      quiet: () => this.songs.play(this.wantedSongs(), false),
      play: () => this.pickSong(),
      anew: () => this.anew(),
    });
  }

  // Many browsers only allow audio to start from a gesture; called on every pointerup.
  unlock() {
    if (!this.ctx || !this.waker.touch(this.ctx)) this.begin();
  }

  // All of it from the beginning, as when the game is closed and opened again.
  anew() {
    this.songs.stop(0);
    this.ctx.close().catch(() => {});
    Object.assign(this, { ctx: null, songs: null, drone: null, chargeOsc: null, fanfared: null });
    this.begin();
    return this.ctx;
  }

  // Also called on load, without a tap.
  begin() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      respectSilentSwitch();
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.sound ? this.loud : 0;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain();
      this.sfx.connect(this.master);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.music ? this.musicLoud : 0;
      // Takes the music away for a moment, whatever its slider says.
      this.hush = this.ctx.createGain();
      this.musicBus.connect(this.hush).connect(this.master);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.loadSamples();
      this.songs = new Songs(this.ctx, this.musicBus);
      this.songs.onEnd = () => {
        this.encore = false;
        this.pickSong();
      };
      // The built-in lute covers for it, and the song is asked for again before long.
      this.songs.onFail = () => {
        this.pickSong();
        setTimeout(() => this.pickSong(), 31000);
      };
      if (this.music) this.startDrone();
      this.pickSong();
    }
    this.wake();
    this.songs.nudge();
  }

  // An iPhone also calls it `interrupted`, after a call or when the game comes back.
  wake() {
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  // Whether the browser lets the music be heard.
  get heard() {
    return this.ctx?.state === 'running' && !this.songs.now?.el.paused;
  }

  // Tries to start without a tap. Answers true once there is music, or false if none has come in `wait` ms.
  tryNow(wait) {
    this.begin();
    this.waker.uncertain();
    // Without any audio there is nothing to wait for.
    if (!this.ctx) return Promise.resolve(true);
    return new Promise((done) => {
      const until = performance.now() + wait;
      const look = () => {
        if (this.heard) done(true);
        else if (performance.now() > until) done(false);
        else setTimeout(look, 40);
      };
      look();
    });
  }

  // The very first tap is also what starts the sound, so a cue for it waits until that is done.
  cue(name) {
    this.unlock();
    if (!this.ctx) return;
    if (this.ctx.state === 'running' && !this.waker.waking) this[name]();
    else (this.waker.waking || Promise.resolve()).then(() => this.ctx.resume()).then(() => this[name]()).catch(() => {});
  }

  suspend() {
    this.waker.left();
    if (this.songs) this.songs.play(this.wantedSongs(), false);
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  resume() {
    this.waker.uncertain();
    if (this.ctx) this.wake();
    this.pickSong();
  }

  // How far along each slider is, 0 to 1. Squared, so that halfway along sounds about half as loud.
  setLevels({ soundLevel, musicLevel }) {
    this.loud = LOUDEST.all * soundLevel ** 2;
    this.musicLoud = LOUDEST.music * musicLevel ** 2;
  }

  setSound(on) {
    this.sound = on;
    if (this.master) this.master.gain.setTargetAtTime(on ? this.loud : 0, this.ctx.currentTime, 0.02);
  }

  setMusic(on) {
    this.music = on;
    if (!this.ctx) return;
    this.musicBus.gain.setTargetAtTime(on ? this.musicLoud : 0, this.ctx.currentTime, 0.08);
    if (on) this.startDrone();
    this.pickSong();
  }

  // Where the player is: menu, people, camelot, stage, sidequests, results or grail. Once the Grail's song has
  // begun it plays to its end, wherever the player goes.
  setScene(name) {
    if (name === this.scene) return;
    this.scene = name;
    if (name === 'grail') {
      this.encore = true;
      this.songs?.forget();
    }
    this.pickSong();
  }

  wantedSongs() {
    const here = this.scene === 'stage' ? this.passing || `music-stage-${String(this.world + 1).padStart(2, '0')}` : `music-${this.scene}`;
    return this.encore ? [ONCE, here] : [here];
  }

  // The built-in lute and drone step aside while there is a song to play.
  pickSong(fade) {
    if (!this.songs) return;
    this.song = this.songs.play(this.wantedSongs(), this.music, fade);
    if (this.drone) this.drone.gain.gain.setTargetAtTime(this.song ? 0 : 0.05, this.ctx.currentTime, 0.2);
  }

  setWorld(w) {
    if (w === this.world) return;
    this.world = w;
    this.pickSong(STAGE_FADE);
    if (this.drone) this.retuneDrone();
  }

  setPassing(name) {
    if (name === this.passing) return;
    this.passing = name;
    this.pickSong(STAGE_FADE);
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

  // Everything with a pitch keeps to the key of the song that is playing.
  key() {
    return (this.music && this.songs?.tune) || { root: LANDS[this.world].baseNote + 12, minor: true };
  }

  scaleNote(step) {
    const { root, minor } = this.key();
    return mtof(root + (minor ? DORIAN : MAJOR)[Math.min(step, DORIAN.length - 1)]);
  }

  chargeStart() {
    if (!this.ready) return;
    const c = this.ctx;
    const base = this.scaleNote(0);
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

  // Where a landing wins gold it sounds as coins. Everywhere else trumpets tell of a perfect one.
  land(kind, gold = true, ground = LANDS[this.world].landing) {
    this.perfects = kind === 'perfect' ? this.perfects + 1 : 0;
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const mat = ground;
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
    if (kind === 'perfect' && !gold) this.trumpets(t + 0.02);
    else if (kind === 'perfect') this.jackpot(t + 0.02);
    else if (kind === 'landed' && gold) this.clink(t + 0.03, 0.4);
  }

  // One more trumpet for each perfect landing in a row, up to five.
  trumpets(when) {
    const { root, minor } = this.key();
    const notes = streakChord(this.perfects, minor);
    const long = 0.34 + 0.06 * notes.length;
    const gain = 0.1 / notes.length ** 0.55;
    notes.forEach((n, i) => this.horn(mtof(root + n), when + i * 0.008, long, gain));
  }

  // One trumpet, for a newcomer's first landings.
  hail() {
    if (this.ready) this.horn(mtof(this.key().root + streakChord(1, false)[0]), this.ctx.currentTime + 0.02, 0.4, 0.1);
  }

  // A log split by a thrown lance, with more coins for each in a row.
  strike(streak) {
    this.perfects = streak;
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.knock(t, 1500, 1.2, 0.45, 0.05);
    this.knock(t + 0.02, 520, 5, 0.5, 0.11);
    this.thump(t, 105, 0.5, 0.16);
    this.jackpot(t + 0.05);
  }

  // A rival spurs on: three quick hooves.
  spur() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    for (const [at, pitch] of [[0, 760], [0.09, 640], [0.18, 820]]) this.knock(t + at, pitch, 7, 0.45, 0.05);
  }

  // One coin, always the same one. Its twin is there for coins that fall close together.
  clink(when, gain = 0.5, rate = 1, twin = false) {
    this.sample(twin ? 'coin-2' : 'coin-1', when, gain, rate * (0.985 + Math.random() * 0.03));
  }

  // Perfect landings: a coin more for each in a row, up to five, and the more there are, the more
  // they rattle together.
  jackpot(when) {
    const n = Math.min(5, this.perfects);
    let at = when;
    for (let i = 0; i < n; i++) {
      this.clink(at, 0.6, 1 + i * 0.03, i % 2 === 1);
      at += 0.045 + Math.random() * 0.03;
    }
    if (n >= 5) this.sample('coins-spend', when + 0.05, 0.6);
    else if (n >= 2) this.sample('coins-few', when + 0.04, 0.2 + n * 0.09, 0.97 + Math.random() * 0.06);
  }

  // Counting up what a run made, `u` from 0 to 1.
  tally(u) {
    if (this.ready) this.clink(this.ctx.currentTime, 0.28 + u * 0.12);
  }

  // The bag is emptied into the treasury, and then each coin as it arrives.
  pour() {
    if (this.ready) this.sample('coins-bag', this.ctx.currentTime, 0.8);
  }

  banked() {
    if (this.ready) this.clink(this.ctx.currentTime, 0.34);
  }

  // The last coin home.
  treasure() {
    if (this.ready) this.sample('coins-spend', this.ctx.currentTime, 0.7);
  }

  // The locked plank of the side quests swings on its chains.
  chains() {
    if (this.ready) this.sample('chains', this.ctx.currentTime, 0.9, 0.97 + Math.random() * 0.06);
  }

  // An achievement pays into the player's level: a breath of wind, then a small pluck for each mote, higher as they come in.
  xpPour() {
    if (this.ready) this.wind(this.ctx.currentTime, 0.5, 500, 1700, 0.14);
  }

  xp(u) {
    if (this.ready) this.pluck(this.scaleNote(Math.round(u * 9)) * 2, this.ctx.currentTime, 0.06, 0.3);
  }

  // Paid, and up it goes: gold over the counter, then two blows of a mallet.
  raise() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.sample('coins-spend', t, 1);
    for (const [at, hard] of [[0.42, 0.7], [0.6, 1]]) {
      this.knock(t + at, 540, 5, 0.6 * hard, 0.09);
      this.thump(t + at, 125, 0.6 * hard, 0.14);
    }
  }

  // Someone new joins: coins, then two trumpets greet them.
  welcome() {
    if (!this.ready) return;
    this.sample('coins-spend', this.ctx.currentTime, 1);
    this.call(0.45);
  }

  // The next of the party takes over.
  relay() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.wind(t, 0.5, 300, 1100, 0.2);
    this.call(0.05);
  }

  // Into a new stage.
  arrive() {
    if (this.ready) this.call(0.05);
  }

  call(wait) {
    const root = this.key().root;
    let at = this.ctx.currentTime + wait;
    for (const [note, under, dur] of [[7, 4, 0.11], [12, 7, 0.36]]) {
      this.horn(mtof(root + note), at, dur + 0.03, 0.09);
      this.horn(mtof(root + under), at, dur + 0.03, 0.055);
      at += dur + 0.015;
    }
  }

  breakStreak() {
    this.perfects = 0;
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

  // A hero gains a level: a quick run up the lute to a held chord, over one drum.
  levelUp() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.05;
    [0, 2, 4, 7].forEach((step, i) => this.pluck(this.scaleNote(step), t + i * 0.065, 0.15, 0.45));
    this.thump(t + 0.26, 120, 0.4, 0.2);
    for (const step of [2, 4, 7]) this.pluck(this.scaleNote(step) * 2, t + 0.27, 0.1, 1);
  }

  // Tucket of a trumpeter: two trumpets in thirds, then a held fifth over a drum roll.
  fanfare() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.04;
    const { root } = this.key();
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
    this.clink(this.ctx.currentTime, 0.5);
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

  // The last seconds before the bell.
  tick() {
    if (this.ready) this.pluck(1180, this.ctx.currentTime, 0.12, 0.07);
  }

  // The lanterns of the Daily go out, or come on again.
  lamps(on) {
    if (this.ready) this.pluck(on ? 740 : 370, this.ctx.currentTime, 0.1, 0.22);
  }

  // The Holy Grail Beacon. The recording is a quiet one, with a moment of nothing before it.
  chime() {
    if (!this.ready) return;
    this.sample('chime', this.ctx.currentTime, 4, 1, [0.115, 1.46]);
  }

  // A gift to the maker has been paid, or the page is left. The music makes way for the fanfare and comes back after it.
  gift(on) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const { gain } = this.hush;
    if (this.fanfared) {
      this.fanfared.g.gain.setTargetAtTime(0, t, 0.05);
      this.fanfared.s.stop(t + 0.3);
    }
    this.fanfared = on ? this.sample('gift', t + GIFT.wait, 1) : null;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(this.fanfared ? 0 : 1, t, this.fanfared ? 0.05 : 0.3);
    if (this.fanfared) gain.setTargetAtTime(1, t + GIFT.wait + GIFT.long, 0.5);
  }

  // Down and down: the falling whistle, a little below its own pitch, and a thud far away.
  plunge(wait) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + wait;
    const { rate, whistle, thud } = LONG_FALL;
    this.sample('long-fall', t, 0.95, rate, whistle, FALL.plunge);
    this.sample('long-fall', t + FALL.plunge + 0.36, 0.9, rate, thud);
  }

  // Off into space: two soft voices that sink a little, waver and are gone.
  adrift() {
    if (!this.ready) return;
    const c = this.ctx;
    const t = c.currentTime;
    for (const [from, to, loud, wait] of [[440, 247, 0.16, 0], [659, 370, 0.09, 0.18]]) {
      const o = c.createOscillator();
      const waver = c.createOscillator();
      const depth = c.createGain();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(from, t + wait);
      o.frequency.exponentialRampToValueAtTime(to, t + wait + 2.2);
      waver.frequency.value = 3.2;
      depth.gain.value = 7;
      waver.connect(depth).connect(o.frequency);
      g.gain.setValueAtTime(0, t + wait);
      g.gain.linearRampToValueAtTime(loud, t + wait + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, t + wait + 2.4);
      o.connect(g).connect(this.sfx);
      for (const v of [o, waver]) {
        v.start(t + wait);
        v.stop(t + wait + 2.5);
      }
    }
  }

  // One of the recorded sounds, or a stretch of it. Slower is also lower. `fade` is how long it
  // takes to die away to nothing.
  sample(name, when, gain, rate = 1, [from, to] = [0], fade = 0) {
    const buffer = this.samples[name];
    if (!buffer) return null;
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    s.buffer = buffer;
    s.playbackRate.value = rate;
    g.gain.setValueAtTime(gain, when);
    if (fade) g.gain.linearRampToValueAtTime(0, when + fade);
    s.connect(g).connect(this.sfx);
    if (to) s.start(when, from, to - from);
    else s.start(when);
    return { s, g };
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

  // The Grail: trumpets in three parts climb to a long chord and bells fall after it. They sound
  // over the quiet opening of the Grail's own song, and in its key.
  triumph() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.15;
    const root = this.music && this.songs?.tune ? this.key().root : 62;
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

  // The ballista is wound up, and ready.
  crank() {
    if (!this.ready) return;
    const t = this.ctx.currentTime + 0.05;
    for (let i = 0; i < 4; i++) this.knock(t + i * 0.055, 900 + i * 160, 8, 0.3, 0.04);
    this.thump(t + 0.24, 150, 0.4, 0.12);
  }

  // Down on stone after a great leap that wins nothing.
  step() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.knock(t, 1800, 5, 0.3, 0.05);
    this.thump(t, 72, 0.6, 0.16);
  }

  // The cord of a ballista lets go, or `near`, a weapon is swung. Quick ones in a row climb a little.
  shoot(near, combo) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const up = 1 + Math.min(24, combo) * 0.012;
    if (near) return void this.wind(t, 0.11, 900 * up, 2600 * up, 0.3);
    this.thump(t, 150 * up, 0.42, 0.09);
    this.knock(t, 760 * up, 7, 0.42, 0.05);
    this.wind(t + 0.01, 0.16, 2600, 900, 0.14);
  }

  // A blow on the dragon's hide.
  scales(combo) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const up = 1 + Math.min(24, combo) * 0.014;
    this.thump(t, 92 * up, 0.55, 0.14);
    this.knock(t, 1250 * up, 1.6, 0.38, 0.06);
  }

  // A dragon's roar: low voices rubbing against each other, falling, with a rush of breath. Lower and longer when it dies.
  roar(pitch, long = 0.95) {
    if (!this.ready) return;
    const c = this.ctx;
    const t = c.currentTime;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 5;
    f.frequency.setValueAtTime(320, t);
    f.frequency.linearRampToValueAtTime(1150 * pitch, t + long * 0.25);
    f.frequency.exponentialRampToValueAtTime(180, t + long);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.07);
    g.gain.setValueAtTime(0.3, t + long * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0008, t + long);
    // The rattle in its throat.
    const rattle = c.createOscillator();
    const deep = c.createGain();
    rattle.frequency.value = 27 * pitch;
    deep.gain.value = 26;
    rattle.connect(deep);
    rattle.start(t);
    rattle.stop(t + long);
    for (const [hz, type] of [[88, 'sawtooth'], [93, 'sawtooth'], [59, 'square']]) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(hz * pitch * 0.8, t);
      o.frequency.linearRampToValueAtTime(hz * pitch * 1.35, t + long * 0.3);
      o.frequency.exponentialRampToValueAtTime(hz * pitch * 0.5, t + long);
      deep.connect(o.frequency);
      o.connect(f);
      o.start(t);
      o.stop(t + long + 0.02);
    }
    f.connect(g).connect(this.sfx);
    this.wind(t, long, 1500, 380, 0.4);
  }

  // A ball of fire strikes, and what it struck comes down.
  blast() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.thump(t, 44, 1, 0.7);
    this.knock(t, 700, 0.5, 1, 0.5, 'lowpass');
    this.knock(t, 2600, 0.6, 0.35, 0.16);
    for (let i = 0; i < 9; i++) this.knock(t + 0.25 + i * 0.09 + Math.random() * 0.05, 500 + Math.random() * 1300, 4, 0.36 * (1 - i / 11), 0.07);
  }

  // Something very heavy falls over, after `wait` seconds.
  topples(wait) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + wait;
    this.thump(t, 38, 1, 0.8);
    this.knock(t, 320, 0.5, 0.8, 0.45, 'lowpass');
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

  // A platform about to give way: `quarter` is how much of its time has gone.
  strain(how, quarter) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (how === 'ice') {
      this.knock(t, 2600 + quarter * 300, 9, 0.18 + quarter * 0.08, 0.05);
      this.knock(t + 0.045, 3700, 12, 0.14, 0.04);
    } else if (how === 'crumble') this.knock(t, 170, 0.7, 0.1 + quarter * 0.07, 0.3, 'lowpass');
    else this.knock(t, 480 - quarter * 60, 2, 0.08 + quarter * 0.03, 0.2, 'lowpass');
  }

  giveWay(how) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (how === 'ice') [0, 0.03, 0.07, 0.13].forEach((at, i) => this.knock(t + at, 4200 - i * 750, 5, 0.5 - i * 0.08, 0.12));
    else if (how === 'crumble') {
      [0, 0.06, 0.15].forEach((at, i) => this.knock(t + at, 420 - i * 90, 0.8, 0.5, 0.22, 'lowpass'));
      this.thump(t, 58, 0.6, 0.35);
    }
  }

  // Into the river: the splash, and one big bubble after it.
  sink() {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    this.knock(t, 1100, 0.6, 0.55, 0.4, 'lowpass');
    this.knock(t + 0.14, 2300, 0.8, 0.16, 0.45);
    this.sample('big-bubble', t + 0.45, 0.17);
  }

  splash(hazardKind) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    if (['water', 'mud'].includes(hazardKind)) {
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
    if (isBest) this.sample('tada', t, 1);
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
    const base = mtof(LANDS[this.world].baseNote - 12);
    const t = this.ctx.currentTime;
    this.drone.a.frequency.setTargetAtTime(base, t, 0.6);
    this.drone.b.frequency.setTargetAtTime(base * 1.5 * 1.002, t, 0.6);
  }

  // Look-ahead scheduler for the slow lute line. Called every frame.
  update(charge) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (this.chargeOsc) this.chargeUpdate(charge);
    const now = this.ctx.currentTime;
    const ahead = now + 0.12;
    if (this.song) this.nextLute = now + 0.5;
    if (this.music && this.drone && !this.song) {
      while (this.nextLute < ahead) {
        const move = [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)];
        this.luteDegree = Math.max(0, Math.min(7, this.luteDegree + move));
        const base = LANDS[this.world].baseNote;
        this.pluck(mtof(base + DORIAN[this.luteDegree]), this.nextLute, 0.07, 1.4, this.musicBus);
        this.nextLute += [1.2, 1.2, 0.6, 1.8][Math.floor(Math.random() * 4)];
      }
    }
  }
}
