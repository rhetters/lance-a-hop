// A friend in a race, as their phone tells of them. Only the hops are sent, each with the ticks on which it was begun
// and made, and as a hop always comes out the same, the hero here does all that it did there, a moment later.
import { raceKind } from '../data/race.js';
import { createCourse } from './course.js';
import { createStage } from './stage-run.js';

// Ticks that a friend is shown late, so that most of what they do is known in time.
const LATE = 12;
// The most ticks in one go, for whoever has to catch up.
const HURRY = 16;

export const createRun = (kind, seed, lane = 0) => (raceKind(kind).stage === undefined ? createCourse(kind, seed, true, lane) : createStage(kind, seed));

export function createRival(kind, seed, lane = 0) {
  const run = createRun(kind, seed, lane);
  run.follow?.();
  // What was told, in order: how long a hop was held, from which platform, and the ticks of its end and its beginning.
  let hops = [];
  let next = 0;
  let seen = 0;

  const rival = {
    run,
    // How often the hero had to be put right, and whether a hop was lost on the way.
    moved: 0,
    gap: false,

    hear(i, hop) {
      if (i > hops.length) {
        rival.gap = true;
        return;
      }
      // One told before means that they closed the game and have begun again.
      hops.length = i;
      next = Math.min(next, i);
      hops.push(hop);
    },

    hearAll(all) {
      hops = all.slice();
      next = Math.min(next, hops.length);
      rival.gap = false;
    },

    // `now` is how many ticks the race has gone on for.
    step(now) {
      const more = Math.min(HURRY, now - seen);
      seen = now;
      if (run.over) for (let n = 0; n < more; n++) run.step();
      for (let n = 0; n < HURRY && !run.over && run.ticks < now - LATE; n++) one();
    },
  };

  function one() {
    const hop = hops[next];
    if (hop && run.mode === 'idle') {
      const [hold, at, , down] = hop;
      if (run.cur !== at) {
        run.place(at);
        rival.moved += 1;
      }
      if (run.ticks >= down) {
        // News that came late: back to when it was, and then a hurry.
        if (run.ticks > down) run.back(down);
        if (hold === -1) {
          run.tell(hop);
          next += 1;
        } else run.press();
      }
    }
    if (run.mode === 'charging') {
      if (!hop) run.cancel();
      else if (run.ticks >= hop[2]) {
        run.tell(hop);
        next += 1;
      }
    }
    run.step();
  }

  return rival;
}
