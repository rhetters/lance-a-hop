// A friend in a race, as their phone tells of them. Only the hops are sent, and as a hop always comes out the same, the
// hero here does all that it did there, a moment later.
import { TICK } from '../data/config.js';
import { createCourse } from './course.js';

// Ticks that the hero is seen to brace before a hop whose hold is over already.
const BRACE = 5;

export function createRival(seed) {
  const run = createCourse('race', seed);
  // What was told, in order: how long a hop was held, and from which platform.
  let hops = [];
  let next = 0;
  let braced = 0;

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

    step() {
      if (run.over) return void run.step();
      // Whoever has fallen behind what was told hurries after it.
      const behind = hops.length - next;
      for (let n = behind > 3 ? 8 : behind > 1 ? 2 : 1; n > 0 && !run.over; n--) one();
      return undefined;
    },
  };

  function one() {
    if (run.mode === 'idle' && next < hops.length) {
      const at = hops[next][1];
      if (run.cur !== at) {
        run.place(at);
        rival.moved += 1;
      }
      run.press();
      braced = 0;
    }
    if (run.mode === 'charging') {
      braced += 1;
      if (next >= hops.length) run.cancel();
      else if (braced > Math.min(BRACE, hops[next][0] / TICK)) {
        run.tell(hops[next][0]);
        next += 1;
      }
    }
    run.step();
  }

  return rival;
}
