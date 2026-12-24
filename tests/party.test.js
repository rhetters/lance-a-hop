import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { checkpoints } from '../src/sim/progress.js';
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

test('a checkpoint brings the whole party back to the start of the stage, as often as there are any', () => {
  for (const count of [1, 2]) {
    const sim = createSimulation(5, 43);
    sim.setParty(2);
    sim.setCheckpoints(count);
    for (let i = 0; i < 6; i++) hopTo(sim, distanceToNext(sim));
    const { x, z } = sim.gen.get(48);
    const gold = sim.score.total;
    for (let k = 1; k <= count; k++) {
      assert.ok(!fallOnce(sim).includes('return'), 'the second of the party comes first');
      const seen = fallOnce(sim);
      assert.ok(seen.includes('veil') && seen.includes('return') && !seen.includes('results'));
      assert.deepEqual([sim.mode, sim.cur, sim.rider, sim.returned], ['idle', 40, 0, k]);
      assert.equal(sim.reached, 49);
      assert.equal(sim.score.total, gold, 'the gold goes on');
    }
    assert.deepEqual([sim.gen.get(48).x, sim.gen.get(48).z], [x, z], 'the road is the same');
    fallOnce(sim);
    assert.ok(fallOnce(sim).includes('results'));
    sim.reset(9);
    assert.equal(sim.returned, 0);
  }
});

test('bundles and arches are had once, also when the road is ridden twice', () => {
  const sim = createSimulation(5, 40);
  sim.setGather({ wood: 2, stone: 2 });
  sim.setCheckpoints(1);
  const ride = () => {
    for (let i = 0; i < 25; i++) hopTo(sim, distanceToNext(sim));
    return { ...sim.haul };
  };
  const first = ride();
  assert.ok(first.wood + first.stone > 0 && first.prestige > 0);
  fallOnce(sim);
  assert.equal(sim.cur, 40);
  assert.deepEqual(ride(), first);
});

test('leaving the game while going back to a checkpoint comes back ready to hop', () => {
  for (let wait = 1; wait < 260; wait += 7) {
    const sim = createSimulation(5, 43);
    sim.setCheckpoints(1);
    hopTo(sim, distanceToNext(sim) + 1.6);
    for (let i = 0; i < wait; i++) sim.step();
    sim.suspend();
    assert.deepEqual([sim.mode, sim.cur, sim.returned], ['idle', 40, 1], `after ${wait}`);
  }
});

test('the Kingdom gives one checkpoint and the Round Table a second', () => {
  assert.equal(checkpoints({ tier: 3, built: ['vault'] }), 0);
  assert.equal(checkpoints({ tier: 4, built: [] }), 1);
  assert.equal(checkpoints({ tier: 4, built: ['roundTable'] }), 2);
});
