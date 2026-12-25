import { TUNES, songNames } from './tunes.js';

// The owner's own music, by file name. See src/assets/music/README.md.
const FILES = import.meta.glob('../assets/music/*.{mp3,ogg,m4a}', { eager: true, query: '?url', import: 'default' });
const SONGS = new Map(Object.entries(FILES).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, ''), url]));
const NAMES = songNames([...SONGS.keys()]);

export const ONCE = 'music-grail';

// Seconds to wait before asking again for a song that would not load, and how long to leave it be
// once every try has failed.
const RETRY = [0.8, 2.5, 6];
const GIVE_UP = 30;

export class Songs {
  constructor(ctx, bus) {
    this.ctx = ctx;
    this.bus = bus;
    this.name = '';
    this.now = null;
    this.on = false;
    // When each song that would not load may be tried again, in milliseconds.
    this.broken = new Map();
    this.tries = 0;
    this.timer = 0;
    this.onEnd = () => {};
    this.onFail = () => {};
  }

  // Plays the first of these there is a file for. Returns false if there is none.
  // One song sinks away over `fade` seconds while the next rises under it.
  play(names, on, fade = 2) {
    this.wanted = names;
    this.on = on;
    const name = names.map((n) => NAMES.get(n)).find((n) => n && !(this.broken.get(n) > Date.now())) || '';
    if (name !== this.name) {
      const first = !this.now;
      this.stop(fade);
      this.name = name;
      this.tries = 0;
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

  // A browser may refuse to start a song until the next tap, so each tap tries again. One that was only just asked for says
  // it is not paused, and may still be refused: a finger's lift comes before the click, and some allow only the click.
  nudge() {
    if (this.on && this.now && (this.now.el.paused || !this.now.el.currentTime)) this.now.el.play().catch(() => {});
  }

  // One bad moment on the network must not cost the player the song.
  failed(name) {
    const wait = RETRY[this.tries];
    this.tries += 1;
    this.stop(0);
    if (wait === undefined) {
      this.broken.set(name, Date.now() + GIVE_UP * 1000);
      this.play(this.wanted, this.on);
      this.onFail();
      return;
    }
    this.timer = setTimeout(() => {
      this.now = this.start(name, 1);
      if (this.on) this.now.el.play().catch(() => {});
    }, wait * 1000);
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
      if (this.now?.el === el) this.failed(name);
    });
    el.addEventListener('playing', () => {
      this.tries = 0;
    });
    return { el, gain };
  }

  stop(fade) {
    clearTimeout(this.timer);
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
