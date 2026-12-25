import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { replayQuest, retell } from '../src/sim/replay.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { isThin, twistAt } from '../src/sim/twists.js';
import { mulberry32 } from '../src/sim/rng.js';
import { JUMP, QUEST, TWIST, WORLD } from '../src/data/config.js';
import { WORLDS } from '../src/data/worlds.js';
import { distanceToNext, hopTo } from './helpers.js';

const startOf = (twist) => WORLDS.findIndex((w) => w.twist === twist) * WORLD.platformsPerWorld;

// Rides on by perfect hops to the first platform that `wanted` says yes to.
function rideTo(sim, wanted) {
  while (!wanted(sim.gen.get(sim.cur))) hopTo(sim, distanceToNext(sim));
  return sim;
}

function waitForFall(sim, most) {
  let seconds = 0;
  while (sim.mode === 'idle' && seconds < most) {
    sim.step();
    seconds += 1 / 60;
  }
  return seconds;
}

test('the first stages, the Mine and the start of every stage are as they were', () => {
  for (const at of [0, 45, 90, 130, 170, 250]) {
    const sim = createSimulation(3, at);
    assert.equal(sim.timeLeft(), Infinity);
    assert.equal(waitForFall(sim, 20) >= 20, true);
    assert.equal(sim.ticks, 0);
  }
  for (const twist of ['sink', 'ice', 'crumble', 'drift']) assert.equal(twistAt(createSimulation(3, startOf(twist)).gen.get(startOf(twist))), null);
});

test('a platform of the Marsh goes under in its time, even while bracing', () => {
  const sim = rideTo(createSimulation(8, startOf('sink')), twistAt);
  assert.ok(Math.abs(waitForFall(sim, 20) - TWIST.sink.time) < 0.05);
  assert.equal(sim.mode, 'falling');
  assert.equal(sim.fall.wet, true);
  const other = rideTo(createSimulation(8, startOf('sink')), twistAt);
  other.pressStart();
  for (let i = 0; i < 60 * TWIST.sink.time + 1; i++) other.step();
  assert.notEqual(other.mode, 'charging');
});

test('only thin ice breaks, and the next of the party stands on it afresh', () => {
  const sim = createSimulation(8, startOf('ice'));
  sim.setParty(2);
  rideTo(sim, (p) => twistAt(p) && !isThin(sim.gen, p));
  assert.equal(sim.timeLeft(), Infinity);
  rideTo(sim, (p) => isThin(sim.gen, p));
  const at = sim.cur;
  waitForFall(sim, 10);
  while (sim.mode !== 'idle') sim.step();
  assert.equal(sim.cur, at);
  assert.equal(sim.rider, 1);
  assert.ok(sim.timeLeft() > TWIST.ice.time - 0.1);
});

test('the road crumbles sooner for those who dawdle', () => {
  const sim = rideTo(createSimulation(8, startOf('crumble')), twistAt);
  assert.equal(Math.round(sim.timeLeft()), TWIST.crumble.most);
  for (let i = 0; i < 180; i++) sim.step();
  const before = sim.timeLeft();
  hopTo(sim, distanceToNext(sim));
  assert.ok(sim.timeLeft() < TWIST.crumble.most);
  assert.ok(sim.timeLeft() > before);
});

test('clouds drift while the hero waits, hold still for the hop, and are never out of reach', () => {
  let moved = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const sim = createSimulation(seed, startOf('drift'));
    while (sim.cur < QUEST.last) {
      const next = sim.gen.get(sim.cur + 1);
      const from = { x: next.x, z: next.z };
      let far = 0;
      // The hero stands anywhere on the platform, so the longest is from its far edge.
      for (let i = 0; i < 170; i++) {
        sim.step();
        far = Math.max(far, distanceToNext(sim));
      }
      if (next.x !== from.x || next.z !== from.z) moved += 1;
      assert.ok(far <= JUMP.Dmax + 1e-9, `seed ${seed}, platform ${next.index}: ${far}`);
      sim.pressStart(-chargeForDistance(distanceToNext(sim)) * JUMP.chargeTime);
      sim.pressEnd();
      const held = next.x;
      while (sim.mode === 'flying') sim.step();
      assert.equal(next.x, held);
      assert.equal(sim.cur, next.index, `seed ${seed}`);
      while (sim.mode === 'landing') sim.step();
    }
  }
  assert.ok(moved > 60 * 12, `only ${moved} moved`);
});

// Plays the whole road as people do, slow at times, so that platforms do give way.
function wander(seed) {
  const rnd = mulberry32(seed + 5).next;
  const sim = createSimulation(seed);
  sim.setParty(3);
  sim.setFree(2);
  const over = () => ['results', 'grail'].includes(sim.mode);
  let gave = 0;
  while (!over()) {
    if (sim.mode === 'idle') {
      const wait = rnd() < 0.02 ? 400 : Math.floor(rnd() * 70);
      for (let i = 0; i < wait && sim.mode === 'idle'; i++) sim.step();
      if (sim.pressStart(rnd() / 60)) {
        const hold = chargeForDistance(distanceToNext(sim) + (rnd() - 0.5) * 0.4) * JUMP.chargeTime;
        while (sim.mode === 'charging' && sim.holdTime + 1 / 60 < hold) sim.step();
        sim.pressEnd(rnd() / 60);
      }
    }
    sim.step();
    sim.goOn();
    if (sim.continued === 2 && sim.mode === 'asking') sim.giveUp();
    sim.drain((e) => {
      gave += e.type === 'gaveWay';
    });
  }
  return { sim, gave };
}

test('a quest through every twist is told again to the same score', () => {
  let gave = 0;
  let most = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const ridden = wander(seed);
    const { party, free, holds, waits } = ridden.sim;
    gave += ridden.gave;
    most = Math.max(most, ridden.sim.reached);
    const crew = [[0, ['lance', 'uther', 'merlin'].slice(0, party)]];
    const told = replayQuest(JSON.parse(JSON.stringify({ seed, start: 0, free, holds, waits, crew })));
    assert.deepEqual([told.score, told.hops], [ridden.sim.score.total, ridden.sim.reached], `seed ${seed}`);
  }
  assert.ok(gave > 10 && most === QUEST.last, `${gave} gave way, farthest ${most}`);
});

test('a quest cut short stands again where it was', () => {
  const { sim } = wander(4);
  const cut = Math.floor(sim.holds.length * 0.8);
  const run = { party: 3, free: 2, holds: sim.holds.slice(0, cut), waits: sim.waits.slice(0, cut) };
  const again = createSimulation(4);
  assert.equal(retell(again, run), true);
  assert.ok(['idle', 'asking'].includes(again.mode));
  assert.deepEqual(again.holds, run.holds);
  assert.equal(retell(createSimulation(4), { ...run, waits: run.waits.map(() => 9999) }), false);
});
