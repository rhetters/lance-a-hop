// One stage of the quest as a race: the road's own rules, from the first platform of the stage to the first of the next.
// Whoever falls hops in again on the platform they fell from. It answers to the same words as a course in course.js.
import { TICK, WORLD } from '../data/config.js';
import { raceKind } from '../data/race.js';
import { createSimulation } from './simulation.js';

export function createStage(id, seed) {
  const { stage, last } = raceKind(id);
  const start = stage * WORLD.platformsPerWorld;
  const sim = createSimulation(seed, start);
  // There is always another try.
  sim.setParty(Infinity);
  let events = [];
  let from = 0;
  const { giveWay } = sim;

  const run = {
    id,
    sim,
    seed,
    ticks: 0,
    over: false,
    finished: false,
    quick: 1,
    // Every hop, as in course.js, with how long the hero had stood there. A hold of -1 is a platform that gave way.
    told: [],
    get mode() { return sim.mode; },
    get modeTime() { return sim.modeTime; },
    get holdTime() { return sim.holdTime; },
    get charge() { return sim.charge; },
    get pos() { return sim.pos; },
    get prev() { return sim.prev; },
    get streak() { return sim.score.streak; },
    get cur() { return sim.cur - start; },
    get reached() { return Math.min(last, sim.reached - start); },

    press(lead = 0) {
      if (run.over || !sim.pressStart(lead)) return false;
      from = run.ticks;
      return true;
    },

    release(lead = 0) {
      const at = run.cur;
      if (!sim.pressEnd(lead)) return false;
      run.told.push([sim.holds.at(-1), at, run.ticks, from, sim.waits.at(-1)]);
      return true;
    },

    cancel: () => sim.pressCancel(),

    step() {
      if (run.over) {
        sim.modeTime += TICK;
        return;
      }
      run.ticks += 1;
      sim.step();
      sim.drain((e) => {
        events.push(e);
        if (e.type === 'gaveWay') run.told.push([-1, e.index - start, run.ticks, run.ticks, sim.waits.at(-1)]);
      });
      if (sim.cur >= start + last && ['landing', 'grail'].includes(sim.mode)) finish();
    },

    drain(fn) {
      const all = events;
      events = [];
      all.forEach(fn);
    },

    // A friend's hero only falls through a platform when their own phone says so.
    follow() {
      sim.giveWay = () => false;
    },

    back(ticks) {
      sim.waitFor(sim.ticks - (run.ticks - ticks));
      run.ticks = ticks;
    },

    tell([hold, , , , stood = 0]) {
      sim.waitFor(stood);
      if (hold === -1) return void giveWay();
      sim.holdTime = hold;
      sim.pressEnd();
    },

    place(i) {
      const n = start + i;
      // The road behind is let go of, so whoever begins again needs a new one.
      if (n < sim.gen.base) sim.reset(seed, start);
      sim.cur = n;
      sim.reached = Math.max(sim.reached, n);
      sim.fall = null;
      sim.mode = 'idle';
      const { x, z } = sim.gen.get(n);
      Object.assign(sim.pos, { x, y: 0, z });
      Object.assign(sim.prev, sim.pos);
      const next = sim.gen.get(n + 1);
      const far = Math.hypot(next.x - x, next.z - z);
      Object.assign(sim.facing, { x: (next.x - x) / far, z: (next.z - z) / far });
    },
  };

  // Glad to be there, and turned to the one who watches.
  function finish() {
    run.over = true;
    run.finished = true;
    sim.mode = 'grail';
    sim.modeTime = 0;
    Object.assign(sim.facing, { x: -Math.SQRT1_2, z: Math.SQRT1_2 });
    events.push({ type: 'over', finished: true });
  }

  sim.drain((e) => events.push(e));
  return run;
}
