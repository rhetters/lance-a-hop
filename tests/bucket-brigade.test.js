import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BRIGADE } from '../src/data/side-quests.js';
import { createBrigade } from '../src/sim/bucket-brigade.js';
import { mulberry32 } from '../src/sim/rng.js';

// Plays a whole round: after `slow` seconds of looking, throws at whatever is faced, at most `error`
// seconds off.
export function fight(seed, error, slow) {
  const run = createBrigade(seed);
  const rng = mulberry32(seed + 7);
  const seen = [];
  let faced = 0;
  let was = null;
  let hold = 0;
  let held = 0;
  let time = 0;
  for (; time < 120 && run.mode === 'playing'; time += 1 / 60) {
    faced = run.target === was ? faced + 1 / 60 : 0;
    was = run.target;
    if (run.reach === null) {
      if (run.target && faced >= slow && run.press()) {
        held = 0;
        hold = (run.distance(run.target) / BRIGADE.far) * BRIGADE.reach + (rng.next() + rng.next() - 1) * error;
      }
    } else if ((held += 1 / 60) >= hold) run.release();
    run.step();
    run.drain((e) => seen.push(e));
  }
  return { run, seen, time };
}

test('a steady hand saves nearly every hut, in under a minute', () => {
  let saved = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const { run, seen, time } = fight(seed, 0, 0.25);
    const stand = run.huts.filter((h) => h.stands).length;
    saved += stand;
    assert.equal(run.gold, seen.reduce((sum, e) => sum + (e.pay || 0), 0) + stand * BRIGADE.pay.hut);
    assert.ok(time < 60, `${time} seconds`);
  }
  assert.ok(saved / 20 > 4.4, `${saved} in 20 rounds`);
});

test('with nobody at the bucket every hut burns down, for no gold', () => {
  const run = createBrigade(3);
  for (let i = 0; i < 60 * 90; i++) run.step();
  assert.deepEqual([run.mode, run.gold, run.huts.some((h) => h.stands)], ['over', 0, false]);
});

test('the hero turns from fire to fire, but not while a throw is measured', () => {
  const run = createBrigade(4);
  const until = (done) => {
    for (let i = 0; i < 60 * 20 && !done(); i++) run.step();
  };
  until(() => run.huts.filter((h) => h.fire).length > 1);
  const first = run.target;
  until(() => run.target !== first);
  assert.notEqual(run.target, first);
  const chosen = run.target;
  assert.ok(run.press());
  for (let i = 0; i < 90; i++) run.step();
  assert.equal(run.target, chosen);
});

test('no throw is wasted on a fire that is already going out', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { seen } = fight(seed, 0, 0.1);
    assert.equal(seen.filter((e) => e.type === 'miss').length, 0, `seed ${seed}`);
  }
});

test('nothing to throw at, nothing to press', () => {
  assert.equal(createBrigade(1).press(), false);
});
