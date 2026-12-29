import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUMP, TICK } from '../src/data/config.js';
import { DRAGON } from '../src/data/side-quests.js';
import { createDragon } from '../src/sim/dragon.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { replaySide } from '../src/sim/replay.js';
import { addTo, emptyTally, recordOfTally } from '../src/sim/record.js';
import { mulberry32 } from '../src/sim/rng.js';
import { applyLanding, createScore } from '../src/sim/scoring.js';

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

test('a slain dragon counts for the achievement, whatever gold was made', () => {
  for (const hands of [HANDS.good, HANDS.child]) {
    const { run, seen } = fight(4, hands);
    const { slain, gold } = seen.at(-1);
    assert.equal(slain, run.health === 0);
    assert.equal(slain, hands === HANDS.good);
    assert.equal(gold, run.gold);
  }
  assert.equal(recordOfTally(addTo(emptyTally(), { dragon: 200, slain: 1 })).slain, 1);
});

test('landings pay as on the road, more for each in the center in a row, and a blow by the fire ends the row', () => {
  const { seen } = fight(1, HANDS.master);
  const road = createScore();
  const lands = seen.filter((e) => e.type === 'landed');
  assert.ok(lands.length >= 16);
  for (const e of lands) assert.equal(e.points, applyLanding(road, e.kind).points);
  const run = createDragon(4);
  run.score.streak = 3;
  for (let i = 0; i < 30 / TICK && run.part === 0; i++) run.step();
  assert.equal(run.streak, 0);
});

test('what the flame has not eaten is paid out, all of it, and counts down until then', () => {
  const run = createDragon(9);
  assert.deepEqual(run.bar(), { flame: 0, gold: DRAGON.pay.flame });
  run.cur = DRAGON.ways[0].length - 1;
  let left = null;
  let from = 0;
  for (let i = 0; i < 60 / TICK && run.part === 0; i++) {
    const { gold } = run.bar();
    if (left === null) run.press();
    run.step();
    if (run.pours && left === null) {
      left = run.pours;
      from = run.gold;
      assert.ok(Math.abs(left - gold) <= 1);
    }
  }
  assert.ok(left > 0);
  // The leap home is a landing in the center besides.
  assert.equal(run.gold, from + left + applyLanding(createScore(), 'perfect').points);
});

test('steady hands win and small ones do not, in about a minute', () => {
  const wins = (hands) => SEEDS.filter((s) => fight(s, hands).seen.at(-1).slain).length / SEEDS.length;
  assert.equal(wins(HANDS.good), 1);
  assert.ok(wins(HANDS.weak) > 0.3 && wins(HANDS.weak) < 0.9);
  assert.ok(wins(HANDS.child) < 0.1);
  for (const seed of SEEDS) assert.ok(fight(seed, HANDS.child).time < 75);
});

