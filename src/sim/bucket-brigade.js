// The rules of Bucket Brigade. No screen and no sound. The leaderboard tells it again, so deploy the server after a change.
import { TICK } from '../data/config.js';
import { BRIGADE } from '../data/side-quests.js';
import { mulberry32 } from './rng.js';

const mix = ([a, b], u) => a + (b - a) * Math.min(1, u);

export function createBrigade(seed) {
  const rng = mulberry32(seed);
  const run = {
    mode: 'playing',
    time: 0,
    gold: 0,
    streak: 0,
    out: 0,
    // False while the bucket is being filled again.
    armed: true,
    // `fire` goes from 0, none, to 1, when the hut is lost.
    huts: BRIGADE.huts.map(([x, d]) => ({ x, d, fire: 0, burn: 0, stands: true })),
    water: [],
    // The hut the hero faces, and how far the water would go now, or null.
    target: null,
    reach: null,
  };
  let events = [];
  let nextFire = BRIGADE.wait;
  let ready = 0;
  let held = 0;
  let looked = 0;
  let last = null;
  const emit = (type, data) => events.push({ type, ...data });

  run.drain = (fn) => {
    const all = events;
    events = [];
    all.forEach(fn);
  };

  const part = () => run.time / BRIGADE.seconds;
  const burning = () => run.huts.filter((h) => h.stands && h.fire > 0);
  const standing = () => run.huts.filter((h) => h.stands);
  run.distance = (h) => Math.hypot(h.x, h.d - BRIGADE.stand);

  // Where the water would come down: on the line from the hero to the hut.
  run.aim = function aim() {
    const u = run.reach / run.distance(run.target);
    return { x: run.target.x * u, d: BRIGADE.stand + (run.target.d - BRIGADE.stand) * u };
  };

  run.press = function press() {
    if (run.mode !== 'playing' || run.reach !== null || !run.armed || !run.target) return false;
    run.reach = 0;
    held = 0;
    return true;
  };

  run.release = function release() {
    if (run.reach === null) return false;
    run.water.push({ ...run.aim(), left: BRIGADE.flight });
    ready = run.time + BRIGADE.rearm;
    run.armed = false;
    run.reach = null;
    looked = 0;
    emit('throw', {});
    return true;
  };

  run.cancel = function cancel() {
    run.reach = null;
  };

  function land({ x, d }) {
    let hut = null;
    let off = BRIGADE.hit;
    for (const h of burning()) {
      const away = Math.hypot(h.x - x, h.d - d);
      if (away <= off) [hut, off] = [h, away];
    }
    if (!hut) {
      run.streak = 0;
      emit('miss', { x, d });
      return;
    }
    const perfect = off <= BRIGADE.perfect;
    hut.fire = perfect ? 0 : Math.max(0, hut.fire - BRIGADE.douse);
    if (!hut.fire) run.out += 1;
    run.streak += 1;
    const { every, most, perfect: more } = BRIGADE.pay;
    const pay = Math.min(most, Math.ceil(run.streak / every)) + (perfect ? more : 0);
    run.gold += pay;
    emit('hit', { hut: run.huts.indexOf(hut), x: hut.x, d: hut.d, perfect, out: !hut.fire, pay, streak: run.streak });
  }

  function light() {
    nextFire += mix(BRIGADE.gap, part()) * rng.range(0.85, 1.15);
    const calm = standing().filter((h) => !h.fire && h !== last);
    if (!calm.length) return;
    last = calm[rng.int(0, calm.length - 1)];
    last.fire = 0.01;
    last.burn = mix(BRIGADE.burn, part()) * rng.range(0.9, 1.1);
    emit('spark', { hut: run.huts.indexOf(last) });
  }

  // Round the burning huts from left to right, unless a throw is being measured.
  function look() {
    if (run.reach !== null) return;
    const all = burning().sort((a, b) => a.x / run.distance(a) - b.x / run.distance(b));
    looked += TICK;
    if (all.includes(run.target) && looked < mix(BRIGADE.turn, part())) return;
    looked = 0;
    run.target = all.length ? all[(all.indexOf(run.target) + 1) % all.length] : null;
  }

  function finish() {
    run.mode = 'over';
    run.reach = null;
    const saved = standing().length;
    run.gold += saved * BRIGADE.pay.hut;
    emit('over', { saved, out: run.out, gold: run.gold });
  }

  run.step = function step() {
    if (run.mode !== 'playing') return;
    run.time += TICK;
    run.armed = run.time >= ready;
    if (run.time >= nextFire && run.time < BRIGADE.seconds) light();
    for (const h of burning()) {
      h.fire += TICK / h.burn;
      if (h.fire < 1) continue;
      h.stands = false;
      run.streak = 0;
      if (run.target === h) run.reach = null;
      emit('burn', { hut: run.huts.indexOf(h) });
    }
    if (run.reach !== null) {
      held += TICK / BRIGADE.reach;
      run.reach = BRIGADE.far * (1 - Math.abs(1 - (held % 2)));
    }
    for (const w of [...run.water]) {
      w.left -= TICK;
      if (w.left > 0) continue;
      run.water.splice(run.water.indexOf(w), 1);
      land(w);
    }
    look();
    if (!standing().length || (run.time >= BRIGADE.seconds && !burning().length && !run.water.length)) finish();
  };

  return run;
}
