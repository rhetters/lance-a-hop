import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JOUST } from '../src/data/side-quests.js';
import { createJoust } from '../src/sim/joust.js';
import { mulberry32 } from '../src/sim/rng.js';

// Rides a whole tourney: lowers the lance a second before they meet, and strikes `error` seconds off at most.
export function ride(seed, error) {
  const run = createJoust(seed);
  const rng = mulberry32(seed + 7);
  const seen = [];
  let slip = 0;
  let time = 0;
  for (; time < 200 && run.mode === 'playing'; time += 1 / 60) {
    const r = run.rival;
    if (r && !r.past) {
      const left = (r.d - run.d - JOUST.mark) / r.pace;
      if (run.held === null && left < 1) {
        run.press();
        slip = (rng.next() + rng.next() - 1) * error;
      } else if (run.held !== null && left <= slip) run.release();
    }
    run.step();
    run.drain((e) => seen.push(e));
  }
  return { run, seen, time };
}

test('a steady hand throws every rival, in about a minute', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { run, time } = ride(seed, 0);
    assert.deepEqual([run.thrown, run.falls], [JOUST.rivals, 0], `seed ${seed}`);
    assert.ok(time > 20 && time < 75, `${time} seconds`);
  }
});

test('each rival in a row multiplies the gold, up to a limit', () => {
  const { seen, run } = ride(3, 0);
  const { hit, perfect, most, prize } = JOUST.pay;
  const pays = seen.filter((e) => e.type === 'hit').map((e) => e.pay / (hit + (e.perfect ? perfect : 0)));
  assert.deepEqual(pays, [1, 2, 3, 4, 5, 5, 5, 5]);
  assert.equal(most, 5);
  assert.equal(run.gold, seen.reduce((sum, e) => sum + (e.pay || 0), 0) + prize);
});

test('whoever never strikes falls three times, and earns nothing', () => {
  const run = createJoust(2);
  const seen = [];
  for (let i = 0; i < 60 * 60; i++) run.step();
  run.drain((e) => seen.push(e.type));
  assert.deepEqual([run.mode, run.gold, run.falls], ['over', 0, JOUST.falls]);
  assert.equal(seen.filter((t) => t === 'rival').length, JOUST.falls);
});

test('a tired or a hasty arm throws nobody', () => {
  for (const early of [0.2, 2.5]) {
    const run = createJoust(2);
    let went = false;
    for (let i = 0; i < 60 * 8 && !went; i++) {
      const r = run.rival;
      const left = r ? (r.d - run.d - JOUST.mark) / r.pace : 9;
      if (run.held === null && left < early) run.press();
      if (left <= 0) went = run.release();
      run.step();
    }
    assert.ok(went);
    assert.deepEqual([run.thrown, run.rival.past], [0, true], 'only a graze');
  }
});

test('only one thrust to a rival', () => {
  const run = createJoust(2);
  while (!run.rival) run.step();
  run.press();
  run.step();
  assert.ok(run.release());
  assert.equal(run.press(), false);
});

test('the first rivals wait for a learner, and only green counts', () => {
  const run = createJoust(4, true);
  const seen = [];
  const pass = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) run.step();
    run.drain((e) => seen.push(e.type));
  };
  for (let n = 0; n < JOUST.lesson.rivals; n++) {
    pass(15);
    assert.deepEqual([run.how(), run.falls], ['show', 0], 'waits for the press');
    run.press();
    pass(0.1);
    assert.equal(run.how(), 'hold');
    run.release();
    assert.equal(run.how(), 'show', 'too soon only lifts the lance');
    run.press();
    pass(15);
    assert.equal(run.how(), 'now', 'waits on green');
    run.release();
    assert.equal(run.thrown, n + 1);
  }
  pass(15);
  assert.ok(seen.includes('learned'));
  assert.equal(run.how(), '');
  assert.ok(run.falls > 0, 'the next one does not wait');
});
