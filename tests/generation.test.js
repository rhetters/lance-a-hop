import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGenerator, worldOf } from '../src/sim/generation.js';
import { GEN, JUMP, WORLD } from '../src/data/config.js';
import { BRINK } from '../src/data/endless.js';
import { LANDS } from '../src/data/worlds.js';

const SEEDS = Array.from({ length: 24 }, (_, i) => 1 + i * 7919);
const COUNT = 10000;

test('same seed gives the same sequence', () => {
  const a = createGenerator(42);
  const b = createGenerator(42);
  for (let i = 0; i < 500; i++) {
    const p = a.get(i);
    const q = b.get(i);
    assert.equal(p.x, q.x);
    assert.equal(p.z, q.z);
    assert.equal(p.r, q.r);
    assert.equal(p.type, q.type);
  }
});

test('every gap is reachable and no platforms overlap across 10,000 platforms from 24 seeds', () => {
  for (const seed of SEEDS) {
    const g = createGenerator(seed);
    let prev = g.get(0);
    let same = 0;
    let lastAxis = -1;
    let lastKind = '';
    for (let n = 1; n < COUNT; n++) {
      const p = g.get(n);
      const gap = Math.hypot(p.x - prev.x, p.z - prev.z);
      assert.ok(gap <= JUMP.Dmax + 1e-9, `seed ${seed} n ${n}: gap ${gap} beyond Dmax`);
      assert.ok(gap - p.r >= JUMP.Dmin - 1e-9 || gap - p.r - prev.r > 0, 'shortest hop must not be required to be negative');
      assert.ok(gap - p.r - prev.r >= 0.45, `seed ${seed} n ${n}: rims too close or overlapping`);
      assert.ok(p.r >= GEN.rMin - 1e-9 && p.r <= 1.3 + 1e-9, `radius ${p.r}`);
      assert.ok(p.axis === 0 || p.axis === 1);
      same = p.axis === lastAxis ? same + 1 : 1;
      if (n >= GEN.softEntryCount) assert.ok(same <= GEN.maxSameAxis, 'axis run too long');
      assert.ok(!(p.kind === 'long' && lastKind === 'long'), 'long spans back to back');
      lastAxis = p.axis;
      lastKind = p.kind;
      prev = p;
      g.release(n - 4);
    }
  }
});

test('soft entry: first three platforms are large', () => {
  const g = createGenerator(7);
  for (let i = 0; i < 3; i++) assert.equal(g.get(i).r, GEN.softEntryRadius);
  assert.equal(g.get(1).axis, 0);
  assert.equal(g.get(2).axis, 1);
});

test('authored rhythm: breathers and long spans appear at the specified cadence', () => {
  const g = createGenerator(99);
  const breathers = [];
  const longs = [];
  for (let n = 0; n < 2000; n++) {
    const p = g.get(n);
    if (p.kind === 'breather') breathers.push(n);
    if (p.kind === 'long') longs.push(n);
  }
  for (let i = 1; i < breathers.length; i++) {
    const d = breathers[i] - breathers[i - 1];
    assert.ok(d >= 7 && d <= 12, `breather spacing ${d}`);
  }
  for (let i = 1; i < longs.length; i++) {
    const d = longs[i] - longs[i - 1];
    assert.ok(d >= 13 && d <= 21, `long span spacing ${d}`);
  }
});

test('worlds change every 40 platforms with a gate, and past the last there is only space', () => {
  const g = createGenerator(5);
  assert.equal(worldOf(0), 0);
  assert.equal(worldOf(39), 0);
  assert.equal(worldOf(40), 1);
  assert.equal(worldOf(BRINK), 9);
  assert.equal(worldOf(BRINK + 1), 10);
  assert.equal(g.get(BRINK).kind, 'gate');
  assert.equal(worldOf(20_000), 10);
  for (let w = 1; w < 10; w++) assert.equal(g.get(w * 40).kind, 'gate');
  for (let n = 0; n < 500; n++) {
    const p = g.get(n);
    assert.ok(p.type < LANDS[p.world].types.length);
  }
});

test('difficulty plateaus after index 160', () => {
  const g = createGenerator(3);
  let maxGapEarly = 0;
  for (let n = 0; n < 5000; n++) {
    const p = g.get(n);
    if (n > GEN.plateauIndex && p.kind === 'normal') {
      assert.ok(p.gap <= GEN.centreGapCap + 1e-9);
      assert.ok(p.r >= GEN.rMin - 1e-9);
    }
    if (n < 40 && p.kind === 'normal') maxGapEarly = Math.max(maxGapEarly, p.gap);
  }
  assert.ok(maxGapEarly < GEN.centreGapCap);
});
