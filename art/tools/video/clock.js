// Runs in the page before the game does. Until `film.hold()` the clocks are the real ones; after it, time moves only
// with `film.step(ms)`, so that each picture of a video can take as long as it likes to make.
(() => {
  const real = { now: performance.now.bind(performance), raf: requestAnimationFrame.bind(window), set: setTimeout.bind(window), date: Date.now.bind(Date) };
  let held = false, t = 0, dateOff = 0, id = 1e6;
  let queue = new Map();
  const timers = new Map(), born = new Map();
  const now = () => (held ? t : real.now());
  performance.now = now;
  Date.now = () => (held ? Math.round(t + dateOff) : real.date());
  const flush = (at) => { const q = queue; queue = new Map(); for (const f of q.values()) { try { f(at); } catch (e) { console.error(e); } } };
  let asked = false;
  const ask = () => { if (asked || held) return; asked = true; real.raf((at) => { asked = false; if (!held) flush(at); }); };
  window.requestAnimationFrame = (f) => { queue.set(++id, f); ask(); return id; };
  window.cancelAnimationFrame = (n) => queue.delete(n);
  const clear = { t: clearTimeout.bind(window), i: clearInterval.bind(window) }, setI = setInterval.bind(window);
  window.setTimeout = (f, ms = 0, ...a) => { if (!held) return real.set(f, ms, ...a); timers.set(++id, { at: t + ms, f: () => f(...a) }); return id; };
  window.setInterval = (f, ms = 0, ...a) => { if (!held) return setI(f, ms, ...a); timers.set(++id, { at: t + ms, every: Math.max(ms, 4), f: () => f(...a) }); return id; };
  window.clearTimeout = (n) => { timers.delete(n); clear.t(n); };
  window.clearInterval = (n) => { timers.delete(n); clear.i(n); };
  const settle = () => {
    for (const a of document.getAnimations()) {
      if (!born.has(a)) { born.set(a, t - (Number(a.currentTime) || 0)); a.pause(); }
      const at = t - born.get(a), end = a.effect?.getComputedTiming().endTime ?? Infinity;
      if (at >= end) { a.finish(); } else a.currentTime = at;
    }
  };
  window.film = {
    log: [],
    hold() { t = real.now(); dateOff = real.date() - t; held = true; this.from = t; settle(); },
    step(ms) {
      t += ms;
      for (const [n, x] of [...timers]) if (x.at <= t && timers.has(n)) { if (x.every) x.at += x.every; else timers.delete(n); try { x.f(); } catch (e) { console.error(e); } }
      flush(t); settle();
    },
    at: () => (t - window.film.from) / 1000,
    get held() { return held; },
  };
})();
