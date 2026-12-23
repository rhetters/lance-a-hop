import { TUNES, songNames } from './tunes.js';

// The owner's own music, by file name. See src/music/README.md.
const FILES = import.meta.glob('../music/*.{mp3,ogg,m4a}', { eager: true, query: '?url', import: 'default' });
const SONGS = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]));
const NAMES = songNames([...SONGS.keys()]);

export class Songs {
  constructor(ctx, bus) {
    this.ctx = ctx;
    this.bus = bus;
    this.name = '';
    this.now = null;
    this.on = false;
    this.broken = new Set();
  }

  // Plays the first of these there is a file for. Returns false if there is none.
  play(names, on) {
    this.wanted = names;
    this.on = on;
    const name = names.map((n) => NAMES.get(n)).find((n) => n && !this.broken.has(n)) || '';
    if (name !== this.name) {
      this.stop();
      this.name = name;
      if (name) this.now = this.start(name);
    }
    if (this.now) {
      if (on) this.now.el.play().catch(() => {});
      else this.now.el.pause();
    }
    return !!name;
  }

  // The key of what is playing, if it is known.
  get tune() {
    return this.on ? TUNES[this.name] : null;
  }

  start(name) {
    const el = document.createElement('audio');
    el.src = SONGS.get(name);
    el.loop = true;
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(TUNES[name]?.level ?? 1, t + 0.8);
    this.ctx.createMediaElementSource(el).connect(gain).connect(this.bus);
    el.addEventListener('error', () => {
      this.broken.add(name);
      if (this.name === name) this.play(this.wanted, this.on);
    });
    return { el, gain };
  }

  stop() {
    if (!this.now) return;
    const { el, gain } = this.now;
    const t = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + 0.5);
    setTimeout(() => {
      el.pause();
      el.removeAttribute('src');
      gain.disconnect();
    }, 600);
    this.now = null;
  }
}
