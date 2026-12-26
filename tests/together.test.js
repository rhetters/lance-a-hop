import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUMP, TICK } from '../src/data/config.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { mulberry32 } from '../src/sim/rng.js';
import { createSharedQuest, shareOf } from '../src/sim/shared-quest.js';
import { distance } from './rider.js';

// Whole quests on as many phones as there are riders. What one does comes to the others `late` ticks after. `cut` is a
// phone that loses the way from one tick to another, and `gone` one that leaves for good.
function together({ seed, riders, late, miss, free = 0, cut = null, gone = null, until = 60 * 900 }) {
  const rnd = mulberry32(seed).next;
  const party = Array.from({ length: riders }, (_, i) => i + 3);
  const way = [];
  const there = (n, t) => !(gone && gone.n === n && t >= gone.at) && !(cut && cut.n === n && t >= cut.from && t < cut.to);
  let t = 0;
  const phones = party.map((n) => ({
    n,
    off: 0,
    rest: 0.1,
    run: createSharedQuest(seed, { party, me: n, free, tell: (i, entry) => way.push([t + late, n, i, JSON.parse(JSON.stringify(entry))]) }),
  }));
  for (; t < until && !phones.every(({ n, run }) => run.over || !there(n, t)); t++) {
    while (way.length && way[0][0] <= t) {
      const [sent, from, i, entry] = way.shift();
      if (!there(from, sent - late)) continue;
      for (const p of phones) if (p.n !== from && there(p.n, t)) p.run.hear(i, entry);
    }
    // Back again: everybody tells everything.
    if (cut && t === cut.to) for (const p of phones) for (const q of phones) if (p !== q) p.run.hearAll(JSON.parse(JSON.stringify(q.run.told)));
    for (const p of phones) {
      const { run, n } = p;
      const { sim } = run;
      if (there(n, t)) {
        if (sim.mode === 'idle' && sim.modeTime > p.rest && run.press()) {
          p.off = rnd() < miss ? 1.6 : 0;
          p.rest = 0.1 + rnd() * 0.4;
        } else if (run.mine && sim.mode === 'charging' && sim.holdTime + TICK / 2 >= chargeForDistance(Math.min(JUMP.Dmax, distance({ sim, pos: sim.pos }) + p.off)) * JUMP.chargeTime) run.release(TICK * 0.3);
        const leader = phones.find((q) => there(q.n, t));
        if (leader === p) {
          if (sim.mode === 'asking') run.answer(true);
          if (!there(run.rider, t)) run.passOver();
        }
      }
      run.step(t);
      run.drain(() => {});
    }
  }
  return phones.filter(({ n }) => there(n, t)).map(({ run }) => run);
}

const told = (run) => {
  const { sim } = run;
  return [run.over, sim.reached, sim.score.total, sim.continued, sim.haul.prestige, run.told.length, String(sim.holds)];
};

test('a quest among friends comes out the same on every phone, however late the news', () => {
  let far = 0;
  for (const [seed, riders, late, miss] of [[1, 2, 6, 0.06], [2, 3, 25, 0.05], [3, 4, 60, 0.04], [4, 3, 10, 0.02], [5, 2, 20, 0.01]]) {
    const runs = together({ seed, riders, late, miss, free: seed % 3 });
    assert.ok(runs[0].over, `${seed}`);
    for (const run of runs) assert.deepEqual(told(run), told(runs[0]), `${seed}`);
    far = Math.max(far, runs[0].reached);
  }
  assert.ok(far > 200, `through the stages with ways of their own: ${far}`);
});

test('whoever loses the way for a while is told all that they missed', () => {
  for (const n of [3, 4, 5]) {
    const runs = together({ seed: 6, riders: 3, late: 8, miss: 0.012, cut: { n, from: 900, to: 2400 } });
    assert.equal(runs.length, 3);
    for (const run of runs) assert.deepEqual(told(run), told(runs[0]), `${n}`);
    assert.ok(runs[0].over);
  }
});

test('when a friend leaves, the others ride on without them', () => {
  const runs = together({ seed: 7, riders: 3, late: 8, miss: 0.03, gone: { n: 3, at: 1200 } });
  assert.equal(runs.length, 2);
  assert.ok(runs[0].over && runs[0].reached > 20);
  assert.deepEqual(told(runs[1]), told(runs[0]));
});

test('only the one whose turn it is can hop', () => {
  const run = createSharedQuest(1, { party: [3, 4], me: 4 });
  assert.equal(run.mine, false);
  assert.equal(run.press(), false);
  assert.equal(createSharedQuest(1, { party: [3, 4], me: 3 }).press(), true);
});

test('the pot is split evenly among all who set out', () => {
  const run = { party: [1, 2, 3], sim: { score: { total: 3000 }, haul: { prestige: 4 } } };
  assert.deepEqual(shareOf(run), { gold: 1000, prestige: 2 });
});
