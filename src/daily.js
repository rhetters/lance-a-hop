// The Daily Challenge, for side-quest.js to run like any side quest: which course is open, how it sounds and what it says.
import { DAILY } from './data/dailies.js';
import { closesAt, courseOf, createCourse, seedOf, turnOf } from './sim/course.js';
import { growth } from './sim/levels.js';
import { CourseField } from './render/course-field.js';
import { buzz } from './platform/buzz.js';

const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;

function timeLeft() {
  const now = Date.now();
  const left = closesAt(turnOf(now)) - now;
  if (left > DAY) return `New course in ${Math.ceil(left / DAY)} days.`;
  const hours = Math.ceil(left / HOUR);
  return `New course in ${hours} ${hours > 1 ? 'hours' : 'hour'}.`;
}

// For looking at one of the others, on the dev server: &daily=0 to 4.
const PICK = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('daily') : null;

// What happens on a course, as it sounds and feels. A race counts no points.
export function hearCourse(e, { audio, field, ui, counts = false }) {
  if (e.type === 'release') audio.release(e.charge);
  if (e.type === 'land') {
    audio.land(e.kind, true);
    if (e.points > 0) {
      buzz(e.kind === 'perfect' ? 'perfect' : 'land');
      if (counts) ui.earn(field.spot(), e.points, e.kind === 'perfect');
    }
  }
  if (e.type === 'trip') {
    audio.chargeStop();
    audio.breakStreak();
    audio.bump();
    buzz('fall');
  }
  if (e.type === 'rallyStart') buzz('rally');
  if (e.type === 'fall') {
    audio.chargeStop();
    audio.breakStreak();
    buzz('fall');
    if (e.kind === 'edge') audio.bump();
    if (e.drop) audio.plunge(e.hang);
  }
  if (e.type === 'splash') {
    if (e.wet) audio.sink();
    else audio.whack();
  }
  if (e.type === 'rise') audio.relay();
  if (e.type === 'lamps') audio.lamps(e.on);
  if (e.type === 'toll') audio.tick();
  if (e.type === 'bell') audio.chime();
  if (e.type === 'over' && e.finished) audio.fanfare();
}

export function dailyGame() {
  const turn = PICK === null ? turnOf(Date.now()) : Number(PICK);
  const course = courseOf(turn);
  return {
    key: `daily-${course.id}`,
    kind: 'daily',
    board: 'daily',
    // It counts points and pays no gold, which would be won too fast here.
    scores: true,
    name: course.name,
    how: course.line,
    line: `${course.line} ${timeLeft()}`,
    make: () => createCourse(course.id, seedOf(turn)),
    // A new course may have opened meanwhile.
    stale: () => PICK === null && turnOf(Date.now()) !== turn,
    idle: (run) => run.step(),
    makeField: (view) => new CourseField(view, course),
    keep(run, store) {
      const best = store.daily.turn === turn ? store.daily.best : 0;
      store.daily = { turn, best: Math.max(best, run.gold) };
      if (run.finished && !store.courses.includes(course.id)) store.courses.push(course.id);
      return best;
    },
    told: (run, hero) => (run.hops.length ? { turn, hero, hops: run.hops, ticks: run.ticks } : null),
    charge: (run) => run.charge,
    start(hero, ui, store) {
      ui.announce('Daily Challenge', course.name);
      ui.setRiders([hero.id], 0, [growth(store.xp[hero.id])]);
    },
    hear: (e, parts) => hearCourse(e, { ...parts, counts: true }),
    ending: (e) => (e.finished
      ? { title: 'Course finished', line: `All ${DAILY.last} platforms.` }
      : { title: course.name, line: `Platform ${e.hops} of ${DAILY.last}.` }),
  };
}
