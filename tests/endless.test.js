import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createSimulation } from '../src/sim/simulation.js';
import { RULES, replayEndless } from '../src/sim/replay.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { mulberry32 } from '../src/sim/rng.js';
import { JUMP, QUEST, TICK } from '../src/data/config.js';
import { BRINK, FLAGS, MOON, SIGHTS, STRETCHES, TOLD, TRY, songAt, stretchOf } from '../src/data/endless.js';
import { STAGES } from '../src/render/stages.js';
import { emptyTally } from '../src/sim/record.js';
import { handle } from '../server/board.js';
import { roadOf } from '../server/roads.js';
import { localDatabase } from '../server/local.js';

function play(seed, hops, off = 0.12) {
  const rnd = mulberry32(seed + 7).next;
  const sim = createSimulation(seed);
  sim.reset(seed, QUEST.last, true);
  while (sim.reached < QUEST.last + hops) {
    while (sim.mode !== 'idle') {
      assert.ok(!['results', 'grail', 'asking'].includes(sim.mode), `${sim.mode} at ${sim.reached}`);
      sim.step();
    }
    const next = sim.gen.get(sim.cur + 1);
    const hold = chargeForDistance(Math.hypot(next.x - sim.pos.x, next.z - sim.pos.z) + (rnd() - 0.5) * 2 * off) * JUMP.chargeTime;
    sim.pressStart(rnd() * TICK);
    while (sim.holdTime + TICK < hold) sim.step();
    sim.pressEnd(rnd() * TICK);
    sim.suspend();
    sim.events.length = 0;
  }
  return { sim, ride: { seed, free: 0, holds: sim.holds, waits: sim.waits, crew: [[0, ['lance']]] } };
}

test('flags stand along the road in space only, pay one prestige each, and count when told again', () => {
  const { sim, ride } = play(9, 150);
  const at = [];
  const fresh = createSimulation(9);
  for (let i = 0; i <= sim.reached; i++) if (fresh.gen.get(i).flag) at.push(i);
  assert.ok(at.length > 8 && at[0] > BRINK);
  at.slice(1).forEach((n, i) => assert.ok(n - at[i] >= FLAGS.every[0] && n - at[i] <= FLAGS.every[1]));
  assert.equal(sim.haul.prestige, at.length);
  assert.equal(replayEndless(ride).flags, at.length);
});

test('the road goes on past the Grail for thousands of platforms, and comes out the same when told again', () => {
  const { sim, ride } = play(11, 6000);
  assert.ok(sim.reached >= 6399);
  assert.ok(sim.gen.base > 6000, 'what is behind is forgotten');
  const told = replayEndless(JSON.parse(JSON.stringify(ride)));
  assert.deepEqual([told.endless, told.spaceGold, told.moon], [sim.reached, sim.score.total, 1]);
});

test('a quest still ends at the Grail', () => {
  const sim = createSimulation(5);
  assert.equal(sim.last, QUEST.last);
  sim.reset(5, QUEST.last, true);
  sim.reset(5, 0);
  assert.equal(sim.last, QUEST.last);
});

test('the Moon is three stages past the Grail, and every sight is painted', () => {
  assert.equal(MOON, QUEST.last + 1 + 120);
  SIGHTS.forEach((s, i) => assert.ok(!i || s.at > SIGHTS[i - 1].at));
  const names = [...SIGHTS.map((s) => s.art), STAGES[10].ground, ...STAGES[10].main.map((m) => m.name), ...STAGES[10].small, ...STAGES[10].banks];
  for (const name of names) assert.ok(existsSync(new URL(`../src/assets/art/${name}.webp`, import.meta.url)), name);
});

test('rocks and ice take the place of the stars for a stretch, and every number to try begins before something new', () => {
  const { at, to } = STRETCHES[0];
  assert.ok(at > SIGHTS[1].at && to < SIGHTS[2].at, 'between Mars and Jupiter');
  assert.deepEqual([at - 1, at, to, to + 1].map((n) => !!stretchOf(n)), [false, true, true, false]);
  for (const s of STRETCHES) assert.equal(s.looks.length, 3);
  assert.equal(TRY.length, 3 + TOLD.length);
  TRY.forEach((n, i) => assert.ok(!i || n > TRY[i - 1]));
  for (const s of SIGHTS) assert.equal(songAt(s.at), 'music-moon');
  assert.equal(songAt(SIGHTS[1].at + 100), '');
});

test('the board of Endless Mode takes only those who found the Grail, and goes by platforms', async () => {
  const db = localDatabase();
  const now = Date.UTC(2027, 0, 5);
  const key = 'a'.repeat(32);
  const ask = async (path, body, at) => (await handle(new Request(`http://x${path}`, { method: 'POST', body: JSON.stringify(body) }), db, at)).json();
  const send = async (seed, hops, at) => {
    const { ride } = play(seed, hops);
    return ask('/ride', { key, name: [5, 15, 2], rules: RULES, kind: 'endless', ride: { ...ride, ticket: await roadOf(db, seed, now) } }, at);
  };
  const later = now + 3600_000;
  assert.equal((await send(3, 20, later)).kept, true);
  assert.equal((await ask('/board', { span: 'endless' }, later)).top.length, 0);
  await db.prepare('UPDATE riders SET tally = ?').bind(JSON.stringify({ ...emptyTally(), grails: 1 })).run();
  assert.equal((await send(4, 130, later)).beats.endless, true);
  assert.equal((await send(6, 30, later)).beats.endless, false);
  const { top } = await ask('/board', { span: 'endless' }, later);
  assert.equal(top[0].score, 529);
  assert.equal(top[0].record.moon, 1);
  // The boards of quests know nothing of it.
  assert.equal((await ask('/board', { span: 'all' }, later)).top.length, 0);
});
