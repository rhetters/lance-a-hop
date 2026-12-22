import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/sim/rng.js';
import { createRun, insidePlatform } from '../src/sim/run.js';
import { CFG } from '../src/config.js';

test('rng is deterministic per seed', () => {
  const a = createRng(42), b = createRng(42), c = createRng(43);
  const sa = Array.from({ length: 5 }, a.next), sb = Array.from({ length: 5 }, b.next), sc = Array.from({ length: 5 }, c.next);
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
});

test('generation respects gaps, reachability and straight arches', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const run = createRun({ seed });
    while (run.platforms.length < 200) { run.index = run.platforms.length - 2; run.next(); }
    const P = run.platforms;
    let arches = 0;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i];
      const dist = Math.hypot(b.x - a.x, b.z - a.z);
      const gap = dist - a.half - b.half;
      assert.ok(gap >= CFG.gen.minGap - 1e-9 && gap <= CFG.gen.maxGap + 1e-9, `gap ${gap}`);
      assert.ok(dist <= CFG.charge.maxTime * CFG.charge.speed - 0.3, 'reachable with room to spare');
      assert.equal(b.inDir, a.outDir);
      if (b.arch) {
        arches++;
        assert.equal(b.outDir, b.inDir, 'arch passage is straight');
        assert.equal(b.pickup, null, 'no pickup under arches');
      }
    }
    assert.ok(arches >= 15, `arches appear regularly (${arches})`);
  }
});

test('ideal charge lands perfectly and scores a streak', () => {
  const run = createRun({ seed: 9 });
  const gains = [];
  for (let i = 0; i < 4; i++) {
    const out = run.jump(run.idealCharge());
    assert.equal(out.type, 'land');
    assert.ok(out.perfect);
    gains.push(out.gain);
  }
  assert.deepEqual(gains, [2, 4, 6, 8]);
  assert.equal(run.score, 20);
  assert.equal(run.maxStreak, 4);
});

test('non-perfect landing scores 1 and resets streak', () => {
  const run = createRun({ seed: 11 });
  run.jump(run.idealCharge());
  const n = run.next();
  const ideal = run.idealCharge();
  const off = (Math.min(CFG.landing.perfectRadius, n.half * 0.4) + 0.1) / CFG.charge.speed;
  const out = run.jump(ideal + off);
  assert.equal(out.type, 'land');
  assert.equal(out.perfect, false);
  assert.equal(out.gain, 1);
  assert.equal(run.streak, 0);
});

test('tiny hop stays home; huge hop falls and ends the run', () => {
  const run = createRun({ seed: 5 });
  assert.equal(run.jump(0.01).type, 'stay');
  assert.equal(run.over, false);
  const out = run.jump(CFG.charge.maxTime * 5);
  assert.equal(out.type, 'fall');
  assert.equal(out.fallKind, 'long');
  assert.equal(run.over, true);
  assert.equal(run.jump(0.5), null);
});

test('pickups and arch prestige honour perks', () => {
  const run = createRun({ seed: 21, mats: ['stone'], perks: { stoneBonus: 1, archBonus: 1, archMult: 2 } });
  let gotArch = false, gotPickup = false;
  for (let i = 0; i < 40; i++) {
    const n = run.next();
    const out = run.jump(run.idealCharge());
    if (n.arch) { gotArch = true; assert.equal(out.prestige, (1 + 1) * 2 + 1); }
    if (out.pickup) { gotPickup = true; assert.equal(out.pickup.mat, 'stone'); assert.equal(out.pickup.amount, 2); }
  }
  assert.ok(gotArch && gotPickup);
  assert.equal(run.gathered.wood, 0);
  assert.ok(run.gathered.stone > 0);
});

test('insidePlatform handles boxes and cylinders', () => {
  assert.ok(insidePlatform({ kind: 'box', x: 0, z: 0, half: 1 }, 0.99, -0.99));
  assert.ok(!insidePlatform({ kind: 'cyl', x: 0, z: 0, half: 1 }, 0.9, 0.9));
});
