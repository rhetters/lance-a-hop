import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { hopTo, distanceToNext } from './helpers.js';

function fallOnce(sim) {
  const seen = hopTo(sim, distanceToNext(sim) + 1.6);
  for (let i = 0; i < 400 && !['idle', 'results'].includes(sim.mode); i++) {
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
