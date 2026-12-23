import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { planFall } from '../src/sim/tumble.js';
import { FALL, SCENE } from '../src/config.js';

// Every miss a player could make from the first platforms of many runs.
function misses(fn) {
  for (let seed = 1; seed <= 24; seed++) {
    const sim = createSimulation(seed);
    for (let n = 3; n < 60; n += 4) {
      const a = sim.gen.get(n);
      const b = sim.gen.get(n + 1);
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const dir = { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
      const columns = [];
      for (let i = n - 3; i <= n + 4; i++) columns.push(sim.gen.get(i));
      for (let D = 0.7; D <= 4.6; D += 0.15) {
        const lp = { x: a.x + dir.x * D, z: a.z + dir.z * D };
        const near = columns.reduce((p, q) => (Math.hypot(lp.x - q.x, lp.z - q.z) < Math.hypot(lp.x - p.x, lp.z - p.z) ? q : p));
        if (Math.hypot(lp.x - near.x, lp.z - near.z) <= near.r * 1.06) continue;
        fn(planFall(lp, dir, near, columns), columns, near, `seed ${seed} n ${n} D ${D.toFixed(2)}`);
      }
      sim.gen.release(n - 3);
    }
  }
}

test('a fallen hero never lies inside a platform, nor passes through one on the way', () => {
  let count = 0;
  let worst = Infinity;
  misses((f, columns, near, where) => {
    count++;
    for (const c of columns) {
      for (let s = 0; s <= FALL.length; s += 0.15) {
        const d = Math.hypot(f.to.x + f.head.x * s - c.x, f.to.z + f.head.z * s - c.z) - c.r;
        worst = Math.min(worst, d);
        assert.ok(d > 0.28, `${where}: body ${d.toFixed(2)} from platform ${c.index}`);
      }
      for (let u = 0; u <= 1; u += 0.1) {
        const d = Math.hypot(f.from.x + (f.to.x - f.from.x) * u - c.x, f.from.z + (f.to.z - f.from.z) * u - c.z) - c.r;
        assert.ok(d > -0.02, `${where}: path crosses platform ${c.index} by ${(-d).toFixed(2)}`);
      }
    }
  });
  assert.ok(count > 1500, `${count} misses, closest ${worst}`);
});

test('just short of a platform catches its edge, any other miss is on the face', () => {
  const kinds = { edge: 0, face: 0 };
  misses((f) => { kinds[f.kind]++; });
  assert.ok(kinds.edge > 150 && kinds.face > 150, JSON.stringify(kinds));
  const p = { x: 3, z: 0, r: 1, index: 1 };
  assert.equal(planFall({ x: 1.7, z: 0 }, { x: 1, z: 0 }, p, [p]).kind, 'edge');
  assert.equal(planFall({ x: 4.2, z: 0 }, { x: 1, z: 0 }, p, [p]).kind, 'face');
  assert.equal(planFall({ x: 1.0, z: 0 }, { x: 1, z: 0 }, p, [p]).kind, 'face');
});

test('both falls end still, at ground level', () => {
  for (const D of [2.0, 4.6]) {
    const sim = createSimulation(5);
    sim.pressStart();
    while (sim.charge < (D - 0.7) / 3.9) sim.step();
    sim.pressEnd();
    for (let i = 0; i < 200; i++) sim.step();
    if (sim.mode !== 'results') continue;
    assert.equal(sim.pos.y, SCENE.hazardY);
    const at = { ...sim.pos };
    for (let i = 0; i < 30; i++) sim.step();
    assert.deepEqual(sim.pos, at);
  }
});
