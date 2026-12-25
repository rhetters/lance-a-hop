import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUMP } from '../src/data/config.js';
import { COURSE, COURSES, DAILY } from '../src/data/dailies.js';
import { closesAt, courseOf, createCourse, seedOf, turnOf } from '../src/sim/course.js';
import { replayCourse } from '../src/sim/replay.js';
import { applyLanding, createScore } from '../src/sim/scoring.js';
import { ride } from './rider.js';
import { newDaily } from '../src/sim/progress.js';

const DAY = 24 * 3600 * 1000;

test('a new course opens every 3 days, and all of them have their turn', () => {
  assert.equal(turnOf(DAILY.first), 0);
  assert.equal(turnOf(DAILY.first + 3 * DAY - 1), 0);
  assert.equal(turnOf(DAILY.first + 3 * DAY), 1);
  assert.equal(closesAt(0), DAILY.first + 3 * DAY);
  assert.equal(new Set([0, 1, 2, 3, 4].map((t) => courseOf(t).id)).size, COURSES.length);
  assert.notEqual(seedOf(0), seedOf(5));
});

test('every course can be ridden to its end, and comes out the same when it is told again', () => {
  for (const { id } of COURSES) {
    for (let turn = 0; turn < 12; turn++) {
      const seed = seedOf(turn);
      const run = ride(id, seed);
      assert.ok(run.finished, `${id} ${turn} ended at ${run.reached}`);
      const told = replayCourse(JSON.parse(JSON.stringify({ id, seed, hero: 'lance', hops: run.hops, ticks: run.ticks })));
      assert.deepEqual([told.score, told.hops, told.course], [run.gold, run.reached, id], `${id} ${turn}`);
    }
  }
});

test('no gap is wider than a hop, and the targets only get smaller', () => {
  for (const { id } of COURSES.filter((c) => c.id !== 'logs')) {
    const { list } = createCourse(id, 5);
    assert.equal(list.length, DAILY.last + 1);
    for (let i = 1; i < list.length; i++) {
      assert.ok(Math.hypot(list[i].x - list[i - 1].x, list[i].z - list[i - 1].z) < JUMP.Dmax);
      if (id === 'targets' && i > 1 && i < DAILY.last) assert.ok(list[i].r < list[i - 1].r);
    }
  }
});

test('a fall ends the try, but before the bell it only costs time', () => {
  for (const { id } of COURSES) {
    const run = createCourse(id, seedOf(1));
    run.press();
    for (let i = 0; i < 9; i++) run.step();
    run.release();
    for (let i = 0; i < 60 * 6; i++) run.step();
    assert.equal(run.over, id !== 'bell', id);
    if (id !== 'bell') continue;
    assert.ok(run.left < COURSE.bell.time - 5);
    for (let i = 0; i < 60 * COURSE.bell.time; i++) run.step();
    assert.ok(run.over && !run.finished);
  }
});

test('the lanterns burn until the first hop, and then go out and come on', () => {
  const run = createCourse('lantern', 3);
  for (let i = 0; i < 600; i++) run.step();
  assert.equal(run.lit.on, true);
  run.press();
  run.release();
  const seen = new Set();
  for (let i = 0; i < 300 && !run.over; i++) {
    run.step();
    seen.add(run.lit.on);
  }
  assert.equal(seen.size, 2);
});

test('whoever stands on a log drifts with it, and the bank lies still', () => {
  const run = ride('logs', seedOf(2), { until: 1 });
  assert.ok(run.fall.wet);
  const still = createCourse('logs', 4);
  for (let i = 0; i < 100; i++) still.step();
  assert.deepEqual([still.pos.x, still.pos.z], [0, 0]);
});

test('from when the finger is down the hero stays with one log', () => {
  for (let turn = 0; turn < 20; turn++) {
    const run = createCourse('logs', seedOf(turn));
    for (let i = 0; i < 40 + turn * 9; i++) run.step();
    run.press();
    const drift = run.list[1].v / 60;
    for (let i = 0; i < 100; i++) {
      const before = run.aimAt(0);
      run.step();
      assert.ok(Math.abs(run.aimAt(0) - before - drift) < 1e-9);
    }
  }
});

test('before the bell every perfect landing makes the hero brace faster, up to a point', () => {
  const run = ride('bell', seedOf(3));
  assert.equal(run.quick, COURSE.bell.most);
  assert.equal(ride('tower', seedOf(3)).quick, 1);
});

test('before the bell a miss takes the hero back to the speed of the road', () => {
  const run = createCourse('bell', seedOf(3));
  run.quick = 1.5;
  run.press();
  run.release();
  for (let i = 0; i < 90; i++) run.step();
  assert.equal(run.quick, 1);
});

test('the time left at the end adds a little, and the score is the sum of what is shown', () => {
  for (const { id } of COURSES) {
    const scores = [0.1, 1].map((rest) => {
      const run = createCourse(id, seedOf(2));
      let sum = null;
      const done = ride(id, seedOf(2), { rest: id === 'bell' ? rest / 4 : rest, hear: (e) => e.type === 'over' && ({ sum } = e) });
      assert.equal(sum.landed + sum.prize + sum.bonus, done.gold, id);
      assert.ok(sum.bonus <= sum.landed / 4, `${id}: ${sum.bonus} for the time, ${sum.landed} for the landings`);
      assert.equal(run.gold, 0);
      return sum.bonus;
    });
    if (COURSE[id].time) assert.ok(scores[0] > scores[1], id);
    else assert.deepEqual(scores, [0, 0], id);
  }
});

test('the Daily waits for the first quest, and tells of a new course until it is looked at', () => {
  assert.equal(newDaily({ runs: 0, dailySeen: -1 }, DAILY.first), false);
  assert.equal(newDaily({ runs: 1, dailySeen: -1 }, DAILY.first), true);
  assert.equal(newDaily({ runs: 1, dailySeen: 0 }, DAILY.first), false);
  assert.equal(newDaily({ runs: 1, dailySeen: 0 }, DAILY.first + 3 * DAY), true);
});

test('a perfect landing never scores less than the one before it in a streak', () => {
  const score = createScore();
  let last = 0;
  for (let i = 0; i < DAILY.last; i++) {
    const { points } = applyLanding(score, 'perfect', true);
    assert.ok(points > last, `landing ${i + 1} gave ${points} after ${last}`);
    last = points;
  }
  assert.ok(applyLanding(score, 'landed', true).points < last);
});
