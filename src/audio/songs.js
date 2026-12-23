import { TUNES, songNames } from './tunes.js';

// The owner's own music, by file name. See src/music/README.md.
const FILES = import.meta.glob('../music/*.{mp3,ogg,m4a}', { eager: true, query: '?url', import: 'default' });
const SONGS = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]));
const NAMES = songNames([...SONGS.keys()]);

export const ONCE = 'music-grail';

export class Songs {
  constructor(ctx, bus) {
    this.ctx = ctx;
    this.bus = bus;
    this.name = '';
    this.now = null;
    this.on = false;
    this.broken = new Set();
    this.onEnd = () => {};
  }

  // Plays the first of these there is a file for. Returns false if there is none.
  // One song sinks away over `fade` seconds while the next rises under it.
  play(names, on, fade = 2) {
    this.wanted = names;
    this.on = on;
    const name = names.map((n) => NAMES.get(n)).find((n) => n && !this.broken.has(n)) || '';
    if (name !== this.name) {
      const first = !this.now;
      this.stop(fade);
      this.name = name;
      if (name) this.now = this.start(name, first ? 1 : fade);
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

  // Lets the same song be started afresh.
  forget() {
    this.stop(1);
    this.name = '';
  }

  // A browser may refuse to start a song until the next tap, so each tap tries again.
  nudge() {
    if (this.on && this.now?.el.paused) this.now.el.play().catch(() => {});
  }

  start(name, fade) {
    const el = document.createElement('audio');
    el.src = SONGS.get(name);
    // The Grail's song is heard once, from end to end.
    el.loop = name !== ONCE;
    el.addEventListener('ended', () => {
      if (this.now?.el === el) this.onEnd();
    });
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(0, t);
    const level = TUNES[name]?.level ?? 1;
    // Slowly at first, so that the two are not both loud halfway.
    gain.gain.linearRampToValueAtTime(level * 0.3, t + fade * 0.5);
    gain.gain.linearRampToValueAtTime(level, t + fade);
    this.ctx.createMediaElementSource(el).connect(gain).connect(this.bus);
    el.addEventListener('error', () => {
      this.broken.add(name);
      if (this.name === name) this.play(this.wanted, this.on);
    });
    return { el, gain };
  }

  stop(fade) {
    if (!this.now) return;
    const { el, gain } = this.now;
    const t = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(0, t + fade);
    setTimeout(() => {
      el.pause();
      el.removeAttribute('src');
      gain.disconnect();
    }, fade * 1000 + 100);
    this.now = null;
  }
}
