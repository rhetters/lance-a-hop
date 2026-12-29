import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEEDS } from '../src/data/deeds.js';
import { GROWTH, HEROES } from '../src/data/heroes.js';
import { addTo, deedsDone, emptyTally, levelAt, recordOf, recordOfTally, standing } from '../src/sim/record.js';
import { load } from '../src/platform/save.js';

function saveFrom(saved) {
  globalThis.window = { localStorage: { getItem: () => JSON.stringify(saved) } };
  try {
    return load();
  } finally {
    delete globalThis.window;
  }
}

test('every deed is its own and counts something that both the phone and the server keep', () => {
  assert.equal(new Set(DEEDS.map((d) => d.id)).size, DEEDS.length);
  assert.equal(new Set(DEEDS.map((d) => d.name)).size, DEEDS.length);
  const [own, told] = [recordOf(saveFrom({})), recordOfTally(emptyTally())];
  for (const d of DEEDS) {
    assert.ok(d.goal > 0 && Number.isInteger(own[d.count]), d.id);
    assert.ok(d.points > 0 && Number.isInteger(told[d.count]), d.id);
  }
});

test('a new player is level 1 with no deeds, and an old save is given what it has earned', () => {
  const fresh = recordOf(saveFrom({}));
  assert.deepEqual(deedsDone(fresh), []);
  assert.deepEqual(standing(fresh), { level: 1, u: 0, left: 0, need: 10, points: 0 });
  const old = recordOf(saveFrom({ farthest: 399, grail: true, best: 3500, topStreak: 12, runs: 40, tier: 4, xp: { lance: 300 } }));
  const names = deedsDone(old).map((d) => d.id);
  for (const id of ['river', 'heavens', 'grail', 'gold3000', 'streak10', 'runs10', 'kingdom', 'hero10']) assert.ok(names.includes(id), id);
  assert.ok(standing(old).level > 8);
});

test('the level only ever goes up with deeds and heroes', () => {
  const low = recordOf(saveFrom({}));
  let before = 0;
  for (const levels of [0, 5, 20, 100, 882]) {
    const { level, u } = standing({ ...low, levels });
    assert.ok(level >= before && u >= 0 && u <= 1);
    before = level;
  }
});

test('a level begins where the bar of the one before is full', () => {
  let points = 0;
  for (let level = 1; level < 30; level++) {
    const at = levelAt(points);
    assert.deepEqual([at.level, at.left], [level, 0]);
    assert.equal(levelAt(points + at.need - 0.01).level, level);
    points += at.need;
  }
  assert.deepEqual([levelAt(points).level, levelAt(points).u], [30, 1]);
});

test('level 30 is the highest, and takes nearly every achievement', () => {
  const all = Object.fromEntries(DEEDS.map((d) => [d.count, d.goal]));
  const levels = HEROES.length * (GROWTH.most - 1);
  const top = standing({ ...all, levels });
  assert.deepEqual([top.level, top.u], [30, 1]);
  assert.equal(standing({ ...all, levels: 1e6 }).level, 30);
  // The dragon came later, and took nobody's level away.
  assert.equal(standing({ ...all, levels, dragon: 0 }).level, 30);
  for (const d of DEEDS.filter((d) => d.id !== 'dragon')) {
    assert.equal(standing({ ...all, levels, dragon: 0, [d.count]: d.goal - 1 }).level < 30, true, d.id);
  }
});

test('the server tells Camelot by who rode, how many together and with what', () => {
  const { tier: before, ...old } = emptyTally();
  assert.equal(before, 0);
  const town = (tally) => [recordOfTally(tally).tier, recordOfTally(tally).people];
  assert.deepEqual(town({ ...old, xp: { lance: 9 } }), [0, 1], 'counted before the town was');
  assert.deepEqual(town(addTo({ ...old, xp: { lance: 9 }, courses: [] }, { tier: 2, xp: { uther: 4 } })), [3, 2], 'the Keep stands in a City');
  assert.deepEqual(town({ ...old, xp: { arthur: 1 } }), [4, 1], 'a king needs a Kingdom');
  assert.deepEqual(town(addTo(emptyTally(), { tier: 4 })), [4, 0]);
});

test('what came of each ride is added up', () => {
  const tally = emptyTally();
  addTo(tally, { runs: 1, farthest: 90, perfects: 4, xp: { lance: 30 }, course: null });
  addTo(tally, { runs: 1, farthest: 50, perfects: 2, xp: { lance: 30, uther: 5 }, course: 'tower' });
  addTo(tally, { course: 'tower' });
  const { runs, farthest, perfects, courses, topLevel } = recordOfTally(tally);
  assert.deepEqual([runs, farthest, perfects, courses], [2, 90, 6, 1]);
  assert.ok(topLevel > 1);
});
