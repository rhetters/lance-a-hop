import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAMERA, JUMP } from '../src/data/config.js';
import { COURSE, COURSES, DAILY, RANGE } from '../src/data/dailies.js';
import { closesAt, courseOf, createCourse, seedOf, turnOf } from '../src/sim/course.js';
import { replayCourse } from '../src/sim/replay.js';
import { applyLanding, createScore } from '../src/sim/scoring.js';
import { ride } from './rider.js';
import { dailyOpen, newDaily } from '../src/sim/progress.js';
import { load } from '../src/platform/save.js';
import { recordOf, standing } from '../src/sim/record.js';

const DAY = 24 * 3600 * 1000;

function loadFrom(saved) {
  globalThis.window = { localStorage: { getItem: () => JSON.stringify(saved), setItem() {} } };
  try {
    return load();
  } finally {
    delete globalThis.window;
  }
}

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

test('no gap is wider than a hop', () => {
  for (const { id } of COURSES.filter((c) => !['logs', 'targets'].includes(c.id))) {
    const { list } = createCourse(id, 5);
    assert.equal(list.length, DAILY.last + 1);
    for (let i = 1; i < list.length; i++) {
      assert.ok(Math.hypot(list[i].x - list[i - 1].x, list[i].z - list[i - 1].z) < JUMP.Dmax);
    }
  }
});

test('a fall ends the try, but a horse only stumbles', () => {
  for (const { id } of COURSES.filter((c) => c.id !== 'targets')) {
    const run = createCourse(id, seedOf(1));
    run.press();
    for (let i = 0; i < 9; i++) run.step();
    run.release();
    for (let i = 0; i < 60 * 6; i++) run.step();
    assert.equal(run.over, id !== 'race', id);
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

test('every good landing makes the horse faster without end, and a stumble keeps most of it', () => {
  const { faster, keep } = COURSE.race;
  const run = ride('race', seedOf(3));
  assert.ok(run.speed > 1 + faster * (DAILY.last - 2), `${run.speed}`);
  assert.equal(ride('tower', seedOf(3)).speed, 1);
  const slow = createCourse('race', seedOf(3));
  slow.speed = 4;
  let tripped = false;
  slow.press();
  slow.release();
  for (let i = 0; i < 90; i++) {
    slow.step();
    slow.drain((e) => {
      tripped ||= e.type === 'trip';
    });
  }
  assert.equal(slow.speed, tripped ? 1 + 3 * keep : 4);
});

test('the farthest target is the smallest and pays the most, and every one of them passes every hero', () => {
  const { tracks, lanes, wide } = RANGE;
  tracks.slice(1).forEach((t, i) => {
    assert.ok(t.d > tracks[i].d && t.r < tracks[i].r && t.worth.every((n, k) => n > tracks[i].worth[k]));
  });
  const run = createCourse('targets', 7);
  const seen = run.tracks.map(() => []);
  for (let i = 0; i < 60 * 12; i++) {
    run.step();
    run.tracks.forEach((t, k) => seen[k].push(run.at(t)));
  }
  seen.forEach((xs, k) => {
    assert.ok(Math.min(...xs) < -(wide - tracks[k].r) + 0.1 && Math.max(...xs) > wide - tracks[k].r - 0.1);
    for (const x of lanes) assert.ok(xs.some((at) => Math.abs(at - x) < 0.1), `${k} ${x}`);
  });
  assert.ok(tracks.at(-1).d < RANGE.stand + RANGE.far);
  // As seen on the screen: no board reaches up to the rings of the one behind it.
  assert.ok(Math.abs(RANGE.slack - Math.sin((CAMERA.pitchDeg * Math.PI) / 180)) < 0.001);
  tracks.slice(1).forEach((t, i) => assert.ok((t.d - tracks[i].d) * RANGE.slack > tracks[i].r * 1.6 + t.r));
});

test('when the time is up at The Targets the points so far are kept', () => {
  const run = createCourse('targets', 7);
  run.press();
  run.release();
  for (let i = 0; i < 60 * (RANGE.time + 1); i++) run.step();
  assert.ok(run.over && !run.finished && run.left === 0);
});

test('the time left at the end adds a little, and the score is the sum of what is shown', () => {
  for (const { id } of COURSES) {
    const scores = [0.1, 1].map((rest) => {
      const run = createCourse(id, seedOf(2));
      let sum = null;
      const done = ride(id, seedOf(2), { rest, hear: (e) => e.type === 'over' && ({ sum } = e) });
      assert.equal(sum.landed + sum.prize + sum.bonus, done.gold, id);
      // At The Targets it is the time that counts, as all come to the same points.
      if (id !== 'targets') assert.ok(sum.bonus <= sum.landed / 4, `${id}: ${sum.bonus} for the time, ${sum.landed} for the landings`);
      assert.equal(run.gold, 0);
      return sum.bonus;
    });
    if (id === 'targets') assert.ok(scores[0] > 0);
    else if (COURSE[id].time) assert.ok(scores[0] > scores[1], id);
    else assert.deepEqual(scores, [0, 0], id);
  }
});

test('the Daily waits for the level of the player, and tells of a new course until it is looked at', () => {
  const deeds = { farthest: 360, clean: 360, grails: 1, perfects: 1000, runs: 100 };
  const levelOf = (save) => standing(recordOf(save)).level;
  const [young, old] = [loadFrom({ runs: 9, farthest: 90 }), loadFrom(deeds)];
  assert.ok(levelOf(young) < DAILY.level && levelOf(old) >= DAILY.level, `${levelOf(young)} and ${levelOf(old)}`);
  assert.equal(dailyOpen(young), false);
  assert.equal(newDaily(young, DAILY.first), false);
  assert.equal(newDaily(old, DAILY.first), true);
  assert.equal(newDaily({ ...old, dailySeen: 0 }, DAILY.first), false);
  assert.equal(newDaily({ ...old, dailySeen: 0 }, DAILY.first + 3 * DAY), true);
  assert.equal(dailyOpen({ ...young, daily: { turn: 0, best: 12 } }), true, 'whoever has ridden one keeps it');
});

test('a perfect landing never scores less than the one before it in a streak', () => {
  const score = createScore();
  let last = 0;
  for (let i = 0; i < DAILY.last; i++) {
    const { points } = applyLanding(score, 'perfect');
    assert.ok(points > last, `landing ${i + 1} gave ${points} after ${last}`);
    last = points;
  }
  assert.ok(applyLanding(score, 'landed').points < last);
});
