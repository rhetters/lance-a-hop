// The side quests there are: what each says, how it sounds, and which rules and which field it has.
import { BRIGADE, JOUST, VILLAGE } from './data/side-quests.js';
import { HEROES } from './data/heroes.js';
import { createVillageRun } from './sim/save-village.js';
import { createJoust } from './sim/joust.js';
import { createBrigade } from './sim/bucket-brigade.js';
import { VillageField } from './render/village-field.js';
import { JoustField } from './render/joust-field.js';
import { BrigadeField } from './render/brigade-field.js';

const rivalsOf = (hero) => HEROES.filter((h) => h.id !== hero.id);

export const GAMES = {
  village: {
    name: 'Save the Village',
    line: 'Burning logs roll down upon the huts. Hold to aim thy lance, and let go to throw. A longer streak payeth more.',
    best: 'villageBest',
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
        title: e.saved === all ? 'The village is safe' : e.saved ? 'The fire is out' : 'The village is lost',
        line: `${e.stopped} of ${VILLAGE.logs} logs stopped, ${e.saved} of ${all} huts saved.`,
      };
    },
  },

  joust: {
    name: 'The Joust',
    line: 'Hold to lower thy lance, and let go when thy rival rideth into the ring. Too soon or too late, and thou art thrown.',
    best: 'joustBest',
    rules: createJoust,
    makeField: (view) => new JoustField(view),
    rivals: rivalsOf,
    charge: (run) => run.force(),
    // How often the hero may still fall, shown like the party on the road.
    start(hero, ui) {
      ui.setRiders(Array(JOUST.falls).fill(hero.id), 0, 0, 0);
    },
    hear(e, { audio, field, ui, hero }) {
      if (e.type === 'rival') {
        ui.announce(e.round + 1, rivalsOf(hero)[e.round].name, 'Rival');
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
        ui.setRiders(Array(JOUST.falls).fill(hero.id), e.falls, 0, 0);
      }
    },
    ending(e) {
      return {
        title: e.thrown === JOUST.rivals ? 'Champion of the lists' : e.thrown ? 'Well ridden' : 'A sore day',
        line: `${e.thrown} of ${JOUST.rivals} rivals thrown.`,
      };
    },
  },

  brigade: {
    name: 'Bucket Brigade',
    line: 'Thou turnest from fire to fire. Press when thou facest the one thou wouldst quench, hold to throw farther, and let go.',
    best: 'brigadeBest',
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
        title: e.saved === all ? 'Every hut stands' : e.saved ? 'The fires are out' : 'Naught but ashes',
        line: `${e.out} fires put out, ${e.saved} of ${all} huts saved.`,
      };
    },
  },
};