test('each ball of fire takes one tower, and the hero is off it if the third was done in time', () => {
  const { seen, run } = fight(3, HANDS.good);
  assert.deepEqual(seen.filter((e) => e.type === 'blast').map((e) => [e.part, e.safe]), [[0, true], [1, true]]);
  assert.ok(!seen.some((e) => e.type === 'crash'), 'whoever was quick hops down unhurt');
  assert.equal(seen.filter((e) => e.home && e.kind === 'perfect').length, 2);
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
  assert.deepEqual(seen.filter((e) => e.type === 'blast').map((e) => e.safe), [false, false, false]);
  assert.equal(seen.filter((e) => e.type === 'crash').length, 2);
  assert.deepEqual(seen.at(-1), { type: 'over', slain: false, gold: 0 });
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

test('a hop too short meets the edge and one too long is flat on the face, and both begin again where they were', () => {
  for (const [far, kind] of [[1.6, 'edge'], [3.95, 'face']]) {
    const run = createDragon(2);
    // On the way to the gate there is the most room to fall in.
    run.part = 2;
    run.press();
    for (let held = 0; held < chargeForDistance(far) * JUMP.chargeTime; held += TICK) run.step();
    run.release();
    const seen = [];
    for (let i = 0; i < 150; i++) {
      run.step();
      run.drain((e) => seen.push(e));
      if (run.fall?.down) assert.equal(run.pos.y, 0);
    }
    assert.deepEqual(seen.map((e) => e.type), ['release', 'fall', 'splash', 'rise']);
    assert.equal(seen[1].kind, kind);
    assert.deepEqual([run.cur, run.move, run.pos.x, run.pos.z], [0, 'idle', 0, 0]);
  }
});

// Lets go so that the hop is `far` long, and tells what came of it.
function hop(run, far, ticks) {
  const seen = [];
  run.press();
  for (let held = 0; held < chargeForDistance(far) * JUMP.chargeTime; held += TICK) run.step();
  run.release();
  for (let i = 0; i < ticks; i++) {
    run.step();
    run.drain((e) => seen.push(e));
  }
  return seen;
}

const putOn = (run, part, cur) => {
  run.part = part;
  run.cur = cur;
  const p = run.ways[part][cur];
  Object.assign(run.pos, { x: p.x, y: p.h, z: p.z });
  const to = run.ways[part][cur + 1];
  return Math.hypot(to.x - p.x, to.z - p.z);
};

test('at a ballista the hero ends on the right spot: at once after a perfect hop, by a little hop after any other', () => {
  for (const [part, off, settles] of [[0, 0.1, 0], [0, 0.8, 1], [1, -0.9, 1], [1, 3, 1]]) {
    const run = createDragon(6);
    const seen = hop(run, putOn(run, part, 4) + off, 90);
    assert.equal(seen.filter((e) => e.type === 'landed').length, 1);
    assert.equal(seen.filter((e) => e.type === 'settled').length, settles);
    const { x, z } = run.ways[part].at(-1);
    assert.deepEqual([run.pos.x, run.pos.z, run.posted()], [x, z, true]);
  }
});

test('whoever hops too far at the outer side falls to the ground beside it, in sight', () => {
  for (const seed of SEEDS.slice(0, 12)) {
    for (const part of [0, 1]) {
      for (const cur of [1, 3]) {
        for (const off of [1.1, 1.3, 1.6, 2.2]) {
          const run = createDragon(seed);
          const { x: px } = run.ways[part][cur + 1];
          const down = hop(run, putOn(run, part, cur) + off, 80).find((e) => e.type === 'splash');
          // Or on to the platform after it.
          if (!down) {
            assert.equal(run.cur, cur + 2);
            continue;
          }
          const { dx, dz } = run.hop;
          const ahead = ((down.hx + down.hz) * dx + (down.hx - down.hz) * dz) * (down.kind === 'edge' ? -1 : 1);
          assert.ok(ahead > -0.01, 'no turning round in the air');
          // From the world to the field.
          for (const k of [0, 1.35]) {
            const x = (down.x + down.hx * k + down.z + down.hz * k) * Math.SQRT1_2;
            assert.ok(Math.abs(x) > Math.abs(px) && Math.sign(x) === Math.sign(px), `${seed} ${part} ${cur} ${off}: ${x}`);
            // A phone of 375 by 812 shows 5.89 to either side.
            assert.ok(Math.abs(x) < 5.85, `${x}`);
          }
        }
      }
    }
  }
});

test('past the gate a missed hop ends close to where it came down', () => {
  for (const seed of SEEDS.slice(0, 12)) {
    for (const cur of [3, 4]) {
      const run = createDragon(seed);
      const far = putOn(run, 2, cur);
      const { x: px, z: pz } = run.pos;
      const { r } = run.ways[2][cur];
      const { r: r2 } = run.ways[2][cur + 1];
      for (const long of [r + 0.5, far - r2 - 0.35, far + r2 + 0.4]) {
        const now = createDragon(seed);
        putOn(now, 2, cur);
        const down = hop(now, long, 80).find((e) => e.type === 'splash');
        if (!down) continue;
        const { dx, dz, D } = now.hop;
        const x = (down.x + down.z) * Math.SQRT1_2 - px - dx * D;
        const z = (down.x - down.z) * Math.SQRT1_2 - pz - dz * D;
        assert.ok(Math.hypot(x, z) < 1.5, `${seed} ${cur} ${long}: ${x} ${z}`);
      }
    }
  }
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
