import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSimulation } from '../src/sim/simulation.js';
import { RULES, replayQuest } from '../src/sim/replay.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { mulberry32 } from '../src/sim/rng.js';
import { JUMP, TICK } from '../src/data/config.js';
import { NOTE_MOST } from '../src/data/notices.js';
import { isName, nameOf, pickName, wordsFor } from '../src/data/names.js';
import { handle, tidy } from '../server/board.js';
import { RANKED, weekOf } from '../server/ranks.js';
import { roadOf } from '../server/roads.js';
import { ROADS } from '../src/data/config.js';
import { placed } from '../src/sim/news.js';
import { localDatabase } from '../server/local.js';
import { DAILY } from '../src/data/dailies.js';
import { emptyTally } from '../src/sim/record.js';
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
const DAY = 24 * 3600 * 1000;

function server() {
  const db = localDatabase();
  // Every quest is on a road the server handed out the day before, unless it says otherwise.
  const ask = async (path, body, now = NOW) => {
    if (path === '/ride' && body.kind === 'quest' && Number.isInteger(body.ride?.seed) && body.ride.ticket === undefined) {
      const { at, sign } = await roadOf(db, body.ride.seed, now - DAY);
      body = { ...body, ride: { ...body.ride, ticket: { at, sign } } };
    }
    const res = await handle(new Request(`http://x${path}`, { method: 'POST', body: JSON.stringify(body) }), db, now);
    return { status: res.status, ...(await res.json()) };
  };
  return Object.assign(ask, { db });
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
  assert.deepEqual((await send(KEYS[1], poor)).place, { rank: 2, top: null, score: poor.gold, hops: poor.reached });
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

const claim = (i, name) => ({ key: KEYS[i], name, hero: 'lance' });

test('no two players have the same name with a word before it', async () => {
  const ask = server();
  assert.equal((await ask('/name', claim(0, [0, 1, 2, 3]))).status, 200);
  assert.deepEqual(await ask('/name', claim(0, [0, 1, 2, 3])), { status: 200, name: [0, 1, 2, 3] }, 'asked twice, as the answer was lost');
  assert.equal((await ask('/name', claim(1, [0, 1, 2, 3]))).error, 'taken');
  assert.equal((await ask('/ride', ride(KEYS[1], play(3, 1, 0, 8), { name: [0, 1, 2, 3] }))).error, 'taken', 'nor by riding under it');
  assert.equal((await ask('/name', claim(1, [0, 1, 2, 4]))).status, 200);
  assert.equal((await ask('/name', claim(1, [0, 1, 2, 3]))).error, 'taken');
  assert.equal((await ask('/name', claim(0, [0, 1, 2, 5]))).status, 200, 'another one, and the first is free again');
  assert.equal((await ask('/name', claim(2, [0, 1, 2, 3]))).status, 200);
  await ask('/leave', { key: KEYS[2] });
  assert.equal((await ask('/name', claim(1, [0, 1, 2, 3]))).status, 200);
  for (const bad of [[0, 1, 2], [0, 1, 2, 999], [0, 1, 2, 3, 4], 'Rude', null]) assert.equal((await ask('/name', claim(2, bad))).status, 400);
});

test('a name can be changed once a day, and all else stays', async () => {
  const ask = server();
  const run = play(3, 1, 0, 8);
  // One from before names had a word in front.
  await ask('/ride', ride(KEYS[0], run));
  assert.equal((await ask('/names', { key: KEYS[0] })).names.length, 12);
  assert.equal((await ask('/name', claim(0, [0, 1, 2, 3]))).status, 200, 'the first name does not count as a change');
  const [row, ...others] = (await ask('/board', { span: 'all', key: KEYS[0] })).top;
  assert.deepEqual([row.name, row.score, row.me, others.length], [[0, 1, 2, 3], run.score, true, 0]);
  assert.deepEqual(await ask('/name', claim(0, [0, 1, 2, 3]), NOW + 5), { status: 200, name: [0, 1, 2, 3] }, 'asked again, as the answer was lost');
  const hour = DAY / 24;
  assert.deepEqual(await ask('/name', claim(0, [0, 1, 2, 4]), NOW + hour), { status: 400, error: 'wait', wait: 23 * hour, name: [0, 1, 2, 3] });
  assert.deepEqual(await ask('/names', { key: KEYS[0] }, NOW + hour), { status: 200, names: [], wait: 23 * hour });
  assert.equal((await ask('/name', claim(1, [0, 1, 2, 5]))).status, 200);
  assert.equal((await ask('/name', claim(0, [0, 1, 2, 5]), NOW + DAY)).error, 'taken', 'which does not use up the change');
  assert.equal((await ask('/name', claim(0, [0, 1, 2, 4]), NOW + DAY)).status, 200);
  assert.ok(!JSON.stringify((await ask('/board', { span: 'all' }, NOW + DAY)).top).includes('named'));
});

test('only names that nobody has are offered', async (t) => {
  const ask = server();
  let n = 0;
  // The same dozen comes up each time.
  t.mock.method(Math, 'random', () => (n++ % 48) / 48);
  const { names } = await ask('/names', {});
  assert.equal(names.length, 12);
  assert.ok(names.every(isName));
  await ask('/name', claim(0, names[3]));
  n = 0;
  assert.deepEqual((await ask('/names', {})).names, names.filter((_, i) => i !== 3));
});

test('there are names enough for a few million players, and none is said twice', () => {
  const last = pickName(() => 0.9999999);
  const [titles, names, places] = last.map((n) => n + 1);
  const count = Array.from({ length: titles }, (_, title) => wordsFor(title).length).reduce((a, b) => a + b) * names * places;
  assert.ok(count > 4e6, `only ${count}`);
  last.forEach((most, i) => {
    const seen = new Set();
    for (let n = 0; n <= most; n++) seen.add(JSON.stringify(nameOf([0, 0, 0, 0].map((z, k) => (k === i ? n : z)))));
    assert.equal(seen.size, most + 1);
  });
  assert.equal(nameOf([0, 1, 2]).name, nameOf([0, 1, 2, 3]).short);
});

test('only quests on roads of the server go on the board, and the others still count for levels', async () => {
  const ask = server();
  const good = play(3, 1, 0, 20);
  const signed = await roadOf(ask.db, 3, NOW - DAY);
  const send = async (ticket, now = NOW) => {
    await ask('/leave', { key: KEYS[0] });
    return ask('/ride', ride(KEYS[0], { run: { ...good.run, ticket } }), now);
  };
  assert.equal((await send(signed)).score, good.score);
  const other = await roadOf(ask.db, 4, NOW - DAY);
  for (const [why, ticket, now] of [
    ['none', null], ['another road', other], ['made up', { at: NOW - DAY, sign: 'a'.repeat(32) }], ['another day', { ...signed, at: NOW - 2 * DAY }], ['nonsense', { at: 'x', sign: {} }],
    ['too old', signed, NOW + ROADS.good], ['faster than anyone can ride', await roadOf(ask.db, 3, NOW - 1000)], ['from tomorrow', await roadOf(ask.db, 3, NOW + DAY)],
  ]) {
    assert.equal((await send(ticket, now)).kept, true, why);
    assert.equal((await ask('/board', { span: 'all' }, now)).top.length, 0, why);
    assert.equal((await ask.db.prepare('SELECT tally FROM riders WHERE hero = ?').bind('lance').first()).tally.includes('"runs":1'), true, why);
  }
  const { roads } = await ask('/roads', { count: ROADS.most });
  assert.equal(new Set(roads.map((r) => r.seed)).size, ROADS.most);
  assert.equal((await ask('/roads', { count: ROADS.most + 1 })).status, 400);
  const run = play(roads[0].seed, 1, 0, 8);
  assert.equal((await ask('/ride', ride(KEYS[1], { run: { ...run.run, ticket: roads[0] } }), NOW + DAY)).score, run.score);
});

// A quest whose hops are off by what `off` gives, in seconds.
function rideWith(seed, off, hops = 60) {
  const sim = createSimulation(seed, 0);
  sim.setParty(1);
  sim.setFree(0);
  for (let i = 0; i < hops && !['results', 'grail'].includes(sim.mode); i++) {
    while (!['idle', 'results', 'grail'].includes(sim.mode)) {
      sim.step();
      sim.goOn();
    }
    if (sim.mode !== 'idle') break;
    const next = sim.gen.get(sim.cur + 1);
    sim.pressStart(-Math.max(0, chargeForDistance(Math.hypot(next.x - sim.pos.x, next.z - sim.pos.z)) * JUMP.chargeTime + off(i)));
    sim.pressEnd();
  }
  while (!['idle', 'results', 'grail'].includes(sim.mode)) sim.step();
  return { seed, start: 0, free: 0, holds: sim.holds, waits: sim.waits, crew: [[0, ['lance']]] };
}

test('play steadier than any hand stays off the board, and the steadiest hand does not', async () => {
  const ask = server();
  const sent = async (run) => {
    await ask('/leave', { key: KEYS[0] });
    return ask('/ride', ride(KEYS[0], { run }));
  };
  const { next } = mulberry32(5);
  // As a hand is off: mostly by little, and now and then by more.
  const hand = (spread) => () => spread * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  const programs = { exact: () => 0, 'always a little long': () => 0.02, 'nearly exact': () => (next() - 0.5) * 0.008, 'with a wild one now and then': (i) => (i % 5 ? 0 : 0.06) };
  for (const [what, off] of Object.entries(programs)) assert.equal((await sent(rideWith(3, off))).kept, true, what);
  assert.equal((await ask.db.prepare('SELECT best FROM riders WHERE hero = ?').bind('lance').first()).best, 0);
  let least = Infinity;
  for (let seed = 1; seed <= 300; seed++) {
    const { steady } = replayQuest(rideWith(seed, hand(0.02), 41));
    if (steady !== null) least = Math.min(least, steady);
  }
  assert.ok(least > 6 && least < 14, `a hand twice as steady as the best came down to ${least}`);
  assert.ok((await sent(rideWith(3, hand(0.02)))).score > 0);
  assert.ok((await ask.db.prepare('SELECT steady FROM riders WHERE hero = ?').bind('lance').first()).steady > 6);
  assert.ok((await sent(rideWith(3, () => 0, 30))).score > 0, 'too short to say');
});

test('a line forgets its oldest rides, and never grows', async () => {
  const ask = server();
  for (let seed = 1; seed <= 45; seed++) assert.equal((await ask('/ride', ride(KEYS[0], play(seed, 1, 0, 3)))).status, 200);
  const { recent } = await ask.db.prepare('SELECT recent FROM riders WHERE hero = ?').bind('lance').first();
  assert.equal(JSON.parse(recent).length, 40);
  assert.equal((await ask('/ride', ride(KEYS[0], play(45, 1, 0, 3)))).error, 'twice');
});

test('near the top a player has a number, and further down a share', async () => {
  const ask = server();
  const { db } = ask;
  const MANY = 5000;
  const tally = JSON.stringify(emptyTally());
  for (let i = 1; i <= MANY; i++) await db.prepare('INSERT INTO riders (id, name, hero, best, hops, week, week_best, week_hops, party, week_party, tally, since) VALUES (?, ?, ?, ?, 1, ?, ?, 1, ?, ?, ?, 0)').bind(`x${i}`, '[0,1,2]', 'lance', i * 10, weekOf(NOW), i * 10, '["lance"]', '["lance"]', tally).run();
  const mine = async (score, now = NOW) => {
    await ask('/leave', { key: KEYS[0] });
    await ask('/invite', { key: KEYS[0], name: [0, 1, 2], hero: 'lance' });
    await db.prepare('UPDATE riders SET best = ?, week = ?, week_best = ?, party = ?, week_party = ? WHERE since > ?').bind(score, weekOf(NOW), score, '["lance"]', '["lance"]', 1).run();
    const { rank, top } = (await ask('/board', { span: 'week', key: KEYS[0] }, now)).me ?? {};
    return [rank, top];
  };
  assert.deepEqual(await mine(MANY * 10 + 5), [1, null]);
  assert.deepEqual(await mine((MANY - RANKED + 1) * 10 + 5), [RANKED, null]);
  assert.deepEqual(await mine((MANY - RANKED) * 10 + 5), [null, null], 'no list has been made yet');
  await tidy(db, NOW);
  for (const share of [12, 50, 87, 99]) assert.deepEqual(await mine(MANY * 10 * (1 - (share - 0.5) / 100)), [null, share]);
  assert.deepEqual(await mine(1), [null, 100]);
  const { top } = await ask('/board', { span: 'week', key: KEYS[0], friends: true });
  assert.deepEqual(top.map((r) => [r.me, r.rank]), [[true, null]]);
  assert.deepEqual([placed({ rank: 7, top: null }), placed({ rank: null, top: 12 }), placed({ rank: null, top: null })], ['number 7', 'in the top 12%', 'on the board']);
});

test('no question reads through a whole board', async () => {
  const seen = [];
  const { db } = server();
  const plan = async (sql, values) => (await db.prepare(`EXPLAIN QUERY PLAN ${sql}`).bind(...values).all()).results.map((r) => r.detail);
  const watched = {
    prepare: (sql) => ({
      bind(...values) {
        const query = db.prepare(sql).bind(...values);
        const look = (how) => async () => {
          for (const step of await plan(sql, values)) if (/^SCAN (riders|r|dailies|d|friends|f|invites|i|gifts)\b/.test(step) && !/LIMIT/.test(sql)) seen.push(`${sql}: ${step}`);
          return query[how]();
        };
        return { first: look('first'), all: look('all'), run: look('run') };
      },
    }),
  };
  const ask = async (path, body) => (await handle(new Request(`http://x${path}`, { method: 'POST', body: JSON.stringify(body) }), watched, NOW)).json();
  for (const span of ['all', 'week', 'daily']) for (const friends of [false, true]) await ask('/board', { span, key: KEYS[0], friends });
  await ask('/names', { key: KEYS[0] });
  await ask('/name', claim(0, [0, 1, 2, 3]));
  await ask('/name', claim(0, [0, 1, 2, 4]));
  const ticket = await roadOf(watched, 3, NOW - DAY);
  await ask('/ride', { ...ride(KEYS[0], { run: { ...play(3, 1, 0, 8).run, ticket } }), name: [0, 1, 2, 4] });
  const { code } = await ask('/invite', asKnown(0));
  await ask('/invited', { code, key: KEYS[1] });
  await ask('/accept', asKnown(1, { code }));
  await ask('/friends', { key: KEYS[0] });
  await ask('/leave', { key: KEYS[0] });
  assert.deepEqual(seen, []);
});

test('a note to the maker is kept once, without who wrote it, and only so many a day', async () => {
  const ask = server();
  for (const words of [undefined, 5, '', '  ', 'x'.repeat(NOTE_MOST + 1)]) assert.equal((await ask('/note', { words })).status, 400);
  assert.equal((await ask('/note', { key: KEYS[0], words: ' More dragons, please ', home: 'ios' })).kept, true);
  await ask('/note', { words: 'More dragons, please', home: 'ios' });
  await ask('/note', { words: "'); DROP TABLE notes; --", home: 'elsewhere' });
  const { results } = await ask.db.prepare('SELECT * FROM notes ORDER BY one').bind().all();
  assert.deepEqual(results.map((r) => ({ ...r })), [{ one: 1, at: NOW, home: 'ios', words: 'More dragons, please' }, { one: 2, at: NOW, home: 'web', words: "'); DROP TABLE notes; --" }]);
  for (let i = 2; i < 200; i++) await ask('/note', { words: `${i}` });
  assert.equal((await ask('/note', { words: 'one more' })).status, 400);
  assert.equal((await ask('/note', { words: 'one more' }, NOW + DAY + 1)).kept, true);
});
