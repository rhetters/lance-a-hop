// Runs a side quest for the rest of the game: its loop, the finger, pausing, and the gold it pays. What is
// particular to each one is in side-games.js.
import { TICK } from './data/config.js';
import { heroById } from './data/heroes.js';
import { GAMES } from './side-games.js';
import { freshSeed } from './sim/rng.js';

export function createSideQuest({ view, store, audio, ui, heroId, earned, open, leave }) {
  // Each field is made when it is first wanted.
  const fields = {};
  let game = null;
  let field = null;
  let run = null;
  let hero = null;
  // True from the start until the panel at the end.
  let on = false;
  let paused = false;
  let acc = 0;

  function setOut() {
    hero = heroById(heroId());
    run = game.rules(freshSeed());
    field.fresh(hero, game.rivals?.(hero));
  }

  // Whatever has been earned is kept, however the quest ends.
  function pay() {
    if (!on) return;
    on = false;
    audio.chargeStop();
    store.gold += run.gold;
    store.onRoad = 0;
    store[game.best] = Math.max(store[game.best], run.gold);
    earned();
  }

  function handle(e) {
    field.onEvent(e);
    game.hear(e, { audio, field, hero, ui: ui() });
    if (e.type !== 'over') return;
    const best = store[game.best];
    pay();
    audio.results(e.gold > best);
    if (e.gold) audio.treasure();
    const { title, line } = game.ending(e);
    ui().showSide({ title, line: `${line} ${e.gold > best ? 'Thy best yet.' : `Thy best is ${best}.`}`, pay: e.gold, go: 'Again' });
  }

  return {
    choose() {
      ui().chooseSide(Object.entries(GAMES).map(([id, g]) => ({ id, name: g.name, best: store[g.best] })));
    },

    offer(id) {
      game = GAMES[id];
      field = fields[id] ||= game.makeField(view);
      setOut();
      open();
      field.resize();
      ui().showSide({ title: game.name, line: game.line, go: 'Begin' });
    },

    begin() {
      pay();
      setOut();
      on = true;
      paused = false;
      acc = 0;
      ui().showSide(null);
      game.start?.(hero, ui());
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
      this.cancel();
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
        // Thrown with the finger still down.
        if (run.down) audio.chargeStop();
      }
      field.render(run, paused ? 0 : dt, now);
    },

    resize() {
      field?.resize();
    },

    gold: () => run.gold,
    charge: () => game.charge(run),
    streak: () => (on ? [run.streak, game.onFire(run)] : [0, false]),
    // Not yet in the purse.
    owed: () => (on ? run.gold : 0),
    // For looking closer, on the dev server.
    get field() {
      return field;
    },
    get run() {
      return run;
    },
  };
}
