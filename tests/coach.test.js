import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FARES, HEROES, TIERS } from '../src/data/heroes.js';
import { WORLD } from '../src/data/config.js';
import { coachStops, payFare, returnFare } from '../src/sim/progress.js';
import { createSimulation } from '../src/sim/simulation.js';

const player = (more) => ({ party: [], xp: {}, gold: 0, fare: 0, farthest: 0, grail: false, ...more });

test('there is a fare for every stage, each dearer than the last', () => {
  assert.equal(FARES.length, WORLD.count);
  assert.deepEqual(FARES, [...FARES].sort((a, b) => a - b));
  assert.equal(FARES[0], 0);
});

test('the coach goes only where the player has been, for the full fare', () => {
  assert.equal(coachStops(player({ gold: 9999 })).length, 1);
  assert.deepEqual(coachStops(player({ gold: 100, farthest: 85 })).map((s) => s.enough), [true, true, false]);
  assert.equal(coachStops(player({ grail: true })).length, WORLD.count);
  const rich = player({ gold: 99999, farthest: 85 });
  assert.equal(payFare(rich, 3).ok, false, 'gold does not open a stage never reached');
  assert.equal(rich.gold, 99999);
  const p = player({ gold: 350, farthest: 85 });
  assert.equal(payFare(p, 3).ok, false);
  assert.equal(payFare(p, 2).ok, true);
  assert.deepEqual([p.gold, p.fare], [50, 300]);
  assert.equal(payFare(p, 1).ok, false);
  returnFare(p);
  assert.deepEqual([p.gold, p.fare], [350, 0]);
});

test('every level in the party takes a hundredth off the fare, and never more than 90', () => {
  const fares = (more) => coachStops(player({ farthest: 85, ...more })).map((s) => s.fare);
  // 48 learned is level 5.
  assert.deepEqual(fares({ party: ['lance'], xp: { lance: 48 } }), [0, 95, 285]);
  assert.deepEqual(fares({ party: ['lance', 'galahop'], xp: { lance: 48 } }), [0, 94, 282]);
  assert.deepEqual(fares({ party: ['galahop'], xp: { lance: 48 } }), [0, 99, 297], 'only those who ride count');
  const most = Math.max(...TIERS.map((t) => t.party));
  const party = HEROES.slice(0, most).map((h) => h.id);
  assert.deepEqual(fares({ party, xp: Object.fromEntries(party.map((id) => [id, 1e6])) }), [0, 10, 30]);
  const p = player({ party: ['lance'], xp: { lance: 48 }, gold: 95, farthest: 85 });
  assert.equal(payFare(p, 1).ok, true);
  assert.deepEqual([p.gold, p.fare], [0, 95]);
  returnFare(p);
  assert.equal(p.gold, 95);
});

test('a quest by coach begins on the first platform of its stage, and says so', () => {
  const sim = createSimulation(5);
  sim.reset(6, 80);
  assert.deepEqual([sim.start, sim.cur, sim.gen.get(80).world], [80, 80, 2]);
  sim.reset(7);
  assert.equal(sim.start, 0);
});
