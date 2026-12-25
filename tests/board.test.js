import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { RULES, replayQuest } from '../src/sim/replay.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { mulberry32 } from '../src/sim/rng.js';
import { JUMP, TICK } from '../src/data/config.js';
import { isName, nameOf, pickName } from '../src/data/names.js';
import { handle, weekOf } from '../server/board.js';
import { localDatabase } from '../server/local.js';
import { DAILY } from '../src/data/dailies.js';
import { courseOf, seedOf, turnOf } from '../src/sim/course.js';
import { createJoust } from '../src/sim/joust.js';
import { ride as rideCourse } from './rider.js';

// Plays a run tick by tick as the game does, with holds that fall between ticks.
const HEROES = ['lance', 'uther', 'merlin'];
function play(seed, party, free, hops, miss = 0.05, start = 0) {
  const rnd = mulberry32(seed + 99).next;
  const sim = createSimulation(seed, start);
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
  return { score: sim.score.total, hops: sim.reached, run: { seed, start, free, holds: sim.holds, waits: sim.waits, crew: [[0, HEROES.slice(0, party)]] } };
}

test('a run told again from its holds comes to the same score and platform', () => {
  let most = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const { score, hops, run } = play(seed, 1 + (seed % 3), seed % 3, seed % 10 ? 120 : 600, seed % 10 ? 0.05 : 0.003);
    most = Math.max(most, hops);
    const told = replayQuest(JSON.parse(JSON.stringify(run)));
    assert.deepEqual([told.score, told.hops], [score, hops], `seed ${seed}`);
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
const ride = (key, played, more) => ({ key, name: [0, 1, 2], rules: RULES, kind: 'quest', ride: played.run, ...more });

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
  const next = play(6, 1, 0, 8);
  await ask('/ride', ride(KEYS[0], high));
  assert.deepEqual((await ask('/ride', ride(KEYS[0], low))).beats, { all: false, week: false });
  const later = NOW + 7 * 24 * 3600 * 1000;
  assert.equal((await ask('/board', { span: 'week' }, later)).top.length, 0);
  assert.deepEqual((await ask('/ride', ride(KEYS[0], next), later)).beats, { all: false, week: true });
  assert.equal((await ask('/board', { span: 'week' }, later)).top[0].score, next.score);
  assert.equal((await ask('/board', { span: 'all' }, later)).top[0].score, high.score);
  assert.equal(weekOf(Date.UTC(2026, 11, 20, 23, 59)) + 1, weekOf(Date.UTC(2026, 11, 21)));
});

test('nonsense is refused, and leaving wipes the rider', async () => {
  const ask = server();
  const good = play(3, 1, 0, 10);
  const { run } = good;
  const no = (more) => ({ ride: { ...run, ...more } });
  for (const bad of [
    { key: 'short' }, { name: ['Rude', 0, 0] }, { name: [0, 0, 999] }, { rules: RULES - 1 }, { ride: null }, { kind: 'constructor' }, { kind: 'daily' }, { kind: 'side' },
    no({ crew: [] }), no({ crew: [[0, ['nobody']]] }), no({ crew: [[0, ['lance', 'lance']]] }), no({ crew: [[1, ['lance']]] }), no({ crew: [[0, ['lance']], [2, ['uther']]] }), no({ start: 41 }), no({ start: 400 }),
    no({ holds: ['x'] }), no({ waits: undefined }), no({ waits: [1] }), no({ waits: run.waits.map(() => -1) }), no({ holds: [] }),
    no({ holds: [0, 0, ...run.holds, 9, 9, 9, 9, 9, 9], waits: Array(run.holds.length + 8).fill(0) }),
  ]) assert.equal((await ask('/ride', ride(KEYS[0], good, bad))).status, 400, JSON.stringify(bad).slice(0, 80));
  assert.equal((await ask('/board', { span: 'constructor' })).status, 400);
  assert.equal((await ask('/constructor', {})).status, 404);
  await ask('/ride', ride(KEYS[0], good));
  await ask('/leave', { key: KEYS[0] });
  assert.equal((await ask('/board', { span: 'all' })).top.length, 0);
  assert.equal((await ask('/ride', ride(KEYS[0], good))).score, good.score, 'nothing of the rider is left');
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
  const high = play(4, 3, 2, 80);
  await ask('/ride', ride(KEYS[0], { run: { ...high.run, crew: [[0, ['uther', 'lance', 'merlin']]] } }));
  const later = NOW + 7 * 24 * 3600 * 1000;
  await ask('/ride', ride(KEYS[0], play(3, 1, 0, 8)), later);
  assert.deepEqual((await ask('/board', { span: 'all' }, later)).top[0].party, ['uther', 'lance', 'merlin']);
  assert.deepEqual((await ask('/board', { span: 'week' }, later)).top[0].party, ['lance']);
});

