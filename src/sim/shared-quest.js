// The quest among friends: one road, one pot of gold, and the friends take turns like the heroes of a party. Every phone
// rides the same quest. Whoever's turn it is hops, and all the others are told of it, so it comes out the same for all.
import { TICK } from '../data/config.js';
import { createSimulation } from './simulation.js';

// All that anybody does goes into one list, in the words of stage-run.js. In the place of how long a hop was held stands
// one of these: a platform that gave way, the two answers to whether to ride on, and a rider whose phone is gone.
export const DID = { gaveWay: -1, goOn: -2, giveUp: -3, gone: -4 };
// Ticks that a friend is shown late, so that most of what they do is known in time.
const LATE = 12;
const HURRY = 16;
// Further behind than this there is nothing to see, so it is not shown.
const FAR = 300;

// `party` is who rides, in their order, and `me` which of them this phone is. `free` is how many continues cost nothing.
// `tell` is given all that is done here, and which it is in the list.
export function createSharedQuest(seed, { party, me, free = 0, tell = () => {} }) {
  const sim = createSimulation(seed);
  sim.setParty(party.length);
  sim.setFree(free);
  let log = [];
  let next = 0;
  let from = 0;
  let events = [];
  const { giveWay } = sim;

  const run = {
    id: 'quest',
    sim,
    seed,
    party,
    ticks: 0,
    over: false,
    finished: false,
    // Goes up whenever the picture has to start anew.
    jumps: 0,
    get told() { return log; },
    get mode() { return sim.mode; },
    get charge() { return sim.charge; },
    get streak() { return sim.score.streak; },
    get cur() { return sim.cur; },
    get reached() { return sim.reached; },
    get rider() { return party[sim.rider]; },
    get mine() { return run.rider === me; },
    get caughtUp() { return next === log.length; },

    press(lead = 0) {
      if (run.over || !run.mine || !run.caughtUp || !sim.pressStart(lead)) return false;
      from = run.ticks;
      return true;
    },

    release(lead = 0) {
      const at = sim.cur;
      if (!run.mine || !sim.pressEnd(lead)) return false;
      add([sim.holds.at(-1), at, run.ticks, from, sim.waits.at(-1)]);
      return true;
    },

    cancel() {
      if (run.mine) sim.pressCancel();
    },

    // Whether to ride on, from whoever leads.
    answer(yes) {
      if (sim.mode !== 'asking' || !run.caughtUp) return;
      add([yes ? DID.goOn : DID.giveUp, sim.cur, run.ticks, run.ticks, 0]);
      if (yes) sim.goOn();
      else sim.giveUp();
    },

    // The rider has been away for too long, and the next one takes over.
    passOver() {
      if (!run.caughtUp || !['idle', 'charging'].includes(sim.mode)) return;
      add([DID.gone, sim.cur, run.ticks, run.ticks, 0]);
      sim.passOver();
    },

    hear(i, entry) {
      if (i === log.length) log.push(entry);
    },

    // Everything a friend knows of. Whoever was away may lack some of it, or have made a hop nobody waited for.
    hearAll(theirs) {
      const k = log.findIndex((entry, i) => theirs[i] && String(entry) !== String(theirs[i]));
      if (k >= 0 ? theirs[k][0] !== DID.gone : theirs.length <= log.length) return;
      const far = k >= 0 || theirs.length > log.length + 3;
      log = theirs.slice();
      if (far) again();
    },

    // `now` is how many ticks the quest has gone on for.
    step(now) {
      if (now - run.ticks > FAR) {
        while (run.ticks < now - LATE && !run.over) one();
        events = events.filter((e) => ['results', 'grail'].includes(e.type));
        run.jumps += 1;
      }
      const until = run.mine && run.caughtUp ? now : now - LATE;
      for (let n = 0; n < HURRY && run.ticks < until; n++) one();
    },

    drain(fn) {
      const all = events;
      events = [];
      all.forEach(fn);
    },
  };

  function add(entry) {
    log.push(entry);
    next = log.length;
    tell(next - 1, entry);
  }

  // From the first platform, as far as is known. It is told all at once.
  function again() {
    sim.reset(seed);
    next = 0;
    run.ticks = 0;
    run.over = false;
    run.finished = false;
    events = [];
  }

  // Only the rider's own phone says when a platform gave way under them.
  sim.giveWay = () => {
    if (!run.mine || !run.caughtUp || !giveWay()) return false;
    add([DID.gaveWay, sim.cur, run.ticks, run.ticks, sim.waits.at(-1)]);
    return true;
  };

  function follow() {
    const [hold, , up, down, stood = 0] = log[next];
    if (run.ticks < down) return;
    if (hold === DID.goOn || hold === DID.giveUp) {
      if (sim.mode !== 'asking') return;
      next += 1;
      if (hold === DID.goOn) sim.goOn();
      else sim.giveUp();
      return;
    }
    if (sim.mode === 'idle') {
      if (hold === DID.gone) {
        next += 1;
        sim.passOver();
        return;
      }
      if (hold === DID.gaveWay) {
        next += 1;
        sim.waitFor(stood);
        giveWay();
        return;
      }
      sim.pressStart();
    }
    if (sim.mode !== 'charging' || sim.holdTime < hold - TICK || run.ticks < up) return;
    next += 1;
    sim.waitFor(stood);
    sim.holdTime = hold;
    sim.pressEnd();
  }

  function one() {
    if (next < log.length) follow();
    run.ticks += 1;
    sim.step();
    sim.drain((e) => {
      events.push(e);
      if (e.type !== 'results' && e.type !== 'grail') return;
      run.over = true;
      run.finished = e.type === 'grail';
    });
  }

  sim.drain((e) => events.push(e));
  return run;
}

// What each of them gets of the pot. Flags that cannot be split evenly are rounded up.
export function shareOf(run) {
  const n = run.party.length;
  return { gold: Math.floor(run.sim.score.total / n), prestige: Math.ceil(run.sim.haul.prestige / n) };
}
