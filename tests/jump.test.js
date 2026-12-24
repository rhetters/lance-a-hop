import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chargeFromHold, hopFromCharge, arcHeight, resolveLanding, chargeForDistance } from '../src/sim/jump.js';
import { JUMP } from '../src/data/config.js';

test('charge is linear and clamps at full', () => {
  assert.equal(chargeFromHold(0), 0);
  assert.equal(chargeFromHold(-1), 0);
  assert.ok(Math.abs(chargeFromHold(JUMP.chargeTime / 2) - 0.5) < 1e-9);
  assert.equal(chargeFromHold(JUMP.chargeTime), 1);
  assert.equal(chargeFromHold(JUMP.chargeTime * 3), 1);
});

test('distance, flight time and apex follow their formulas', () => {
  const a = hopFromCharge(0);
  const b = hopFromCharge(1);
  assert.equal(a.distance, JUMP.Dmin);
  assert.equal(b.distance, JUMP.Dmax);
  assert.ok(Math.abs(b.flightTime - 0.6) < 1e-9);
  assert.ok(Math.abs(b.apex - 1.8) < 1e-9);
});

test('hold maps to distance smoothly with no dead zones', () => {
  let last = -Infinity;
  const step = JUMP.chargeTime / 1000;
  for (let i = 0; i <= 1000; i++) {
    const d = hopFromCharge(chargeFromHold(i * step)).distance;
    assert.ok(d > last, 'distance must strictly increase');
    if (i > 0) assert.ok(d - last < 0.01, 'no jumps in the range');
    last = d;
  }
});

test('arc is zero at both ends and peaks at apex', () => {
  assert.equal(arcHeight(0, 2), 0);
  assert.equal(arcHeight(1, 2), 0);
  assert.equal(arcHeight(0.5, 2), 2);
});

test('chargeForDistance inverts hopFromCharge', () => {
  for (const d of [0.7, 1.5, 3.2, 4.6]) {
    assert.ok(Math.abs(hopFromCharge(chargeForDistance(d)).distance - d) < 1e-9);
  }
});

const plats = [
  { index: 4, x: 0, z: 0, r: 1 },
  { index: 5, x: 3, z: 0, r: 1 },
  { index: 6, x: 6, z: 0, r: 1 },
];

test('landing resolution: perfect, landed, edge forgiveness, fall', () => {
  assert.equal(resolveLanding(3.1, 0, plats, 4, 0.06).kind, 'perfect');
  assert.equal(resolveLanding(3.19, 0, plats, 4, 0.06).kind, 'perfect');
  assert.equal(resolveLanding(3.5, 0, plats, 4, 0.06).kind, 'landed');
  assert.equal(resolveLanding(4.05, 0, plats, 4, 0.06).kind, 'landed');
  assert.equal(resolveLanding(4.1, 0, plats, 4, 0.06).kind, 'fall');
  assert.equal(resolveLanding(4.1, 0, plats, 4, 0.14).kind, 'landed');
});

test('landing on the starting platform counts as same, overshoot resolves to the further platform', () => {
  assert.equal(resolveLanding(0.7, 0, plats, 4, 0.06).kind, 'same');
  const r = resolveLanding(6.05, 0, plats, 4, 0.06);
  assert.equal(r.kind, 'perfect');
  assert.equal(r.platform.index, 6);
});
