import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { hopTo, distanceToNext } from './helpers.js';

test('a run of perfect hops triggers Rally on the fifth landing', () => {
  const sim = createSimulation(1234);
  let rallyAt = -1;
  for (let i = 1; i <= 6; i++) {
    const ev = hopTo(sim, distanceToNext(sim));
    const land = ev.find((e) => e.type === 'land');
    assert.ok(land, 'landed');
    assert.equal(land.kind, 'perfect');
    if (ev.some((e) => e.type === 'rallyStart')) rallyAt = i;
  }
  assert.equal(rallyAt, 5);
});

test('a short hop lands back on the same platform for no score', () => {
  const sim = createSimulation(77);
  const ev = hopTo(sim, 0.7);
  const land = ev.find((e) => e.type === 'land');
  assert.equal(land.kind, 'same');
  assert.equal(land.points, 0);
  assert.equal(sim.cur, 0);
});

test('an overlong hop falls, reaches results in about 900 ms, and a reset starts cleanly', () => {
  const sim = createSimulation(5);
  const ev = hopTo(sim, distanceToNext(sim) + 1.6);
  assert.ok(ev.some((e) => e.type === 'fall'));
  let ticks = 0;
  const seen = [];
  while (sim.mode !== 'results' && ticks < 200) {
    sim.step();
    sim.drain((e) => seen.push(e.type));
    ticks++;
  }
  assert.equal(sim.mode, 'results');
  assert.ok(Math.abs(ticks / 60 - 0.9) < 0.05);
  assert.ok(seen.includes('splash'));
  assert.equal(sim.pressStart(), false, 'no input on results');
  sim.reset(6);
  assert.equal(sim.mode, 'idle');
  assert.equal(sim.score.total, 0);
  assert.equal(sim.pressStart(), true);
});

test('backgrounding in every state leaves a safe resting state', () => {
  for (const state of ['idle', 'charging', 'flying', 'landing', 'falling']) {
    const sim = createSimulation(11);
    if (state === 'charging') {
      sim.pressStart();
      sim.step();
    } else if (state === 'flying') {
      sim.pressStart();
      for (let i = 0; i < 30; i++) sim.step();
      sim.pressEnd();
      sim.step();
    } else if (state === 'landing') {
      sim.pressStart();
      for (let i = 0; i < 30; i++) sim.step();
      sim.pressEnd();
      while (sim.mode === 'flying') sim.step();
    } else if (state === 'falling') {
      hopTo(sim, 4.6);
    }
    sim.suspend();
    assert.ok(sim.mode === 'idle' || sim.mode === 'results', `${state} -> ${sim.mode}`);
    if (sim.mode === 'idle') assert.equal(sim.pos.y, 0);
  }
});

test('cancelled press returns to idle without a hop', () => {
  const sim = createSimulation(8);
  sim.pressStart();
  for (let i = 0; i < 20; i++) sim.step();
  sim.pressCancel();
  assert.equal(sim.mode, 'idle');
  assert.equal(sim.pressEnd(), false);
  assert.equal(sim.started, false);
});

test('input is ignored during flight and landing recovery', () => {
  const sim = createSimulation(9);
  sim.pressStart();
  for (let i = 0; i < 20; i++) sim.step();
  sim.pressEnd();
  assert.equal(sim.pressStart(), false);
  while (sim.mode === 'flying') sim.step();
  if (sim.mode === 'landing') assert.equal(sim.pressStart(), false);
});

test('sub-tick lead makes hold time continuous', () => {
  const a = createSimulation(1);
  const b = createSimulation(1);
  a.pressStart(0);
  b.pressStart(0);
  for (let i = 0; i < 20; i++) { a.step(); b.step(); }
  a.pressEnd(0);
  b.pressEnd(0.008);
  assert.ok(b.hop.D > a.hop.D);
});
