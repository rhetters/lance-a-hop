import { RALLY, SCORE } from '../data/config.js';

export function createScore() {
  return { total: 0, streak: 0, topStreak: 0, rallyLeft: 0, landings: 0 };
}

// Applies one landing. Returns { points, rallyStarted, rallyEnded }.
export function applyLanding(s, kind) {
  const rallyActive = s.rallyLeft > 0;
  let points = 0;
  if (kind === 'perfect') {
    s.streak += 1;
    points = SCORE.perfectStep * s.streak;
  } else if (kind === 'landed') {
    s.streak = 0;
    points = SCORE.normal;
  } else {
    s.streak = 0;
  }
  if (rallyActive) points *= SCORE.rallyMultiplier;
  s.total += points;
  s.landings += 1;
  if (s.streak > s.topStreak) s.topStreak = s.streak;
  let rallyStarted = false;
  let rallyEnded = false;
  if (rallyActive) {
    s.rallyLeft -= 1;
    if (s.rallyLeft === 0) {
      rallyEnded = true;
      s.streak = 0;
    }
  } else if (s.streak >= RALLY.trigger) {
    s.rallyLeft = RALLY.length;
    rallyStarted = true;
  }
  return { points, rallyStarted, rallyEnded };
}
