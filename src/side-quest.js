// Joins Save the Village to the rest: its loop, the finger, its sounds, and the gold it pays.
import { TICK } from './data/config.js';
import { VILLAGE } from './data/side-quests.js';
import { createVillageRun, worth } from './sim/save-village.js';
import { freshSeed } from './sim/rng.js';
import { VillageField } from './render/village-field.js';
import { heroById } from './data/heroes.js';

const TITLE = 'Save the Village';

export function createSideQuest({ view, store, audio, ui, heroId, earned, open, leave }) {
  // Made when it is first wanted.
  let field = null;
  let run = createVillageRun(freshSeed());
  // True from the first log until the panel at the end.
  let on = false;
  let paused = false;
  let acc = 0;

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
    field.onEvent(e);
    if (e.type === 'throw') audio.release(0.6);
    if (e.type === 'hit') {
      audio.strike(e.streak);
      ui().earn(field.project(e.x, 1.1, e.d), e.pay, e.perfect);
    }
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
      field ||= new VillageField(view);
      field.fresh(heroById(heroId()));
      ui().showSide({ title: TITLE, line: 'Burning logs roll down upon the huts. Hold to aim thy lance, and let go to throw. A longer streak payeth more.', go: 'Begin' });
    },

    begin() {
      pay();
      run = createVillageRun(freshSeed());
      on = true;
      paused = false;
      acc = 0;
      field.fresh(heroById(heroId()));
      ui().showSide(null);
    },

    quit() {
      pay();
      paused = false;
      ui().showSide(null);
      leave();
    },

    down() {
      if (on && !paused && run.press()) audio.chargeStart();
    },

    up() {
      if (on && !paused && run.release()) audio.chargeStop();
    },

    cancel() {
      run.cancel();
      audio.chargeStop();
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
      field.render(run, paused ? 0 : dt, now);
    },

    resize() {
      field?.resize();
    },

    gold: () => run.gold,
    charge: () => (run.reach || 0) / VILLAGE.far,
    streak: () => (on ? [run.streak, worth(run.streak) === VILLAGE.pay.most] : [0, false]),
    // Not yet in the purse.
    owed: () => (on ? run.gold : 0),
    get run() {
      return run;
    },
  };
}
