import { test } from 'node:test';
import assert from 'node:assert/strict';
import { KINGDOM } from '../src/data/kingdom.js';
import { BUILDINGS, HEROES } from '../src/data/heroes.js';
import { giveTo, mayGive, newKingdom, openStep } from '../src/sim/kingdom.js';

const rich = () => ({ gold: 1e7, wood: 1e7, stone: 1e7, prestige: 1e7 });

test('only those with the Grail, every building and every person may give', () => {
  const save = { grail: true, built: BUILDINGS.map((b) => b.id), recruited: HEROES.map((h) => h.id) };
  assert.ok(mayGive(save));
  assert.ok(!mayGive({ ...save, grail: false }));
  assert.ok(!mayGive({ ...save, built: save.built.slice(1) }));
  assert.ok(!mayGive({ ...save, recruited: save.recruited.slice(1) }));
});

test('a gift takes no more than the player has, nor than there is room for', () => {
  const kingdom = newKingdom();
  const save = { ...rich(), wood: 7 };
  assert.equal(giveTo(kingdom, save, 'wood', 50).given, 7);
  assert.equal(save.wood, 0);
  assert.equal(giveTo(kingdom, save, 'wood', 50).given, 0);
  assert.equal(giveTo(kingdom, save, 'gold', 1e6).given, KINGDOM[0].needs.gold);
  assert.equal(save.gold, 1e7 - KINGDOM[0].needs.gold);
  assert.deepEqual(kingdom.own, kingdom.filled);
});

test('a step is done when all four are full, and the reserved one takes nothing', () => {
  const kingdom = newKingdom();
  const save = rich();
  for (const [i, step] of KINGDOM.filter((s) => !s.reserved).entries()) {
    const grew = Object.keys(step.needs).map((res) => giveTo(kingdom, save, res, step.needs[res]).grew);
    assert.deepEqual(grew, [false, false, false, true]);
    assert.equal(kingdom.step, i + 1);
    assert.equal(kingdom.filled.gold, 0);
  }
  assert.equal(openStep(kingdom), null);
  assert.deepEqual(giveTo(kingdom, save, 'gold', 100), { given: 0, grew: false });
});
