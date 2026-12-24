import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROWTH } from '../src/data/heroes.js';
import { growth, learn } from '../src/sim/levels.js';

test('levels start at one, and each takes more than the last', () => {
  assert.deepEqual(growth(), { level: 1, u: 0 });
  assert.equal(growth(GROWTH.first - 1).level, 1);
  assert.deepEqual(growth(GROWTH.first), { level: 2, u: 0 });
  assert.equal(growth(GROWTH.first * 2).level, 2);
  assert.deepEqual(growth(1e9), { level: GROWTH.most, u: 1 });
});

test('a perfect landing teaches more, and only whoever made it', () => {
  const save = { xp: {} };
  learn(save, 'lance', false);
  learn(save, 'merlin', true);
  assert.deepEqual(save.xp, { lance: GROWTH.landing, merlin: GROWTH.perfect });
  save.xp.lance = GROWTH.first - 1;
  assert.equal(learn(save, 'lance', false), true, 'a new level');
  assert.equal(learn(save, 'lance', false), false);
});
