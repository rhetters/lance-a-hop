import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VILLAGE } from '../src/data/side-quests.js';
import { createVillageRun } from '../src/sim/save-village.js';
import { mulberry32 } from '../src/sim/rng.js';

// Plays a whole quest, letting go when the throw would meet the log, give or take `error` seconds.
// `slow` is how long they take to choose the next log.
export function play(seed, error, slow = 0) {
  const run = createVillageRun(seed);
  const rng = mulberry32(seed + 99);
  let slip = 0;
  let rest = 0;
  for (let i = 0; i < 60 * 200 && run.mode === 'playing'; i++) {
    if (run.reach === null && (rest += 1 / 60) < slow) {
      // Still looking.
    } else if (run.reach === null) {
      slip = (rng.next() + rng.next() - 1) * error;
      if (run.logs.some((l) => l.d < VILLAGE.stand + VILLAGE.far - 1 && l.d > VILLAGE.stand + 0.5)) run.press();
    } else if (run.target) {
      const flight = VILLAGE.flight[0] + VILLAGE.flight[1] * (run.reach / VILLAGE.far);
      const meets = run.target.d - run.target.pace * flight - VILLAGE.stand;
      if (run.reach >= Math.min(VILLAGE.far - 0.5, meets + (slip * VILLAGE.far) / VILLAGE.reach)) {
        run.release();
        rest = 0;
      }
    }
    run.step();
  }
  return run;
}

const { every, most: top, perfect, hut } = VILLAGE.pay;
// Every log in a row and all of them struck in the middle.
const most = VILLAGE.logs * (top + perfect) - (every * top * (top - 1)) / 2 + VILLAGE.huts.length * hut;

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

test('each log in a row counts towards more gold, up to a limit, and a miss starts it over', () => {
  const run = play(4, 0);
  const pays = [];
  run.drain((e) => e.type === 'hit' && pays.push(e.pay - (e.perfect ? perfect : 0)));
  assert.deepEqual(pays.slice(0, 9), [1, 1, 2, 2, 3, 3, 4, 4, 4]);
  const again = createVillageRun(3);
  again.streak = 5;
  again.press();
  again.release();
  for (let i = 0; i < 30; i++) again.step();
  assert.equal(again.streak, 0);
});

test('an aim held on comes back down', () => {
  const run = createVillageRun(3);
  run.press();
  const seen = [];
  for (let i = 0; i < 60 * VILLAGE.reach * 1.5; i++) {
    run.step();
    seen.push(run.reach);
  }
  assert.ok(Math.max(...seen) > VILLAGE.far * 0.95 && seen.at(-1) < VILLAGE.far * 0.6);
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

test('with no log in sight the aim goes straight ahead, wherever the last throw went', () => {
  const run = createVillageRun(5);
  while (!run.logs.some((l) => l.d < VILLAGE.sight - 1 && Math.abs(l.x) > 1)) run.step();
  run.press();
  for (let i = 0; i < 30; i++) run.step();
  assert.notEqual(run.aim().x, 0);
  run.release();
  run.logs.length = 0;
  while (!run.armed) run.step();
  run.press();
  for (let i = 0; i < 10; i++) run.step();
  assert.equal(run.target, null);
  assert.equal(run.aim().x, 0);
});
