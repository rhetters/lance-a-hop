// Joins Save the Village to the rest: its loop, its finger, its sounds, and the gold it pays.
import { TICK } from './data/config.js';
import { VILLAGE } from './data/side-quests.js';
import { createVillageRun } from './sim/save-village.js';
import { freshSeed } from './sim/rng.js';
import { createVillageView } from './ui/village-game.js';
import { bindInput } from './platform/input.js';

const TITLE = 'Save the Village';

export function createSideQuest({ store, audio, ui, heroId, earned, open, leave }) {
  const canvas = document.getElementById('field');
  const view = createVillageView(canvas);
  let run = createVillageRun(freshSeed());
  // True from the first log until the panel at the end.
  let on = false;
  let paused = false;
  let acc = 0;

  bindInput(canvas, {
    down() {
      if (on && !paused && run.press()) audio.chargeStart();
    },
    move() {},
    up() {
      audio.unlock();
      if (!on || paused) return;
      if (run.release()) audio.chargeStop();
    },
    cancel() {
      run.cancel();
      audio.chargeStop();
    },
  });

  // Whatever has been earned is kept, however the quest ends.
  function pay() {
    if (!on) return;
    on = false;
    audio.chargeStop();
    store.gold += run.gold;
    store.onRoad = 0;
    store.villageBest = Math.max(store.villageBest, run.gold);
    earned();
  }

  function handle(e) {
    view.onEvent(e);
    if (e.type === 'throw') audio.release(0.6);
    if (e.type === 'hit') audio.land(e.perfect ? 'perfect' : 'landed');
    if (e.type === 'miss') {
      audio.breakStreak();
      audio.bump();
    }
    if (e.type === 'burn') audio.whack();
    if (e.type === 'over') {
      const best = store.villageBest;
      pay();
      audio.results(e.gold > best);
      if (e.gold) audio.treasure();
      const all = VILLAGE.huts.length;
      ui().showSide({
        title: e.saved === all ? 'The village is safe' : e.saved ? 'The fire is out' : 'The village is lost',
        line: `${e.stopped} of ${VILLAGE.logs} logs stopped, ${e.saved} of ${all} huts saved. ${e.gold > best ? 'Thy best yet.' : `Thy best is ${best}.`}`,
        pay: e.gold,
        go: 'Again',
      });
    }
  }

  return {
    offer() {
      run = createVillageRun(freshSeed());
      open();
      view.fresh();
      ui().showSide({ title: TITLE, line: 'Burning logs roll down upon the huts. Hold to aim thy lance, and let go to throw it.', go: 'Begin' });
    },

    begin() {
      pay();
      run = createVillageRun(freshSeed());
      on = true;
      paused = false;
      acc = 0;
      view.fresh();
      ui().showSide(null);
    },

    quit() {
      pay();
      paused = false;
      ui().showSide(null);
      leave();
    },

    pause() {
      if (!on || paused) return false;
      paused = true;
      run.cancel();
      audio.chargeStop();
      return true;
    },

    resume() {
      paused = false;
    },

    frame(dt, now) {
      if (on && !paused) {
        acc = Math.min(acc + dt, TICK * 8);
        while (acc >= TICK) {
          run.step();
          acc -= TICK;
        }
        run.drain(handle);
      }
      view.draw(run, heroId(), paused ? 0 : dt, now);
    },

    resize() {
      if (!canvas.hidden) view.resize();
    },

    gold: () => run.gold,
    charge: () => run.reach || 0,
    // Not yet in the purse.
    owed: () => (on ? run.gold : 0),
    get run() {
      return run;
    },
  };
}
