// The rules of Save the Village. No screen and no sound, like the rest of src/sim. The leaderboard does not
// use it, so changing it needs nothing from the server.
import { TICK } from '../data/config.js';
import { VILLAGE } from '../data/side-quests.js';
import { mulberry32 } from './rng.js';

// What a log pays when it is this many in a row.
export const worth = (streak) => Math.min(VILLAGE.pay.most, Math.ceil(streak / VILLAGE.pay.every));

const mix = ([a, b], u) => a + (b - a) * u;

export function createVillageRun(seed) {
  const rng = mulberry32(seed);
  const run = {
    mode: 'playing',
    time: 0,
    gold: 0,
    stopped: 0,
    streak: 0,
    // False while the next lance is on its way to the hand.
    armed: true,
    sent: 0,
    huts: VILLAGE.huts.map((x) => ({ x, stands: true })),
    logs: [],
    lances: [],
    // The log the throw is meant for, and how far up the hill it would go now, or null.
    target: null,
    reach: null,
    // How far to the side the aim is, for when its log is gone. Each aim starts straight ahead.
    side: 0,
  };
  let events = [];
  let nextLog = VILLAGE.wait;
  let ready = 0;
  let held = 0;
  const emit = (type, data) => events.push({ type, ...data });

  run.drain = (fn) => {
    const all = events;
    events = [];
    all.forEach(fn);
  };

  const standing = () => run.huts.filter((h) => h.stands);
  const inReach = (log) => log.d > VILLAGE.stand + 0.5 && log.d < VILLAGE.sight;

  // The one that will be down first.
  function nearest() {
    return run.logs.filter(inReach).sort((a, b) => (a.d - VILLAGE.door) / a.pace - (b.d - VILLAGE.door) / b.pace)[0] || null;
  }

  // Where a throw of this length comes down: on the line from the hero to the log.
  run.aim = function aim() {
    const d = VILLAGE.stand + run.reach;
    const to = run.target;
    return { d, x: to ? to.x * Math.min(1.4, run.reach / Math.max(0.5, to.d - VILLAGE.stand)) : run.side };
  };

  function send() {
    const u = run.sent / (VILLAGE.logs - 1);
    const hut = rng.int(0, run.huts.length - 1);
    // Not at a hut that is already lost.
    const aimed = run.huts[hut].stands ? run.huts[hut] : standing()[rng.int(0, standing().length - 1)];
    const from = Math.max(-4, Math.min(4, aimed.x + rng.range(-3.6, 3.6)));
    run.logs.push({ id: run.sent, hut: aimed, from, x: from, d: VILLAGE.top, pace: mix(VILLAGE.pace, u) * rng.range(0.9, 1.12) });
    run.sent += 1;
    nextLog += mix(VILLAGE.gap, u) * rng.range(0.8, 1.2);
  }

  run.press = function press() {
    if (run.mode !== 'playing' || run.reach !== null || !run.armed) return false;
    run.target = nearest();
    run.reach = 0;
    held = 0;
    return true;
  };

  run.release = function release() {
    if (run.reach === null) return false;
    const { x, d } = run.aim();
    const flight = VILLAGE.flight[0] + VILLAGE.flight[1] * (run.reach / VILLAGE.far);
    run.lances.push({ x, d, flight, left: flight });
    ready = run.time + VILLAGE.rearm;
    run.armed = false;
    run.cancel();
    emit('throw', {});
    return true;
  };

  run.cancel = function cancel() {
    run.reach = null;
    run.target = null;
    run.side = 0;
  };

  function land({ x, d }) {
    const struck = run.logs
      .map((log) => ({ log, off: Math.hypot(log.x - x, log.d - d) }))
      .filter(({ off }) => off <= VILLAGE.hit);
    if (!struck.length) {
      run.streak = 0;
      emit('miss', { x, d });
      return;
    }
    for (const { log, off } of struck) {
      const perfect = off <= VILLAGE.perfect;
      run.streak += 1;
      const pay = worth(run.streak) + (perfect ? VILLAGE.pay.perfect : 0);
      run.gold += pay;
      run.stopped += 1;
      run.logs.splice(run.logs.indexOf(log), 1);
      emit('hit', { x: log.x, d: log.d, perfect, pay, streak: run.streak });
    }
  }

  function finish() {
    run.mode = 'over';
    run.cancel();
    const saved = standing().length;
    run.gold += saved * VILLAGE.pay.hut;
    emit('over', { saved, stopped: run.stopped, gold: run.gold });
  }

  run.step = function step() {
    if (run.mode !== 'playing') return;
    run.time += TICK;
    run.armed = run.time >= ready;
    while (run.sent < VILLAGE.logs && run.time >= nextLog) send();
    for (const log of [...run.logs]) {
      log.d -= log.pace * TICK;
      log.x = log.from + (log.hut.x - log.from) * (1 - Math.max(0, log.d - VILLAGE.door) / (VILLAGE.top - VILLAGE.door));
      if (log.d > VILLAGE.door) continue;
      run.logs.splice(run.logs.indexOf(log), 1);
      if (log.hut.stands) emit('burn', { hut: run.huts.indexOf(log.hut) });
      log.hut.stands = false;
      run.streak = 0;
    }
    if (run.reach !== null) {
      // Out to its farthest and back again, so that waiting there for a log to come by is no use.
      held += TICK / VILLAGE.reach;
      run.reach = VILLAGE.far * (1 - Math.abs(1 - (held % 2)));
      if (!run.logs.includes(run.target) || !inReach(run.target)) run.target = nearest();
      run.side = run.aim().x;
    }
    for (const lance of [...run.lances]) {
      lance.left -= TICK;
      if (lance.left > 0) continue;
      run.lances.splice(run.lances.indexOf(lance), 1);
      land(lance);
    }
    const spent = run.sent === VILLAGE.logs && !run.logs.length && !run.lances.length;
    if (spent || !standing().length) finish();
  };

  return run;
}
