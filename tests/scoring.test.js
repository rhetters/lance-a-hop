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

test('Rally doubles points, survives a miss, and lasts 8 landings more from the last perfect one', () => {
  const s = createScore();
  for (let i = 0; i < 5; i++) applyLanding(s, 'perfect');
  assert.equal(applyLanding(s, 'landed').points, 2);
  assert.equal(s.streak, 0);
  assert.equal(s.rallyLeft, 7);
  assert.equal(applyLanding(s, 'perfect').points, 4);
  assert.equal(s.rallyLeft, 8);
  for (let i = 0; i < 7; i++) assert.equal(applyLanding(s, 'landed').rallyEnded, false);
  assert.equal(applyLanding(s, 'landed').rallyEnded, true);
  assert.equal(applyLanding(s, 'landed').points, 1);
});

test('the pay of a streak never starts over before the streak ends', () => {
  const s = createScore();
  let last = 0;
  for (let i = 1; i <= 60; i++) {
    const { points } = applyLanding(s, 'perfect');
    assert.ok(points > last, `landing ${i} paid ${points} after ${last}`);
    assert.equal(points, i > 5 ? 4 * i : 2 * i);
    last = points;
  }
  applyLanding(s, 'landed');
  assert.equal(applyLanding(s, 'perfect').points, 4);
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
