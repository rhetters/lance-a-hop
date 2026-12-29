// Runs a side quest for the rest of the game: its loop, the finger, pausing, and the gold it pays. What is
// particular to each one is in side-games.js.
import { TICK } from './data/config.js';
import { heroById } from './data/heroes.js';
import { gameOf } from './side-games.js';

export function createSideQuest({ view, store, audio, ui, heroId, earned, played, landed, rode, marks, taught, open, leave }) {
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
  let last = 0;
  // The seed of what is seen behind the panel. The first go is played on the very same ground.
  let seen;

  function setOut(seed) {
    hero = heroById(heroId());
    run = game.make(store, seed);
    field.fresh(hero, game.rivals?.(hero));
  }

  // The time since the last tick, for those that count it.
  const lead = () => Math.min(TICK * 3, acc + Math.min(0.05, (performance.now() - last) / 1000));

  // Whatever has been earned is kept, however the quest ends.
  function pay() {
    if (!on) return 0;
    on = false;
    audio.chargeStop();
    if (game.practice) return 0;
    if (!game.scores) store.gold += run.gold;
    store.onRoad = 0;
    if (game.kind === 'side') played(game.key);
    const best = game.keep(run, store);
    const told = game.told(run, hero.id);
    if (told) rode(game.kind, told, run.gold);
    earned();
    return best;
  }

  function handle(e) {
    field.onEvent(e);
    game.hear(e, { audio, field, hero, ui: ui() });
    if (e.type === 'land' && e.points > 0 && !game.practice) landed(e, hero.id);
    if (e.type === 'learned') {
      store.joustLearned = true;
      earned();
    }
    if (e.type !== 'over') return;
    const best = pay();
    if (game.practice) return void taught();
    const { title, line, lost } = game.ending(e);
    audio.results(e.gold > best && !lost);
    if (e.gold && !game.scores) audio.treasure();
    const tops = e.gold > best && !lost ? 'Your best yet.' : `Your best is ${Math.max(best, e.gold)}.`;
    ui().showSide({ title, line: `${line} ${tops}`, pay: e.gold, points: game.scores, sum: e.sum, go: 'Again', board: game.board, marks: marks() });
  }

  // Gets one ready, and shows it.
  function enter(id) {
    game = gameOf(id);
    field = fields[game.key] ||= game.makeField(view);
    setOut();
    seen = run.told?.seed;
    open();
    field.resize();
    ui().countPoints(!!game.scores);
  }

  return {
    // How to Play needs no panel before it.
    teach() {
      enter('tutorial');
      this.begin();
    },

    // `first` is what a newcomer to it is told instead.
    offer(id, first = null) {
      enter(id);
      ui().showSide(first ? { ...first, line: `${first.line} ${game.how}`, marks: marks() } : { title: game.name, line: game.line, go: 'Begin', board: game.board, marks: marks() });
    },

    begin() {
      pay();
      if (game.stale?.()) return void this.offer('daily');
      setOut(seen);
      seen = undefined;
      on = true;
      paused = false;
      acc = 0;
      ui().showSide(null);
      game.start?.(hero, ui(), store);
    },

    quit() {
      pay();
      paused = false;
      field.away?.();
      ui().showSide(null);
      ui().setSpeed(null);
      ui().setFoe(null);
      leave();
    },

    down() {
      if (on && !paused && run.press(lead())) audio.chargeStart();
    },

    up() {
      if (on && !paused && run.release(lead())) audio.chargeStop();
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
      last = performance.now();
      if (!paused) {
        acc = Math.min(acc + dt, TICK * 8);
        while (acc >= TICK) {
          if (!on) game.idle?.(run);
          else run.step();
          acc -= TICK;
        }
        run.drain(handle);
        // Thrown with the finger still down.
        if (run.down) audio.chargeStop();
      }
      field.render(run, paused ? 0 : dt, now, paused ? 1 : acc / TICK);
      ui().setClock(on ? run.left ?? null : null);
      ui().setSpeed(on && run.id === 'race' ? run.speed : null);
      ui().setFoe(on && game.foe ? game.foe(run) : null);
    },

    resize() {
      field?.resize();
    },

    isDaily: () => game?.kind === 'daily',
    isTutorial: () => !!game?.practice,

    // How far along the course, where there is one.
    word: () => game.word,
    hops: () => (game.hops ? game.hops(run) : run.reached || 0),

    // What to tell the player to do now, and in what words.
    lesson() {
      const how = on && !paused && game.lesson ? run.how() : '';
      return [how, game.lesson];
    },

    gold: () => run.gold,
    charge: () => game.charge(run),
    streak: () => (on && run.streak) || 0,
    // Not yet in the purse.
    owed: () => (on && !game.scores ? run.gold : 0),
    // For looking closer, on the dev server.
    get field() {
      return field;
    },
    get run() {
      return run;
    },
  };
}
