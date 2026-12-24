import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGE } from '../src/data/side-quests.js';
import { createVillageRun } from '../src/sim/save-village.js';
import { mulberry32 } from '../src/sim/rng.js';

// Plays a whole quest, letting go when the throw would meet the log, give or take `error` seconds.
export function play(seed, error) {
  const run = createVillageRun(seed);
  const rng = mulberry32(seed + 99);
  let slip = 0;
  for (let i = 0; i < 60 * 200 && run.mode === 'playing'; i++) {
    if (run.reach === null) {
      slip = (rng.next() + rng.next() - 1) * error;
      if (run.logs.some((l) => l.d < 0.93)) run.press();
    } else if (run.target) {
      const flight = VILLAGE.flight[0] + VILLAGE.flight[1] * run.reach;
      const meets = run.target.d - run.target.pace * (flight + slip) - VILLAGE.stand;
      if (run.reach >= meets - slip * 0.8) run.release();
    }
    run.step();
  }
  return run;
}

const most = VILLAGE.logs * VILLAGE.pay.perfect + VILLAGE.huts.length * VILLAGE.pay.hut;

test('a steady hand saves every hut, and earns no more than the most there is', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const run = play(seed, 0);
    assert.equal(run.stopped, VILLAGE.logs, `seed ${seed}`);
    assert.ok(run.huts.every((h) => h.stands));
    assert.ok(run.gold > most * 0.7 && run.gold <= most);
    assert.ok(run.time > 40 && run.time < 75, `${run.time} seconds`);
  }
});

test('left alone, the village burns and pays nothing', () => {
  const run = createVillageRun(3);
  const seen = [];
  for (let i = 0; i < 60 * 120; i++) run.step();
  run.drain((e) => seen.push(e.type));
  assert.deepEqual([run.mode, run.gold, run.stopped], ['over', 0, 0]);
  assert.equal(seen.filter((t) => t === 'burn').length, VILLAGE.huts.length);
  assert.equal(run.press(), false);
});

test('a throw into empty grass misses, and one called off is not thrown', () => {
  const run = createVillageRun(3);
  const seen = [];
  assert.ok(run.press());
  run.cancel();
  assert.equal(run.release(), false);
  run.press();
  run.step();
  run.release();
  assert.equal(run.press(), false, 'the next lance is not in hand yet');
  for (let i = 0; i < 30; i++) run.step();
  run.drain((e) => seen.push(e.type));
  assert.deepEqual(seen, ['throw', 'miss']);
});
