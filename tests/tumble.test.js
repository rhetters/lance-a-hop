import test from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { fallAt, planDrop, planFall, speedOf } from '../src/sim/tumble.js';
import { holeGap, holeLines } from '../src/sim/hole.js';
import { hopFromCharge } from '../src/sim/jump.js';
import { FALL, SCENE } from '../src/data/config.js';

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

const DIR = { x: 1, z: 0 };
const speeds = (plan, start) => {
  const fall = { ...plan, start };
  const at = [];
  for (let t = 0; t <= fall.thud + 1e-9; t += 1 / 240) at.push({ ...fallAt(fall, t, {}) });
  return at.slice(1).map((p, i) => (at[i].y - p.y) * 240);
};

test('a miss over nothing keeps the speed of the hop and never pauses in the air', () => {
  for (const charge of [0.1, 0.5, 1]) {
    const h = hopFromCharge(charge);
    const speed = speedOf({ D: h.distance, T: h.flightTime, H: h.apex });
    const lp = { x: 5, z: 0 };
    const down = speeds(planDrop(lp, DIR, null, [], speed), lp);
    assert.ok(Math.abs(down[0] - speed.down) < speed.down * 0.08, `starts at ${down[0]}, hop was at ${speed.down}`);
    assert.ok(Math.min(...down) > 6, `slows to ${Math.min(...down)}`);
  }
});

test('only a hero wholly over water goes under, and one on the bank stays on it', () => {
  const seen = { wet: 0, dry: 0 };
  for (let seed = 1; seed <= 25; seed++) {
    for (const bank of [-1.6, 0, 1.6, 3.2, 4.8]) {
      const sim = createSimulation(seed, 40);
      const [p, q] = [sim.gen.get(40), sim.gen.get(41)];
      const line = p.x - p.z + bank;
      sim.river = (x, z) => (x - z - line) * Math.SQRT1_2;
      const D = Math.hypot(q.x - p.x, q.z - p.z) - q.r - 0.8;
      if (D < p.r + 0.2) continue;
      sim.pressStart();
      sim.holdTime = ((D - 0.7) / 3.9) * 0.85;
      sim.pressEnd();
      while (sim.mode === 'flying') sim.step();
      if (sim.mode !== 'falling') continue;
      const f = sim.fall;
      const depths = [0, 0.7, 1.35].map((s) => sim.river(f.to.x + f.head.x * s, f.to.z + f.head.z * s));
      assert.equal(f.wet, depths.every((d) => d > 0));
      seen[f.wet ? 'wet' : 'dry']++;
      const started = f.thud - f.t;
      let ticks = 0;
      while (sim.mode === 'falling') { sim.step(); ticks++; }
      assert.ok(Math.abs(ticks / 60 - started - (f.wet ? 1.6 : 0.64)) < 0.04);
    }
  }
  assert.ok(seen.wet > 15 && seen.dry > 5, JSON.stringify(seen));
});

test('in the Cinder Keep a hero falls inside the hole or lies clear of it, never half and half', () => {
  const seen = { hole: 0, ground: 0 };
  for (let seed = 1; seed <= 30; seed++) {
    for (const start of [327, 328, 331, 334, 336, 344, 350, 353]) {
      for (const off of [-1.3, -0.9, -0.3, 0.3, 0.8, 1.4]) {
        const sim = createSimulation(seed, start);
        const [p, q] = [sim.gen.get(start), sim.gen.get(start + 1)];
        const D = Math.hypot(q.x - p.x, q.z - p.z) + Math.sign(off) * q.r + off;
        if (D < 0.7 || D > 4.6) continue;
        sim.pressStart();
        sim.holdTime = ((D - 0.7) / 3.9) * 0.85;
        sim.pressEnd();
        while (sim.mode === 'flying') sim.step();
        if (sim.mode !== 'falling') continue;
        const f = sim.fall;
        const lines = holeLines(sim.gen, start - 4, start + 5);
        const where = `seed ${seed} from ${start} by ${off}`;
        if (f.drop) {
          seen.hole++;
          const at = fallAt(f, f.hang + 0.7, {});
          assert.ok(holeGap(lines, at.x, at.z) < -0.45, `${where}: ${holeGap(lines, at.x, at.z)}`);
        } else {
          seen.ground++;
          for (const s of [0, 0.7, 1.35]) {
            const gap = holeGap(lines, f.to.x + f.head.x * s, f.to.z + f.head.z * s);
            assert.ok(gap > 0.1, `${where}: lies ${gap} from the hole`);
          }
        }
      }
    }
  }
  assert.ok(seen.hole > 100 && seen.ground > 5, JSON.stringify(seen));
});
