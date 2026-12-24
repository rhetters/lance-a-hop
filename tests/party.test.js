import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { CONTINUE } from '../src/data/config.js';
import { freeContinues } from '../src/sim/progress.js';
import { hopTo, distanceToNext } from './helpers.js';

function fallOnce(sim) {
  // Into the gap, just short of the next one.
  const seen = hopTo(sim, distanceToNext(sim) - sim.gen.get(sim.cur + 1).r - 0.3);
  for (let i = 0; i < 400 && !['idle', 'asking', 'results'].includes(sim.mode); i++) {
    sim.step();
    sim.drain((e) => seen.push(e));
  }
  return seen.map((e) => e.type);
}

test('each of the party takes over where the last one stood, and the run ends with the last', () => {
  const sim = createSimulation(5);
  sim.setParty(3);
  for (let i = 0; i < 6; i++) hopTo(sim, distanceToNext(sim));
  const gold = sim.score.total;
  const at = sim.cur;
  for (const rider of [1, 2]) {
    const seen = fallOnce(sim);
    assert.ok(seen.includes('relay') && seen.includes('joined') && !seen.includes('results'));
    assert.equal(sim.mode, 'idle');
    assert.equal(sim.rider, rider);
    assert.equal(sim.cur, at);
    assert.deepEqual([sim.pos.x, sim.pos.z], [sim.gen.get(at).x, sim.gen.get(at).z]);
    assert.equal(sim.score.total, gold, 'the gold goes on');
    assert.equal(sim.score.streak, 0, 'the streak does not');
  }
  assert.ok(hopTo(sim, distanceToNext(sim)).some((e) => e.type === 'land' && e.kind === 'perfect'));
  assert.ok(fallOnce(sim).includes('results'));
  sim.reset(9);
  assert.equal(sim.rider, 0);
});

test('a lone hero ends the run at the first fall', () => {
  assert.ok(fallOnce(createSimulation(5)).includes('results'));
});

test('leaving the game in the middle of a relay comes back to a hero ready to hop', () => {
  for (const wait of [1, 20, 60, 75]) {
    const sim = createSimulation(5);
    sim.setParty(2);
    hopTo(sim, distanceToNext(sim) + 1.6);
    for (let i = 0; i < wait; i++) sim.step();
    sim.suspend();
    assert.equal(sim.mode, 'idle', `after ${wait}`);
    assert.equal(sim.rider, 1);
  }
});

// Rides until the quest has earned this much.
function earn(sim, gold) {
  while (sim.score.total < gold) hopTo(sim, distanceToNext(sim));
}

test('when all have fallen, the party can ride on from there for gold, twice at most', () => {
  const sim = createSimulation(5);
  sim.setParty(2);
  earn(sim, 1200);
  for (const [k, price] of CONTINUE.prices.entries()) {
    assert.ok(fallOnce(sim).includes('relay'), 'the second of the party comes first');
    const { cur, score: { total } } = sim;
    assert.ok(fallOnce(sim).includes('ask'));
    for (let i = 0; i < 300; i++) sim.step();
    assert.equal(sim.mode, 'asking', 'it waits for an answer');
    sim.goOn();
    sim.goOn();
    sim.suspend();
    assert.deepEqual([sim.mode, sim.cur, sim.rider, sim.continued, sim.score.total], ['idle', cur, 0, k + 1, total - price]);
    earn(sim, 2000);
  }
  fallOnce(sim);
  assert.ok(fallOnce(sim).includes('results'), 'no third time');
  sim.reset(9);
  assert.equal(sim.continued, 0);
});

test('without gold enough the quest just ends, and an offer can be turned down', () => {
  const poor = createSimulation(5);
  hopTo(poor, distanceToNext(poor));
  assert.ok(fallOnce(poor).includes('results'));
  const sim = createSimulation(5);
  earn(sim, 300);
  const { total } = sim.score;
  assert.ok(!fallOnce(sim).includes('results'));
  sim.giveUp();
  assert.deepEqual([sim.mode, sim.score.total], ['results', total]);
});

test('the town makes the same two continues free, and does not add any', () => {
  for (const free of [1, 2]) {
    const sim = createSimulation(5);
    sim.setFree(free);
    earn(sim, 1200);
    for (const [k, price] of CONTINUE.prices.entries()) {
      const { total } = sim.score;
      fallOnce(sim);
      sim.goOn();
      sim.suspend();
      assert.equal(sim.score.total, total - (k < free ? 0 : price));
    }
    assert.ok(fallOnce(sim).includes('results'));
  }
});

test('leaving the game in the last fall comes back to the question', () => {
  for (let wait = 1; wait < 260; wait += 7) {
    const sim = createSimulation(5, 43);
    sim.setFree(1);
    hopTo(sim, distanceToNext(sim) + 1.6);
    for (let i = 0; i < wait; i++) sim.step();
    sim.suspend();
    assert.deepEqual([sim.mode, sim.cur, sim.continued], ['asking', 43, 0], `after ${wait}`);
  }
});

test('the Kingdom gives one free continue and the Round Table a second', () => {
  assert.equal(freeContinues({ tier: 3, built: ['vault'] }), 0);
  assert.equal(freeContinues({ tier: 4, built: [] }), 1);
  assert.equal(freeContinues({ tier: 4, built: ['roundTable'] }), 2);
});
