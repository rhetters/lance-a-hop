import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { RULES, replay } from '../src/sim/replay.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { mulberry32 } from '../src/sim/rng.js';
import { JUMP, TICK } from '../src/data/config.js';
import { isName, nameOf, pickName } from '../src/data/names.js';
import { handle, weekOf } from '../server/board.js';
import { localDatabase } from '../server/local.js';

// Plays a run tick by tick as the game does, with holds that fall between ticks.
function play(seed, party, free, hops, miss = 0.05) {
  const rnd = mulberry32(seed + 99).next;
  const sim = createSimulation(seed);
  sim.setParty(party);
  sim.setFree(free);
  const over = () => ['results', 'grail'].includes(sim.mode);
  for (let i = 0; i < hops && !over(); i++) {
    while (sim.mode !== 'idle' && !over()) {
      sim.step();
      sim.goOn();
    }
    if (over()) break;
    const next = sim.gen.get(sim.cur + 1);
    const far = Math.hypot(next.x - sim.pos.x, next.z - sim.pos.z) + (rnd() - 0.5) * (rnd() < miss ? 4 : 0.5);
    const hold = chargeForDistance(far) * JUMP.chargeTime;
    sim.pressStart(rnd() * TICK);
    while (sim.holdTime + TICK < hold) sim.step();
    sim.pressEnd(rnd() * TICK);
  }
  while (!over() && sim.mode !== 'idle') {
    sim.step();
    sim.giveUp();
  }
  return { score: sim.score.total, hops: sim.reached, run: { seed, party, free, holds: sim.holds } };
}

test('a run told again from its holds comes to the same score and platform', () => {
  let most = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { score, hops, run } = play(seed, 1 + (seed % 3), seed % 3, seed % 10 ? 120 : 600, seed % 10 ? 0.05 : 0.003);
    most = Math.max(most, hops);
    assert.deepEqual(replay(JSON.parse(JSON.stringify(run))), { score, hops }, `seed ${seed}`);
  }
  assert.ok(most > 150, `went no farther than ${most}`);
});

const KEYS = ['a', 'b', 'c'].map((c) => c.repeat(32));
const NOW = Date.UTC(2026, 11, 24);

function server() {
  const db = localDatabase();
  return async (path, body, now = NOW) => {
    const res = await handle(new Request(`http://x${path}`, { method: 'POST', body: JSON.stringify(body) }), db, now);
    return { status: res.status, ...(await res.json()) };
  };
}
const ride = (key, played, more) => ({ key, name: [0, 1, 2], hero: 'lance', rules: RULES, run: played.run, ...more });

test('the board ranks riders by the score it works out', async () => {
  const ask = server();
  const runs = [3, 4, 5].map((seed) => play(seed, 3, 2, 60));
  for (const [i, r] of runs.entries()) assert.equal((await ask('/ride', ride(KEYS[i], r, { score: 999999 }))).score, r.score);
  const { top, me } = await ask('/board', { span: 'all', key: KEYS[1] });
  assert.deepEqual(top.map((t) => t.score), runs.map((r) => r.score).sort((a, b) => b - a));
  assert.equal(me.score, runs[1].score);
  assert.equal(top[me.rank - 1].me, true);
  assert.ok(!JSON.stringify(top).includes('"id"'), 'ids stay on the server');
});

test('only a better run counts, and a new week starts afresh', async () => {
  const ask = server();
  const [low, high] = [play(3, 1, 0, 8), play(4, 3, 2, 80)].sort((a, b) => a.score - b.score);
  await ask('/ride', ride(KEYS[0], high));
  assert.deepEqual((await ask('/ride', ride(KEYS[0], low))).beats, { all: false, week: false });
  const later = NOW + 7 * 24 * 3600 * 1000;
  assert.equal((await ask('/board', { span: 'week' }, later)).top.length, 0);
  assert.deepEqual((await ask('/ride', ride(KEYS[0], low), later)).beats, { all: false, week: true });
  assert.equal((await ask('/board', { span: 'week' }, later)).top[0].score, low.score);
  assert.equal((await ask('/board', { span: 'all' }, later)).top[0].score, high.score);
  assert.equal(weekOf(Date.UTC(2026, 11, 20, 23, 59)) + 1, weekOf(Date.UTC(2026, 11, 21)));
});

test('a quest from before continues still counts, unless it had checkpoints', async () => {
  const ask = server();
  const old = play(3, 2, 0, 10);
  const { free, ...run } = old.run;
  assert.equal(free, 0);
  assert.equal((await ask('/ride', ride(KEYS[0], old, { rules: 1, run: { ...run, checkpoints: 0 } }))).score, old.score);
  assert.equal((await ask('/ride', ride(KEYS[0], old, { rules: 1, run: { ...run, checkpoints: 1 } }))).status, 400);
});

test('nonsense is refused, and leaving wipes the rider', async () => {
  const ask = server();
  const good = play(3, 1, 0, 10);
  const { run } = good;
  for (const bad of [
    { key: 'short' }, { name: ['Rude', 0, 0] }, { name: [0, 0, 999] }, { hero: 'nobody' }, { rules: RULES + 1 }, { run: null },
    { run: { ...run, party: 9 } }, { run: { ...run, holds: ['x'] } }, { run: { ...run, holds: [] } },
    { run: { ...run, party: 1, holds: [0, 0, ...run.holds, 9, 9, 9, 9, 9, 9] } },
  ]) assert.equal((await ask('/ride', ride(KEYS[0], good, bad))).status, 400, JSON.stringify(bad).slice(0, 60));
  assert.equal((await ask('/board', { span: 'constructor' })).status, 400);
  assert.equal((await ask('/constructor', {})).status, 404);
  await ask('/ride', ride(KEYS[0], good));
  await ask('/leave', { key: KEYS[0] });
  assert.equal((await ask('/board', { span: 'all' })).top.length, 0);
});

test('every name that can be picked is a real one', () => {
  for (const pick of [() => 0, () => 0.5, () => 0.9999999]) {
    const name = pickName(pick);
    assert.ok(isName(name));
    assert.ok(!Object.values(nameOf(name)).join().includes('undefined'));
  }
});

test('the board shows who rode in each best quest', async () => {
  const ask = server();
  const [low, high] = [play(3, 1, 0, 8), play(4, 3, 2, 80)].sort((a, b) => a.score - b.score);
  const all = ['uther', 'lance', 'merlin'];
  await ask('/ride', ride(KEYS[0], high, { hero: 'uther', riders: all.slice(0, high.run.party) }));
  const later = NOW + 7 * 24 * 3600 * 1000;
  await ask('/ride', ride(KEYS[0], low, { hero: 'lance', riders: ['lance', 'merlin', 'uther'].slice(0, low.run.party) }), later);
  const best = (await ask('/board', { span: 'all' }, later)).top[0];
  assert.deepEqual([best.hero, best.party], ['uther', all.slice(0, high.run.party)]);
  assert.deepEqual((await ask('/board', { span: 'week' }, later)).top[0].party[0], 'lance');
  // The game before this did not say who rode.
  assert.equal((await ask('/ride', ride(KEYS[1], high))).score, high.score);
  assert.equal((await ask('/board', { span: 'all' }, later)).top.find((t) => t.hero === 'lance').party, null);
  for (const riders of [['uther'], ['lance', 'uther', 'merlin'], ['uther', 'uther', 'lance'], ['uther', 'nobody', 'lance'], 'uther']) {
    if (high.run.party === 3) assert.equal((await ask('/ride', ride(KEYS[2], high, { hero: 'uther', riders }))).status, 400);
  }
});
