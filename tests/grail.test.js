import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { createGenerator } from '../src/sim/generation.js';
import { WORLDS, isOpen } from '../src/data/worlds.js';
import { JUMP, QUEST, SCENE } from '../src/data/config.js';
import { hopTo, distanceToNext } from './helpers.js';

function until(sim, done, limit = 900) {
  const events = [];
  for (let i = 0; i < limit && !done(events); i++) {
    sim.step();
    sim.drain((e) => events.push(e));
  }
  return events;
}

test('the Grail stands on the last platform of the Heavens and nothing else does', () => {
  assert.equal(QUEST.last, 399);
  const gen = createGenerator(3);
  for (let i = 0; i <= QUEST.last; i++) gen.get(i);
  const p = gen.get(QUEST.last);
  assert.equal(WORLDS[p.world].name, 'Heavens');
  assert.ok(!p.pickup && !p.royal && p.kind !== 'gate');
});

test('reaching it pays 1,000 once, and half as much again on everything if nobody fell, and the hero stays there until the player leaves', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = createSimulation(seed, QUEST.last - 3);
    const events = [];
    for (let i = 0; i < 3; i++) events.push(...hopTo(sim, distanceToNext(sim)));
    assert.equal(sim.cur, QUEST.last);
    const earned = events.filter((e) => e.type === 'land').reduce((n, e) => n + e.points, 0);
    assert.equal(sim.score.total, Math.round((earned + 1000) * 1.5));
    const [won, ...more] = events.filter((e) => e.type === 'grail');
    assert.equal(more.length, 0);
    assert.deepEqual([won.earned, won.points, won.flawless, won.score], [earned, 1000, true, sim.score.total]);
    assert.equal(sim.pressStart(), false);
    const rest = until(sim, () => false, 1800);
    assert.equal(sim.mode, 'grail');
    assert.ok(!rest.some((e) => e.type === 'results'));
  }
});

test('one fall on the way, by any of the party, and the gold is not multiplied', () => {
  for (const party of [1, 2]) {
    const sim = createSimulation(2, QUEST.last - 3);
    sim.setParty(party);
    sim.setFree(1);
    sim.score.total = 500;
    hopTo(sim, distanceToNext(sim) - sim.gen.get(sim.cur + 1).r - 0.3);
    sim.suspend();
    sim.goOn();
    sim.suspend();
    const events = [];
    for (let i = 0; i < 3; i++) events.push(...hopTo(sim, distanceToNext(sim)));
    const won = events.find((e) => e.type === 'grail');
    assert.equal(won.flawless, false);
    assert.equal(won.score, won.earned + 1000);
  }
});

test('the hop to the Grail is a full charge from middle to middle', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const sim = createSimulation(seed, QUEST.last - 1);
    assert.ok(Math.abs(distanceToNext(sim) - JUMP.Dmax) < 1e-6);
    // Holding on past full makes no difference.
    sim.pressStart();
    sim.holdTime = JUMP.chargeTime * 2;
    sim.pressEnd();
    const events = until(sim, (e) => e.some((x) => x.type === 'land' || x.type === 'fall'));
    assert.equal(events.find((e) => e.type === 'land')?.kind, 'perfect', `seed ${seed}`);
  }
});

test('open platforms are all of the Heavens and two stretches of the Cinder Keep', () => {
  const open = (index) => isOpen({ index, world: Math.floor(index / 40) });
  for (let i = 0; i < 320; i++) assert.equal(open(i), false);
  for (let i = 360; i < 400; i++) assert.equal(open(i), true);
  const keep = Array.from({ length: 40 }, (_, i) => open(320 + i));
  assert.ok(!keep[0] && !keep[39] && keep.includes(true) && keep.includes(false));
});

test('a miss over open air falls out of sight, and a miss over ground still lands', () => {
  for (const [start, drop] of [[10, false], [365, true], [332, true], [322, false], [290, false]]) {
    for (const short of [0.35, 0.8]) {
      const sim = createSimulation(9, start);
      const p = sim.gen.get(start + 1);
      const gap = distanceToNext(sim);
      const events = hopTo(sim, Math.max(sim.gen.get(start).r + 0.35, gap - p.r - short));
      const fall = events.find((e) => e.type === 'fall');
      if (!fall) continue;
      assert.equal(fall.drop, drop, `platform ${start}`);
      const rest = until(sim, (e) => e.some((x) => x.type === 'results'));
      assert.equal(rest.some((e) => e.type === 'splash'), !drop);
      assert.equal(rest.some((e) => e.type === 'gone'), drop);
      if (drop) assert.ok(sim.pos.y < -10);
      else assert.ok(Math.abs(sim.pos.y - SCENE.hazardY) < 1e-6);
    }
  }
});
