// How to Play: the road's own rules on a road of its own, one step after another. Whoever does not do what a step asks
// begins it again at once. It answers to the same words as a side quest, and nothing of it is kept.
import { TICK } from '../data/config.js';
import { TUTORIAL } from '../data/tutorial.js';
import { AXES, createGenerator } from './generation.js';
import { breakStreak } from './scoring.js';
import { createSimulation } from './simulation.js';

// What each step asks of a landing, and what is said once it is done.
const STEPS = [
  { how: 'hop', praise: 'well' },
  { how: 'far', praise: 'well' },
  { how: 'center', center: true, praise: 'double' },
  { how: 'streak', center: true, row: TUTORIAL.streak, praise: 'row' },
];

// Platforms look as on any quest, but stand in even steps, and there is nothing on them.
function evenRoad(seed) {
  const looks = createGenerator(seed);
  const list = [];
  const make = (n) => {
    const before = list[n - 1];
    const axis = n % 2;
    const gap = n ? TUTORIAL.gaps[n - 1] ?? TUTORIAL.even : 0;
    const x = n ? before.x + AXES[axis].x * gap : 0;
    const z = n ? before.z + AXES[axis].z * gap : 0;
    return { ...looks.get(n), x, z, axis, gap, r: TUTORIAL.radius, type: 0, kind: 'normal', royal: false, pickup: false };
  };
  return {
    seed,
    base: 0,
    get(n) {
      while (list.length <= n) list.push(make(list.length));
      return list[n];
    },
    // It is short, and the hero may be sent back.
    release() {},
  };
}

export function createTutorial() {
  const sim = createSimulation(TUTORIAL.seed);
  sim.gen = evenRoad(TUTORIAL.seed);
  Object.assign(sim.facing, AXES[1]);
  // There is always another try.
  sim.setParty(Infinity);

  let events = [];
  let step = 0;
  // The platform this step begins on.
  let from = 0;
  // Ticks until the hero is sent back, or until it is all over. Nothing can be pressed meanwhile.
  let back = 0;
  let end = 0;
  // What went wrong last, until it goes right.
  let slip = '';
  let praise = 0;
  // Ticks since the last word of praise went by itself. A tap meant for it may come a moment late.
  let since = Infinity;

  const ticks = (seconds) => Math.round(seconds / TICK);

  const run = {
    sim,
    over: false,
    get mode() { return sim.mode; },
    get charge() { return sim.charge; },
    get streak() { return sim.score.streak; },
    // What is counted on the screen, by the road's own numbers.
    get gold() { return sim.score.total; },
    // The platform to land in the center of, or null.
    get target() { return STEPS[step].center && !end && !run.over ? sim.gen.get(sim.cur + 1) : null; },
    step: advance,

    // Over a word of praise a tap only brings what comes after it, or the player would hop past that unread.
    press(lead) {
      if (end) {
        // The cards come next, and the finger must be up by then or the same tap would press one.
        end = Math.min(end, ticks(TUTORIAL.late));
        return false;
      }
      if (praise > 0) {
        praise = 0;
        return false;
      }
      return since >= ticks(TUTORIAL.late) && !back && !run.over && sim.pressStart(lead);
    },
    release: (lead) => sim.pressEnd(lead),
    cancel: () => sim.pressCancel(),

    // Which words are on the ribbon.
    how() {
      if (praise > 0) return STEPS[end ? step : step - 1].praise;
      return slip || STEPS[step].how;
    },

    drain(fn) {
      const all = events;
      events = [];
      all.forEach(fn);
    },
  };

  // Whether the hop was too short or too long for the platform it aimed at.
  function tooShort() {
    const { sx, sz, D } = sim.hop;
    const to = sim.gen.get(sim.cur + 1);
    return D < Math.hypot(to.x - sx, to.z - sz);
  }

  function landed(e, short) {
    const { center, row = 1 } = STEPS[step];
    const good = e.kind === 'perfect' || (!center && e.kind === 'landed');
    events.push({ ...e, good });
    if (!good) {
      slip = center && e.kind !== 'same' ? (short ? 'before' : 'past') : 'short';
      praise = 0;
      back = ticks(TUTORIAL.stands);
      return;
    }
    slip = '';
    if (center && sim.score.streak < row) return;
    praise = ticks(TUTORIAL.praise);
    if (step === STEPS.length - 1) {
      end = ticks(TUTORIAL.end);
      praise = end;
      return;
    }
    step += 1;
    from = sim.cur;
    // A center hit by luck before it was asked for must not raise what is then called double.
    if (STEPS[step].row === undefined) breakStreak(sim.score);
  }

  function sendBack() {
    back = 0;
    sim.cur = from;
    // Hops in as the next of a party would.
    sim.passOver();
  }

  function advance() {
    if (run.over) return;
    // Worked out before the landing, which moves the hero on.
    const short = sim.mode === 'flying' && tooShort();
    sim.step();
    since += 1;
    if (praise > 0 && (praise -= 1) === 0) since = 0;
    if (back && (back -= 1) === 0) sendBack();
    // Not left lying as long as on a quest.
    if (sim.mode === 'falling' && sim.fall.down && sim.fall.t >= sim.fall.thud + TUTORIAL.lies) sendBack();
    sim.drain((e) => {
      if (e.type === 'land') return landed(e, short);
      if (e.type === 'fall') {
        slip = short ? 'short' : 'long';
        praise = 0;
      }
      events.push(e);
    });
    if (end && (end -= 1) === 0) {
      run.over = true;
      events.push({ type: 'over' });
    }
  }

  sim.drain((e) => events.push(e));
  return run;
}
