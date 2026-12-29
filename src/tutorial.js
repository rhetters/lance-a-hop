// How to Play, for side-quest.js to run like any side quest: how it sounds, and which rules and which field it has.
import { TUTORIAL_WORDS } from './data/tutorial.js';
import { createTutorial } from './sim/tutorial.js';
import { TutorialField } from './render/tutorial-field.js';
import { buzz } from './platform/buzz.js';

export const tutorialGame = () => ({
  key: 'tutorial',
  kind: 'tutorial',
  // Nothing won here is kept, and what it counts is a score.
  practice: true,
  scores: true,
  lesson: TUTORIAL_WORDS,
  make: createTutorial,
  makeField: (view) => new TutorialField(view),
  charge: (run) => run.charge,
  // Too short a road to count the platforms of.
  hops: () => 0,
  hear(e, { audio, field, ui }) {
    if (e.type === 'release') audio.release(e.charge);
    if (e.type === 'land') {
      // Trumpets for everything done right, so also for a plain landing where that is what was asked.
      audio.land(e.kind, false);
      if (e.good && e.kind !== 'perfect') audio.hail();
      if (!e.good) audio.breakStreak();
      buzz(e.kind === 'perfect' ? 'perfect' : 'land');
      if (e.points > 0) ui.earn(field.spot(e), e.points, e.kind === 'perfect');
    }
    if (e.type === 'fall') {
      audio.chargeStop();
      audio.breakStreak();
      buzz('fall');
      if (e.kind === 'edge') audio.bump();
    }
    if (e.type === 'splash') audio.whack();
    if (e.type === 'relay') audio.relay();
    if (e.type === 'over') audio.fanfare();
  },
});
