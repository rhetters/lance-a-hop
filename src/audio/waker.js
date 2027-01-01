// Gets the sound going again when the iPhone has put it to sleep. Its word cannot be taken for it: after the game was
// out of sight, or begun without a tap (a link opens it so), the sound may be said to run while nothing is heard, or its
// waking may never be answered. So the next touch puts it to sleep and wakes it, as leaving and returning does, and if
// its clock still stands after that, all of it is made anew. WebKit's bugs 263627, 276687, 281566.

// Milliseconds: the longest wait for it to fall asleep, until its clock must have moved, and between two touches that tell.
const ASLEEP = 200;
const MOVED = 700;
const APART = 300;

export class Waker {
  // `quiet` stops the songs and `play` starts them, `anew` makes the sound afresh and gives its new context.
  constructor({ deaf, quiet, play, anew }) {
    Object.assign(this, { deaf, quiet, play, anew });
    this.ctx = null;
    // Whether the next touch must wake it, whatever it says.
    this.doubt = false;
    this.away = false;
    // Settled once it is awake again, while it is being woken.
    this.waking = null;
    this.timer = 0;
    this.seen = { at: 0, clock: -1 };
  }

  // At the start without a tap, and each time the game is seen again.
  uncertain() {
    this.away = false;
    this.doubt = this.deaf;
  }

  left() {
    this.away = true;
    clearTimeout(this.timer);
  }

  // At every touch. True if the sound had to be woken.
  touch(ctx) {
    if (!this.deaf || this.waking) return !!this.waking;
    this.ctx = ctx;
    const now = Date.now();
    const { at, clock } = this.seen;
    const stands = now - at > APART && ctx.currentTime === clock;
    if (now - at > APART) this.seen = { at: now, clock: ctx.currentTime };
    if (!this.doubt && !stands && ctx.state === 'running') return false;
    this.doubt = false;
    this.away = false;
    clearTimeout(this.timer);
    // Asked for within the touch itself, without which Safari allows none of what comes after it.
    ctx.resume().catch(() => {});
    this.play();
    this.quiet();
    const wait = new Promise((done) => setTimeout(done, ASLEEP));
    this.waking = Promise.race([ctx.suspend().catch(() => {}), wait]).then(() => {
      this.waking = null;
      if (this.away) return;
      ctx.resume().catch(() => {});
      this.play();
      this.watch(ctx, true);
    });
    return true;
  }

  watch(ctx, again) {
    const clock = ctx.currentTime;
    this.timer = setTimeout(() => {
      if (ctx.state === 'running' && ctx.currentTime > clock) return;
      if (again) this.watch(this.anew(), false);
      else this.doubt = true;
    }, MOVED);
  }
}
