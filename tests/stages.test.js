import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { WORLDS } from '../src/worlds.js';
import { GATE, STAGES, kindOf, placeOf } from '../src/render/stages.js';
import { holeGap, holeLines, isHoled, overHole } from '../src/sim/hole.js';
import { songNames, streakChord } from '../src/audio/tunes.js';
import { createGenerator } from '../src/sim/generation.js';
import { createSimulation } from '../src/sim/simulation.js';
import { FALL, JUMP } from '../src/config.js';
import { chargeForDistance } from '../src/sim/jump.js';

const painted = (name) => existsSync(new URL(`../src/art/${name}.webp`, import.meta.url));

test('every stage is painted: ground, platforms, gateway and scenery', () => {
  assert.equal(STAGES.length, WORLDS.length);
  const used = new Set();
  STAGES.forEach((stage, i) => {
    assert.deepEqual(Object.keys(stage.sheets).sort(), [...WORLDS[i].types].sort(), WORLDS[i].name);
    const sheets = Object.values(stage.sheets).map(([sheet]) => sheet);
    for (const sheet of sheets) {
      assert.ok(!used.has(sheet), `${sheet} is shared`);
      used.add(sheet);
    }
    const names = [stage.ground, ...sheets, ...stage.gate, ...stage.main.map((m) => m.name), ...stage.small, ...(stage.banks || [])];
    for (const name of names) assert.ok(painted(name), `${WORLDS[i].name}: ${name}`);
    // Nothing made for water stands on land, and the other way about.
    for (const name of [...stage.main.map((m) => m.name), ...stage.small]) assert.equal(placeOf(name), kindOf(i), name);
    assert.equal(stage.main.at(-1).odds, 1);
  });
});

test('a platform looks as wide at the top as it is to land on', () => {
  for (const stage of STAGES) {
    for (const [sheet, side] of Object.values(stage.sheets)) {
      if (side) assert.ok(side[0][1] === 0 && side[0][0] >= 0.95 && side[0][0] <= 1, sheet);
    }
  }
});

test('past the cliff there is no ground, and short of it there is', () => {
  const seen = { over: 0, short: 0 };
  for (let seed = 1; seed <= 30; seed++) {
    for (const extra of [-0.3, 0.45, 0.8]) {
      const sim = createSimulation(seed);
      sim.reset(seed, 359);
      const [p, q] = [sim.gen.get(359), sim.gen.get(360)];
      const line = (p.x - p.z + q.x - q.z) / 2;
      sim.sky = (x, z) => (x - z - line) * Math.SQRT1_2;
      const gap = Math.hypot(q.x - p.x, q.z - p.z);
      const reach = extra < 0 ? gap - q.r + extra - 0.4 * (seed % 3) : gap + q.r + extra;
      sim.pressStart();
      sim.holdTime = chargeForDistance(reach) * JUMP.chargeTime;
      sim.pressEnd();
      for (let i = 0; i < 400 && sim.mode !== 'falling' && sim.mode !== 'idle'; i++) sim.step();
      if (sim.mode !== 'falling') continue;
      const { fall } = sim;
      const out = sim.sky(fall.start.x, fall.start.z);
      assert.equal(!!fall.drop, out > FALL.rim, `seed ${seed}: ${out.toFixed(2)}`);
      if (!fall.drop) assert.ok(sim.sky(fall.to.x, fall.to.z) < 0.35, `seed ${seed} lies over nothing`);
      seen[fall.drop ? 'over' : 'short']++;
    }
  }
  assert.ok(seen.over > 10 && seen.short > 5, JSON.stringify(seen));
});

test('no hop on or off a stage\'s first platform runs into a post of its gateway', () => {
  const posts = [-GATE.half, GATE.half].map((z) => [z * Math.sin(GATE.turn), z * Math.cos(GATE.turn)]);
  const turns = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const gen = createGenerator(seed);
    for (let n = 40; n < 400; n += 40) {
      const [a, p, b] = [gen.get(n - 1), gen.get(n), gen.get(n + 1)];
      turns.add(`${p.axis}${b.axis}`);
      for (const q of [a, b]) {
        const long = Math.hypot(q.x - p.x, q.z - p.z);
        for (const [x, z] of posts) {
          const off = Math.abs((q.x - p.x) * z - (q.z - p.z) * x) / long;
          assert.ok(off > 0.85, `seed ${seed}, platform ${n}: ${off.toFixed(2)}`);
        }
      }
    }
  }
  assert.equal(turns.size, 4);
});

test('a song named for several stages plays through all of them', () => {
  const names = songNames(['music-menu', 'music-stage-01-03', 'music-stage-04', 'music-stage-04-06', 'music-stage-10']);
  const stage = (n) => names.get(`music-stage-${String(n).padStart(2, '0')}`);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 10].map(stage), [
    'music-stage-01-03', 'music-stage-01-03', 'music-stage-01-03', 'music-stage-04',
    'music-stage-04-06', 'music-stage-04-06', undefined, 'music-stage-10',
  ]);
  assert.equal(names.get('music-menu'), 'music-menu');
});

test('one more trumpet for each perfect landing in a row, five at most', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 20].map((n) => streakChord(n, true).length), [1, 2, 3, 4, 5, 5, 5]);
  assert.deepEqual(streakChord(5, false), [0, 4, 7, 12, 16]);
});

test('a platform whose foot hangs over the hole stands on a pillar', () => {
  let edges = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const gen = createGenerator(seed);
    for (let n = 320; n < 360; n++) {
      const p = gen.get(n);
      // The spots round its foot that lie clear inside the hole.
      const lines = holeLines(gen, 320, 359);
      let over = false;
      for (let a = 0; a < 6.28; a += 0.2) over ||= holeGap(lines, p.x + Math.cos(a) * p.r, p.z + Math.sin(a) * p.r) < 0;
      if (over) assert.ok(overHole(gen, p), `seed ${seed}, platform ${n}`);
      if (over && !isHoled(p)) edges++;
    }
  }
  assert.ok(edges > 40, `${edges} at the edge`);
});
