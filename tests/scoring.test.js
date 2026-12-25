import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScore, applyLanding } from '../src/sim/scoring.js';

test('normal landing scores 1 and breaks the streak', () => {
  const s = createScore();
  applyLanding(s, 'perfect');
  const r = applyLanding(s, 'landed');
  assert.equal(r.points, 1);
  assert.equal(s.streak, 0);
  assert.equal(s.total, 3);
});

test('consecutive perfects score 2, 4, 6, 8', () => {
  const s = createScore();
  const pts = [1, 2, 3, 4].map(() => applyLanding(s, 'perfect').points);
  assert.deepEqual(pts, [2, 4, 6, 8]);
});

test('same-platform landing scores 0 and breaks the streak', () => {
  const s = createScore();
  applyLanding(s, 'perfect');
  const r = applyLanding(s, 'same');
  assert.equal(r.points, 0);
  assert.equal(s.streak, 0);
});

test('Rally triggers on the fifth perfect, never on the fourth', () => {
  const s = createScore();
  for (let i = 0; i < 4; i++) assert.equal(applyLanding(s, 'perfect').rallyStarted, false);
  assert.equal(s.rallyLeft, 0);
  assert.equal(applyLanding(s, 'perfect').rallyStarted, true);
  assert.equal(s.rallyLeft, 8);
});

test('Rally doubles points, lasts 8 landings, survives misses, and starts the pay over at the end', () => {
  const s = createScore();
  for (let i = 0; i < 5; i++) applyLanding(s, 'perfect');
  assert.equal(applyLanding(s, 'landed').points, 2);
  assert.equal(s.streak, 0);
  assert.equal(s.rallyLeft, 7);
  assert.equal(applyLanding(s, 'perfect').points, 4);
  for (let i = 0; i < 4; i++) applyLanding(s, 'perfect');
  assert.equal(s.streak, 5);
  assert.ok(s.rallyLeft > 0, 'still active and did not retrigger');
  applyLanding(s, 'perfect');
  const last = applyLanding(s, 'perfect');
  assert.equal(last.rallyEnded, true);
  assert.equal(s.rallyLeft, 0);
  assert.equal(s.streak, 7, 'the streak itself goes on');
  assert.equal(s.topStreak, 7);
  assert.equal(applyLanding(s, 'perfect').points, 2);
});

test('the streak counts every perfect landing in a row, however many Rallies it holds', () => {
  const s = createScore();
  const seen = Array.from({ length: 30 }, () => {
    applyLanding(s, 'perfect');
    return s.streak;
  });
  assert.deepEqual(seen, seen.map((_, i) => i + 1));
  assert.equal(s.topStreak, 30);
  applyLanding(s, 'landed');
  assert.equal(s.streak, 0);
});
