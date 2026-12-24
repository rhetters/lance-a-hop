// The rules of Save the Village. No screen and no sound, like the rest of src/sim. The leaderboard does not
// use it, so changing it needs nothing from the server.
import { TICK } from '../data/config.js';
import { VILLAGE } from '../data/side-quests.js';
import { mulberry32 } from './rng.js';

const mix = ([a, b], u) => a + (b - a) * u;

export function createVillageRun(seed) {
  const rng = mulberry32(seed);
  const run = {
    mode: 'playing',
    time: 0,
    gold: 0,
    stopped: 0,
    sent: 0,
    huts: VILLAGE.huts.map((x) => ({ x, stands: true })),
    logs: [],
    lances: [],
    // The log the throw is meant for, and how far up the hill it would go now, or null.
    target: null,
    reach: null,
  };
  let events = [];
  let nextLog = VILLAGE.wait;
  let ready = 0;
  const emit = (type, data) => events.push({ type, ...data });

  run.drain = (fn) => {
    const all = events;
    events = [];
    all.forEach(fn);
  };

  const standing = () => run.huts.filter((h) => h.stands);
  const inReach = (log) => log.d > VILLAGE.stand + 0.02;

  // The one that will be down first.
  function nearest() {
    return run.logs.filter(inReach).sort((a, b) => a.d / a.pace - b.d / b.pace)[0] || null;
  }

  // Where a throw of this length comes down: on the line from the hero to the log.
  run.aim = function aim() {
    const d = VILLAGE.stand + run.reach;
    const to = run.target;
    return { d, x: to ? to.x * Math.min(1.4, run.reach / Math.max(0.02, to.d - VILLAGE.stand)) : run.lastX || 0 };
  };

  function send() {
    const u = run.sent / (VILLAGE.logs - 1);
    const hut = rng.int(0, run.huts.length - 1);
    // Not at a hut that is already lost.
    const aimed = run.huts[hut].stands ? run.huts[hut] : standing()[rng.int(0, standing().length - 1)];
    const from = Math.max(-0.8, Math.min(0.8, aimed.x + rng.range(-0.7, 0.7)));
    run.logs.push({ id: run.sent, hut: aimed, from, x: from, d: 1, pace: mix(VILLAGE.pace, u) * rng.range(0.9, 1.12) });
    run.sent += 1;
    nextLog += mix(VILLAGE.gap, u) * rng.range(0.8, 1.2);
  }

  run.press = function press() {
    if (run.mode !== 'playing' || run.reach !== null || run.time < ready) return false;
    run.target = nearest();
    run.reach = 0;
    return true;
  };

  run.release = function release() {
    if (run.reach === null) return false;
    const { x, d } = run.aim();
    const flight = VILLAGE.flight[0] + VILLAGE.flight[1] * run.reach;
    run.lances.push({ x, d, flight, left: flight });
    ready = run.time + VILLAGE.rearm;
    run.cancel();
    emit('throw', {});
    return true;
  };

  run.cancel = function cancel() {
    run.reach = null;
    run.target = null;
  };

  function land({ x, d }) {
    const struck = run.logs
      .map((log) => ({ log, off: Math.hypot(log.x - x, log.d - d) }))
      .filter(({ off }) => off <= VILLAGE.hit);
    if (!struck.length) return emit('miss', { x, d });
    for (const { log, off } of struck) {
      const perfect = off <= VILLAGE.perfect;
      const pay = VILLAGE.pay[perfect ? 'perfect' : 'hit'];
      run.gold += pay;
      run.stopped += 1;
      run.logs.splice(run.logs.indexOf(log), 1);
      emit('hit', { x: log.x, d: log.d, perfect, pay });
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
    while (run.sent < VILLAGE.logs && run.time >= nextLog) send();
    for (const log of [...run.logs]) {
      log.d -= log.pace * TICK;
      log.x = log.from + (log.hut.x - log.from) * (1 - Math.max(0, log.d));
      if (log.d > 0) continue;
      run.logs.splice(run.logs.indexOf(log), 1);
      if (log.hut.stands) emit('burn', { hut: run.huts.indexOf(log.hut) });
      log.hut.stands = false;
    }
    if (run.reach !== null) {
      run.reach = Math.min(1 - VILLAGE.stand, run.reach + (TICK / VILLAGE.reach) * (1 - VILLAGE.stand));
      if (!run.logs.includes(run.target) || !inReach(run.target)) run.target = nearest();
      run.lastX = run.aim().x;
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
