import { RALLY, SCORE } from '../data/config.js';

// `streak` is how many perfect landings there have been in a row. Their pay climbs with it, and never starts over before it ends.
export function createScore() {
  return { total: 0, streak: 0, topStreak: 0, rallyLeft: 0, landings: 0 };
}

export function breakStreak(s) {
  s.streak = 0;
}

// Applies one landing. Returns { points, rallyStarted, rallyEnded }. A Rally goes on for as long as the streak does, so
// that a perfect landing never pays less than the one before it.
export function applyLanding(s, kind) {
  const rallyActive = s.rallyLeft > 0;
  let points = 0;
  if (kind === 'perfect') {
    s.streak += 1;
    points = SCORE.perfectStep * s.streak;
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
    s.rallyLeft = kind === 'perfect' ? RALLY.length : s.rallyLeft - 1;
    rallyEnded = s.rallyLeft === 0;
  } else if (s.streak >= RALLY.trigger) {
    s.rallyLeft = RALLY.length;
    rallyStarted = true;
  }
  return { points, rallyStarted, rallyEnded };
}