const recordAt = async (ask, now) => (await ask('/board', { span: 'all', key: KEYS[0] }, now)).top[0].record;

test('levels and deeds are counted by the server, and no ride counts twice', async () => {
  const ask = server();
  const good = play(4, 3, 2, 80);
  await ask('/ride', ride(KEYS[0], good, { record: { grails: 9 }, tally: { grails: 9 } }));
  const once = await recordAt(ask);
  const told = replayQuest(good.run);
  assert.deepEqual([once.farthest, once.runs, once.perfects, once.grails, once.gold], [good.hops, 1, told.perfects, 0, good.score]);
  assert.ok(once.levels > 0);
  assert.equal((await ask('/ride', ride(KEYS[0], good))).status, 400);
  assert.deepEqual(await recordAt(ask), once);
  assert.equal((await ask('/record', { key: KEYS[0], record: once })).status, 404);
});

test('the coach takes nobody farther than they have come', async () => {
  const ask = server();
  await ask('/ride', ride(KEYS[0], play(3, 1, 0, 8)));
  const { farthest } = await recordAt(ask);
  const far = play(5, 3, 2, 600, 0, 360);
  assert.equal(far.hops, 399);
  assert.equal((await ask('/ride', ride(KEYS[0], far))).kept, true);
  const after = await recordAt(ask);
  assert.deepEqual([after.farthest, after.grails, after.runs], [farthest, 0, 2]);
});

test('a party of three says there is a Town, and a free continue a Kingdom', () => {
  const tier = (party, free) => replayQuest(play(3, party, free, 8).run).tier;
  assert.deepEqual([tier(1, 0), tier(2, 0), tier(3, 0), tier(1, 1), tier(3, 2)], [0, 1, 2, 4, 4]);
});

test('landings are credited to whoever made them, when two trade places on the way', () => {
  const { run } = play(3, 1, 0, 10);
  const two = play(4, 2, 0, 30).run;
  assert.deepEqual(Object.keys(replayQuest(run).xp), ['lance']);
  const { xp } = replayQuest({ ...two, crew: [[0, ['lance', 'uther']], [3, ['uther', 'lance']]] });
  assert.ok(xp.lance > 0 && xp.uther > 0);
});

test('nobody rides for longer than there has been time', async () => {
  const ask = server();
  // Each stands about for an hour before the first hop.
  const slow = (seed) => {
    const { run } = play(seed, 1, 0, 3);
    return ride(KEYS[0], { run: { ...run, waits: run.waits.map((w, i) => (i ? w : 60 * 3600)) } });
  };
  for (let seed = 1; seed <= 7; seed++) assert.equal((await ask('/ride', slow(seed))).status, 200);
  assert.equal((await ask('/ride', slow(8))).status, 400);
  assert.equal((await ask('/ride', slow(8), NOW + 24 * 3600 * 1000)).status, 200);
});

const TURN = turnOf(NOW + 24 * 3600 * 1000);
const DAY1 = NOW + 24 * 3600 * 1000;
const daily = (run, more) => ({ turn: TURN, hero: 'uther', hops: run.hops, ticks: run.ticks, ...more });

test('the Daily has a board of its own, with the best try of each', async () => {
  const ask = server();
  const { id } = courseOf(TURN);
  const [poor, good] = [rideCourse(id, seedOf(TURN), { until: 9, rest: 0.2 }), rideCourse(id, seedOf(TURN))];
  const send = (key, run, now = DAY1, more = {}) => ask('/ride', { key, name: [0, 1, 2], rules: RULES, kind: 'daily', ride: daily(run, more) }, now);
  assert.equal((await send(KEYS[0], good)).score, good.gold);
  assert.equal((await send(KEYS[0], poor)).beats.daily, false);
  assert.deepEqual((await send(KEYS[1], poor)).place, { rank: 2, score: poor.gold, hops: poor.reached });
  const { top } = await ask('/board', { span: 'daily', key: KEYS[1] }, DAY1);
  assert.deepEqual(top.map((t) => [t.score, t.me, t.party]), [[good.gold, false, ['uther']], [poor.gold, true, ['uther']]]);
  assert.equal(top[0].record.courses, 1);
  assert.equal((await ask('/board', { span: 'all' }, DAY1)).top.length, 0, 'it is no quest');
  const next = DAY1 + (DAILY.days * 24 + 2) * 3600 * 1000;
  assert.equal((await ask('/board', { span: 'daily' }, next)).top.length, 0);
  assert.equal((await send(KEYS[2], good, next)).status, 400, 'its time is over');
  for (const more of [{ turn: TURN + 1 }, { hero: 'nobody' }, { ticks: 1e9 }, { hops: [], ticks: 0 }, { hops: good.hops.map(([t]) => [t - 20, 0.8]) }, { hops: [[5, 3]] }]) {
    assert.equal((await send(KEYS[2], good, DAY1, more)).status, 400, JSON.stringify(more).slice(0, 60));
  }
});

