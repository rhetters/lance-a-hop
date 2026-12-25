import { RALLY, SCORE } from '../data/config.js';

// `streak` is how many perfect landings there have been in a row, for the player to see. `step` is how far
// their pay has climbed, which starts over after each Rally.
export function createScore() {
  return { total: 0, streak: 0, step: 0, topStreak: 0, rallyLeft: 0, landings: 0 };
}

export function breakStreak(s) {
  s.streak = 0;
  s.step = 0;
}

// Applies one landing. Returns { points, rallyStarted, rallyEnded }. With `climbs` a Rally goes on for as long as the
// streak does, so that a landing never pays less than the one before it: for the Daily, where no gold is made.
export function applyLanding(s, kind, climbs = false) {
  const rallyActive = s.rallyLeft > 0;
  let points = 0;
  if (kind === 'perfect') {
    s.streak += 1;
    s.step += 1;
    points = SCORE.perfectStep * s.step;
  } else {
    breakStreak(s);
    if (kind === 'landed') points = SCORE.normal;
  }
  if (rallyActive) points *= SCORE.rallyMultiplier;
  s.total += points;
  s.landings += 1;
  if (s.streak > s.topStreak) s.topStreak = s.streak;
  let rallyStarted = false;
  let rallyEnded = false;
  if (rallyActive) {
    s.rallyLeft = climbs && kind === 'perfect' ? RALLY.length : s.rallyLeft - 1;
    if (s.rallyLeft === 0) {
      rallyEnded = true;
      s.step = 0;
    }
  } else if (s.step >= RALLY.trigger) {
    s.rallyLeft = RALLY.length;
    rallyStarted = true;
  }
  return { points, rallyStarted, rallyEnded };
}
