// How to Play: its steps in order, sent back at every slip, and nothing of it kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JUMP, TICK } from '../src/data/config.js';
import { TUTORIAL, TUTORIAL_WORDS } from '../src/data/tutorial.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { createTutorial } from '../src/sim/tutorial.js';

const heard = [];

// Until the hero can jump again, or it is over.
function settle(run) {
  let n = 0;
  do run.step();
  while (!run.over && !run.press() && (n += 1) < 600);
  run.cancel();
  run.drain((e) => heard.push(e));
}

// One hop, `off` world units beyond the middle of the next platform.
function hop(run, off = 0) {
  const { sim } = run;
  const next = sim.gen.get(sim.cur + 1);
  const far = Math.hypot(next.x - sim.pos.x, next.z - sim.pos.z) + off;
  assert.ok(run.press());
  sim.holdTime = chargeForDistance(far) * JUMP.chargeTime;
  assert.ok(run.release());
  heard.length = 0;
  while (['flying'].includes(sim.mode)) run.step();
  const said = run.how();
  settle(run);
  return said;
}

test('the steps come in order, and end after a streak', () => {
  const run = createTutorial();
  assert.equal(run.how(), 'hop');
  assert.equal(hop(run, 0.6), 'well');
  assert.equal(run.target, null);
  assert.equal(hop(run, 0.6), 'well');
  assert.ok(run.target);
  assert.equal(hop(run), 'double');
  hop(run);
  assert.equal(run.streak, 2);
  assert.equal(run.over, false);
  assert.equal(hop(run), 'row');
  assert.equal(run.streak, TUTORIAL.streak);
  assert.equal(run.over, true);
  assert.equal(heard.at(-1).type, 'over');
});

test('a tap on a word of praise brings the next words, and not a hop', () => {
  const run = createTutorial();
  const { sim } = run;
  const land = (off) => {
    const next = sim.gen.get(sim.cur + 1);
    assert.ok(run.press());
    sim.holdTime = chargeForDistance(Math.hypot(next.x - sim.pos.x, next.z - sim.pos.z) + off) * JUMP.chargeTime;
    run.release();
    while (sim.mode === 'flying') run.step();
  };
  const stood = () => {
    while (sim.mode !== 'idle') run.step();
  };
  for (const [off, praise, next] of [[0.6, 'well', 'far'], [0.6, 'well', 'center'], [0, 'double', 'streak']]) {
    land(off);
    assert.equal(run.how(), praise);
    const { cur } = sim;
    assert.equal(run.press(), false);
    assert.equal(run.release(), false);
    assert.equal(run.how(), next);
    stood();
    assert.equal(sim.cur, cur);
  }
  land(0);
  stood();
  land(0);
  assert.equal(run.how(), 'row');
  assert.equal(run.press(), false);
  assert.equal(run.how(), 'row');
  let left = 0;
  while (!run.over) {
    run.step();
    left += TICK;
  }
  assert.ok(left > TUTORIAL.late / 2 && left < TUTORIAL.late * 1.5);
});

test('a tap just after the praise has gone by itself is no hop either', () => {
  const run = createTutorial();
  run.press();
  run.sim.holdTime = chargeForDistance(TUTORIAL.gaps[0]) * JUMP.chargeTime;
  run.release();
  while (run.how() !== 'well') run.step();
  while (run.how() === 'well') run.step();
  assert.equal(run.how(), 'far');
  assert.equal(run.press(), false);
  for (let t = 0; t < TUTORIAL.late; t += TICK) run.step();
  assert.equal(run.press(), true);
});

test('a miss puts the hero back where the step began, and says why', () => {
  const run = createTutorial();
  assert.equal(hop(run, -2), 'short');
  assert.equal(run.sim.cur, 0);
  assert.equal(run.how(), 'short');
  assert.ok(heard.some((e) => e.type === 'relay'));
  assert.equal(hop(run, 1.5), 'long');
  assert.equal(run.sim.cur, 0);
  const { x, z } = run.sim.gen.get(0);
  assert.deepEqual([run.sim.pos.x, run.sim.pos.z], [x, z]);
  // Down on the very platform it left is a miss too.
  assert.equal(hop(run, -2.4), 'short');
});

test('missing the center begins the step again, and a streak from nothing', () => {
  const run = createTutorial();
  hop(run, 0.6);
  hop(run, 0.6);
  assert.equal(hop(run, 0.7), 'past');
  assert.equal(run.sim.cur, 2);
  assert.equal(hop(run, -0.7), 'before');
  hop(run);
  hop(run);
  assert.equal(run.streak, 2);
  hop(run, 0.7);
  assert.equal(run.sim.cur, 3);
  assert.equal(run.streak, 0);
  for (let n = 0; n < TUTORIAL.streak; n++) {
    assert.equal(run.over, false);
    hop(run);
  }
  assert.equal(run.over, true);
});

test('a hero is back within a second', () => {
  for (const off of [-1.6, 1.5, -2.4]) {
    const run = createTutorial();
    const { sim } = run;
    run.press();
    sim.holdTime = chargeForDistance(TUTORIAL.gaps[0] + off) * JUMP.chargeTime;
    run.release();
    while (sim.mode === 'flying') run.step();
    let ticks = 0;
    while (sim.mode !== 'joining') {
      run.step();
      ticks += 1;
      assert.ok(ticks < 60, `${off}`);
    }
  }
});

test('center landings pay double, as the ribbon says', () => {
  const run = createTutorial();
  const paid = [];
  for (const off of [0.6, 0.6, 0, 0, 0]) {
    hop(run, off);
    paid.push(heard.find((e) => e.type === 'land').points);
  }
  assert.deepEqual(paid, [1, 1, 2, 4, 6]);
  // Also after a center or two hit by luck.
  const lucky = createTutorial();
  hop(lucky);
  hop(lucky);
  hop(lucky);
  assert.equal(heard.find((e) => e.type === 'land').points, 2);
});

test('platforms are wide, apart, within reach, and evenly spaced from the third on', () => {
  const { gen } = createTutorial().sim;
  const gap = (n) => Math.hypot(gen.get(n + 1).x - gen.get(n).x, gen.get(n + 1).z - gen.get(n).z);
  for (let n = 0; n < 12; n++) {
    assert.ok(gap(n) > 2 * TUTORIAL.radius && gap(n) < JUMP.Dmax);
    if (n >= TUTORIAL.gaps.length) assert.ok(Math.abs(gap(n) - TUTORIAL.even) < 1e-9);
  }
});

test('every word the ribbon can be asked for is there, in two lines at most', () => {
  for (const how of ['hop', 'far', 'center', 'streak', 'well', 'double', 'row', 'short', 'long', 'before', 'past']) {
    assert.ok(TUTORIAL_WORDS[how].split('\n').length <= 2, how);
    assert.ok(TUTORIAL_WORDS[how].split('\n').every((line) => line.length <= 28), how);
  }
});

// The page's own code cannot run here, so this reads it.
test('nothing done in it reaches the save or the leaderboard', () => {
  const side = readFileSync(new URL('../src/side-quest.js', import.meta.url), 'utf8');
  const pay = side.slice(side.indexOf('  function pay() {'), side.indexOf('  function handle(e) {'));
  assert.ok(pay.indexOf('if (game.practice) return 0;') > 0);
  for (const kept of ['store.gold', 'store.onRoad', 'game.keep', 'rode(', 'earned()']) assert.ok(pay.indexOf(kept) > pay.indexOf('game.practice'), kept);
  assert.match(side, /!game\.practice\) landed\(/);
});