test('a side quest is told again too', async () => {
  const ask = server();
  const run = createJoust(7, false);
  const touches = [];
  let ticks = 0;
  for (; ticks < 60 * 120 && run.mode === 'playing'; ticks++) {
    const name = run.held === null ? 'press' : run.rival && run.rival.d !== undefined && ticks % 50 === 0 ? 'release' : null;
    if (name && (name !== 'press' || ticks % 50 === 10)) {
      touches.push([ticks, name]);
      run[name]();
    }
    run.step();
  }
  await ask('/ride', ride(KEYS[0], play(3, 1, 0, 8)));
  const side = (more) => ask('/ride', { key: KEYS[0], name: [0, 1, 2], rules: RULES, kind: 'side', ride: { id: 'joust', seed: 7, taught: false, touches, ticks, ...more } });
  assert.equal((await side()).kept, true);
  assert.equal((await recordAt(ask)).joust, run.gold);
  for (const bad of [{ id: 'constructor' }, { touches: [[0, 'finish']] }, { touches: [[9, 'press'], [3, 'press']] }, { ticks: 0 }]) assert.equal((await side(bad)).status, 400);
});

const asKnown = (i, more) => ({ key: KEYS[i], name: [i, 1, 2], hero: HEROES[i], ...more });

test('a code makes two riders friends, once', async () => {
  const ask = server();
  const { code } = await ask('/invite', asKnown(0));
  assert.match(code, /^[A-Z2-9]{6}$/);
  const seen = await ask('/invited', { code });
  assert.deepEqual([seen.name, seen.party, seen.mine, seen.already], [[0, 1, 2], ['lance'], false, false]);
  assert.equal((await ask('/invited', { code, key: KEYS[0] })).mine, true);
  assert.equal((await ask('/accept', asKnown(0, { code }))).status, 400, 'nobody is their own friend');
  assert.equal((await ask('/accept', asKnown(1, { code }))).friends, true);
  assert.equal((await ask('/accept', asKnown(2, { code }))).status, 400, 'used up');
  for (const [i, other] of [[0, 1], [1, 0]]) {
    const { friends } = await ask('/friends', { key: KEYS[i] });
    assert.deepEqual(friends.map((f) => f.name), [[other, 1, 2]]);
    assert.ok(!('id' in friends[0]), 'ids stay on the server');
  }
  const late = (await ask('/invite', asKnown(0))).code;
  assert.equal((await ask('/accept', asKnown(2, { code: late }), NOW + 8 * 24 * 3600 * 1000)).status, 400, 'too old');
  for (const bad of [undefined, 'abc', 'OOOOOO', 'ABCDEFG', { a: 1 }]) assert.equal((await ask('/accept', asKnown(2, { code: bad }))).status, 400);
  assert.equal((await ask('/invite', { key: KEYS[0], name: [0, 1, 2], hero: 'nobody' })).status, 400);
});

test('only the two themselves can end it, and leaving ends it too', async () => {
  const ask = server();
  const befriend = async (a, b) => ask('/accept', asKnown(b, { code: (await ask('/invite', asKnown(a))).code }));
  const count = async (i) => (await ask('/friends', { key: KEYS[i] })).friends.length;
  await befriend(0, 1);
  const [{ pair }] = (await ask('/friends', { key: KEYS[0] })).friends;
  await ask('/unfriend', { key: KEYS[2], pair });
  assert.equal(await count(0), 1, 'not for a stranger to say');
  await ask('/unfriend', { key: KEYS[1], pair });
  assert.deepEqual([await count(0), await count(1)], [0, 0]);
  await befriend(0, 1);
  await befriend(0, 2);
  await ask('/leave', { key: KEYS[1] });
  assert.equal(await count(0), 1);
});

test('the board marks friends, and alone they keep the rank they have among all', async () => {
  const ask = server();
  const runs = [3, 4, 5].map((seed) => play(seed, 3, 2, 60));
  for (const [i, r] of runs.entries()) await ask('/ride', ride(KEYS[i], r));
  await ask('/accept', asKnown(1, { code: (await ask('/invite', asKnown(0))).code }));
  for (const span of ['all', 'week']) {
    const { top } = await ask('/board', { span, key: KEYS[0] });
    const few = (await ask('/board', { span, key: KEYS[0], friends: true })).top;
    assert.deepEqual(top.map((r) => r.friend), top.map((r) => r.score === runs[1].score));
    assert.deepEqual(few.map((r) => [r.score, r.rank]), top.flatMap((r, i) => (r.me || r.friend ? [[r.score, i + 1]] : [])));
  }
  assert.equal((await ask('/board', { span: 'daily', key: KEYS[0], friends: true })).top.length, 0);
  assert.equal((await ask('/board', { span: 'all', friends: true })).status, 400);
});
