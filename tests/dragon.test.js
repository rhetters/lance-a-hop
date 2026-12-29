import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUMP, TICK } from '../src/data/config.js';
import { DEEDS } from '../src/data/deeds.js';
import { DRAGON } from '../src/data/side-quests.js';
import { createDragon } from '../src/sim/dragon.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { replaySide } from '../src/sim/replay.js';
import { mulberry32 } from '../src/sim/rng.js';

// Plays a whole fight: `off` is how far a hop may miss by, `slow` the seconds before each one, `taps` how many a second.
export function fight(seed, { off, slow, taps }) {
  const run = createDragon(seed);
  const { next } = mulberry32(seed + 7);
  const seen = [];
  let hold = 0;
  let held = 0;
  let wait = slow;
  let time = 0;
  for (; time < 200 && run.mode !== 'over'; time += TICK) {
    if (run.posted()) {
      if ((wait -= TICK) <= 0) {
        run.press();
        run.release();
        wait += 1 / taps * (0.8 + 0.4 * next());
      }
    } else if (run.move === 'idle') {
      if ((wait -= TICK) <= 0) {
        const to = run.ways[run.part][run.cur + 1];
        const far = Math.hypot(to.x - run.pos.x, to.z - run.pos.z) + (next() + next() + next() - 1.5) * 1.3 * off;
        hold = chargeForDistance(far) * JUMP.chargeTime;
        held = 0;
        run.press();
      }
    } else if (run.move === 'charging' && (held += TICK) >= hold) {
      run.release();
      wait = slow;
    }
    run.step();
    run.drain((e) => seen.push(e));
  }
  return { run, seen, time };
}

export const HANDS = {
  master: { off: 0.12, slow: 0.12, taps: 8 },
  good: { off: 0.35, slow: 0.22, taps: 6.5 },
  middling: { off: 0.6, slow: 0.35, taps: 5.5 },
  weak: { off: 0.9, slow: 0.5, taps: 4.5 },
  child: { off: 1.2, slow: 0.7, taps: 3.5 },
};

const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);

test('a slain dragon always pays for the achievement, and a living one never', () => {
  const { goal } = DEEDS.find((d) => d.id === 'dragon');
  let won = 0;
  let lost = 0;
  for (const hands of Object.values(HANDS)) {
    for (const seed of SEEDS) {
      const { gold, slain } = fight(seed, hands).seen.at(-1);
      assert.equal(gold >= goal, slain, `${gold} gold`);
      if (slain) won += 1;
      else lost += 1;
    }
  }
  assert.ok(won && lost);
  // The most that can be made without the last blow, and the least with it.
  const { harm, center, third, spare, slain } = DRAGON.pay;
  const hops = DRAGON.ways.reduce((n, way) => n + way.length - 1, 0);
  assert.ok(Math.floor(DRAGON.health / harm) + slain >= goal);
  assert.ok(Math.floor((DRAGON.health - 1) / harm) + hops * center + 2 * third + (DRAGON.breath[0] + DRAGON.breath[1] - 10) * spare < goal);
});

test('steady hands win and small ones do not, in about a minute', () => {
  const wins = (hands) => SEEDS.filter((s) => fight(s, hands).seen.at(-1).slain).length / SEEDS.length;
  assert.equal(wins(HANDS.good), 1);
  assert.ok(wins(HANDS.weak) > 0.3 && wins(HANDS.weak) < 0.9);
  assert.ok(wins(HANDS.child) < 0.1);
  for (const seed of SEEDS) assert.ok(fight(seed, HANDS.child).time < 75);
});

test('each ball of fire takes one tower, and throws the hero back to the courtyard', () => {
  const { seen, run } = fight(3, HANDS.good);
  assert.deepEqual(seen.filter((e) => e.type === 'blast').map((e) => e.part), [0, 1]);
  assert.deepEqual(seen.filter((e) => e.type === 'up').map((e) => e.part), [1, 2]);
  assert.equal(run.balls, 1);
  assert.equal(run.health, 0);
});

test('whoever does nothing is burnt by the third ball, for no gold', () => {
  const run = createDragon(5);
  const seen = [];
  for (let i = 0; i < 90 / TICK && run.mode !== 'over'; i++) {
    run.step();
    run.drain((e) => seen.push(e));
  }
  assert.equal(seen.filter((e) => e.type === 'blast').length, 3);
  assert.deepEqual(seen.at(-1), { type: 'over', slain: false, left: 1, gold: 0 });
});

test('a third is the most that can be won at each ballista', () => {
  const run = createDragon(9);
  const least = (DRAGON.health * 2) / 3;
  run.cur = DRAGON.ways[0].length - 1;
  for (let i = 0; i < 60 / TICK && run.part === 0; i++) {
    run.press();
    run.step();
    assert.ok(run.health >= least);
  }
  assert.equal(run.health, least);
});

test('a missed hop costs a moment, and begins again where it was', () => {
  const run = createDragon(2);
  run.press();
  // Between the first platform and the second.
  for (let held = 0; held < chargeForDistance(3.75) * JUMP.chargeTime; held += TICK) run.step();
  run.release();
  const seen = [];
  for (let i = 0; i < 120; i++) {
    run.step();
    run.drain((e) => seen.push(e.type));
  }
  assert.deepEqual(seen, ['release', 'fall', 'thud', 'rise']);
  assert.deepEqual([run.cur, run.move, run.pos.x, run.pos.z], [0, 'idle', 0, 0]);
});

test('every hop of every way can be made, whatever the fight', () => {
  for (const seed of SEEDS) {
    for (const way of createDragon(seed).ways) {
      for (let i = 1; i < way.length; i++) {
        const far = Math.hypot(way[i].x - way[i - 1].x, way[i].z - way[i - 1].z);
        assert.ok(far > way[i - 1].r + 0.3 && chargeForDistance(far) < 0.95, `${far}`);
      }
    }
  }
});

test('the same touches on the same ticks come to the same end', () => {
  const run = createDragon(11);
  const touches = [];
  let ticks = 0;
  for (; ticks < 60 * 90 && run.mode !== 'over'; ticks++) {
    const name = ticks % 40 === 5 ? 'press' : ticks % 40 === 27 ? 'release' : null;
    if (name) {
      touches.push([ticks, name]);
      run[name]();
    }
    run.step();
  }
  const { dragon } = replaySide({ id: 'dragon', seed: 11, taught: false, touches, ticks });
  assert.ok(run.gold > 0);
  assert.equal(dragon, run.gold);
});
