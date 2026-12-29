// The side quests there are: what each says, how it sounds, and which rules and which field it has.
import { BRIGADE, DRAGON, JOUST, SIDE_QUESTS, VILLAGE } from './data/side-quests.js';
import { HEROES } from './data/heroes.js';
import { freshSeed } from './sim/rng.js';
import { createVillageRun } from './sim/save-village.js';
import { createJoust } from './sim/joust.js';
import { createBrigade } from './sim/bucket-brigade.js';
import { createDragon } from './sim/dragon.js';
import { VillageField } from './render/village-field.js';
import { JoustField } from './render/joust-field.js';
import { BrigadeField } from './render/brigade-field.js';
import { DragonField } from './render/dragon-field.js';
import { buzz } from './platform/buzz.js';
import { dailyGame } from './daily.js';
import { tutorialGame } from './tutorial.js';

const rivalsOf = (hero) => HEROES.filter((h) => h.id !== hero.id);

const GAMES = {
  village: {
    line: 'Burning logs are rolling towards the huts. Hold to aim your lance, and let go to throw. Longer streaks pay more.',
    rules: createVillageRun,
    makeField: (view) => new VillageField(view),
    charge: (run) => (run.reach || 0) / VILLAGE.far,
    hear(e, { audio, field, ui }) {
      if (e.type === 'throw') audio.release(0.6);
      if (e.type === 'hit') {
        audio.strike(e.streak);
        ui.earn(field.project(e.x, 1.1, e.d), e.pay, e.perfect);
      }
      if (e.type === 'miss') {
        audio.breakStreak();
        audio.bump();
      }
      if (e.type === 'burn') audio.whack();
    },
    ending(e) {
      const all = VILLAGE.huts.length;
      return {
        title: e.saved === all ? 'The city is safe' : e.saved ? 'The fire is out' : 'The city is lost',
        line: `${e.stopped} of ${VILLAGE.logs} logs stopped, ${e.saved} of ${all} huts saved.`,
      };
    },
  },

  joust: {
    line: 'Hold to lower your lance, and let go when your rival is in the ring. Green is a perfect hit. Too soon or too late, and you fall.',
    rules: createJoust,
    makeField: (view) => new JoustField(view),
    rivals: rivalsOf,
    charge: (run) => run.force(),
    // What a new player is told on the first rivals.
    lesson: { show: 'Press and hold\nto lower your lance.', hold: 'Keep holding until\nthe ring turns green.', now: 'The ring is green.\nLet go now.' },
    // How often the hero may still fall, shown like the party on the road.
    start(hero, ui) {
      ui.setRiders(Array(JOUST.falls).fill(hero.id), 0);
    },
    hear(e, { audio, field, ui, hero }) {
      if (e.type === 'rival') {
        ui.announce(`Rival ${e.round + 1}`, rivalsOf(hero)[e.round].name);
        audio.arrive();
      }
      if (e.type === 'thrust') audio.release(e.force);
      if (e.type === 'spur') audio.spur();
      if (e.type === 'hit') {
        audio.whack();
        audio.strike(e.streak);
        ui.earn(field.project(1.1, 1.3, e.d), e.pay, e.perfect);
      }
      if (e.type === 'graze') {
        audio.breakStreak();
        audio.bump();
      }
      if (e.type === 'fall') {
        audio.breakStreak();
        audio.whack();
        ui.setRiders(Array(JOUST.falls).fill(hero.id), e.falls);
      }
    },
    ending(e) {
      return {
        title: e.thrown === JOUST.rivals ? 'Champion of the joust' : e.thrown ? 'Well ridden' : 'A rough day',
        line: `${e.thrown} of ${JOUST.rivals} rivals thrown.`,
      };
    },
  },

  brigade: {
    line: 'You turn from fire to fire. Press when you face the one you want, hold to throw farther, and let go.',
    rules: createBrigade,
    makeField: (view) => new BrigadeField(view),
    charge: (run) => (run.reach || 0) / BRIGADE.far,
    hear(e, { audio, field, ui }) {
      if (e.type === 'throw') audio.release(0.5);
      if (e.type === 'hit') {
        audio.splash('water');
        audio.strike(e.streak);
        ui.earn(field.project(e.x, 1.1, e.d), e.pay, e.perfect);
      }
      if (e.type === 'miss') {
        audio.splash('water');
        audio.breakStreak();
      }
      if (e.type === 'burn') {
        audio.breakStreak();
        audio.whack();
      }
    },
    ending(e) {
      const all = BRIGADE.huts.length;
      return {
        title: e.saved === all ? 'Every hut stands' : e.saved ? 'The fires are out' : 'Only ashes remain',
        line: `${e.out} fires put out, ${e.saved} of ${all} huts saved.`,
      };
    },
  },

  dragon: {
    line: 'Hop up to the ballista and tap as fast as you can.',
    rules: createDragon,
    makeField: (view) => new DragonField(view),
    charge: (run) => run.charge,
    foe: (run) => ({ health: run.health / DRAGON.health, balls: run.balls, ...run.bar() }),
    hear(e, { audio, field, ui }) {
      if (e.type === 'release') audio.release(e.charge);
      if (e.type === 'landed') {
        audio.land(e.kind);
        if (e.points) {
          buzz(e.kind === 'perfect' ? 'perfect' : 'land');
          ui.earn(field.project(e.x, e.y + 1.1, e.z), e.points, e.kind === 'perfect');
        }
        if (e.posted) audio.crank();
        if (e.home) audio.step();
      }
      if (e.type === 'rallyStart') buzz('rally');
      if (e.type === 'fall') {
        audio.breakStreak();
        buzz('fall');
        if (e.kind === 'edge') audio.bump();
      }
      if (e.type === 'splash' || e.type === 'crash') {
        audio.whack();
        audio.splash('grass');
      }
      if (e.type === 'back') audio.release(1);
      if (e.type === 'settle') audio.release(0.1);
      if (e.type === 'shot') audio.shoot(e.part === 2, e.combo);
      if (e.type === 'hit') {
        audio.scales(e.combo);
        buzz('land');
        if (e.pay) ui.earn(field.spot(), e.pay, false);
      }
      if (e.type === 'pour') ui.pourFlame();
      if (e.type === 'blow') audio.roar(1);
      if (e.type === 'blast') {
        audio.blast();
        if (!e.safe) {
          audio.breakStreak();
          buzz('fall');
        }
      }
      if (e.type === 'slain') {
        audio.roar(0.7, 1.5);
        audio.topples(1.25);
        audio.fanfare();
        buzz('grail');
        ui.earn(field.spot(), e.pay, true);
      }
    },
    ending: (e) => (e.slain ? { title: 'The dragon is slain', line: 'The kingdom can sleep in peace.' } : { title: 'The dragon wins', line: 'Try again.', lost: true }),
  },
};

// Writes down what the player does and on which tick, for the leaderboard to tell again.
function recorded(run, seed, taught) {
  const touches = [];
  const told = { seed, taught, touches, ticks: 0 };
  let inside = false;
  for (const name of ['press', 'release', 'cancel']) {
    const act = run[name];
    run[name] = () => {
      // A release may drop the finger itself, and will again when it is told.
      if (inside) return act();
      touches.push([told.ticks, name]);
      inside = true;
      const done = act();
      inside = false;
      return done;
    };
  }
  const { step } = run;
  run.step = () => {
    told.ticks += 1;
    step();
  };
  run.told = told;
  return run;
}

export function gameOf(id) {
  if (id === 'daily') return dailyGame();
  if (id === 'tutorial') return tutorialGame();
  const game = { ...GAMES[id], ...SIDE_QUESTS[id] };
  return {
    ...game,
    key: id,
    kind: 'side',
    make(store) {
      const seed = freshSeed();
      // Only The Joust has a lesson. It is given until it has been learned once.
      const taught = !!game.lesson && !store.joustLearned;
      return recorded(game.rules(seed, taught), seed, taught);
    },
    keep(run, store) {
      const best = store[game.best];
      store[game.best] = Math.max(best, run.gold);
      if (run.slain) store.dragonSlain = 1;
      return best;
    },
    told: (run) => (run.told.ticks ? { id, ...run.told } : null),
  };
}
