import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUMP, TICK } from '../src/data/config.js';
import { COURSE } from '../src/data/dailies.js';
import { RACE, RACE_ON, raceKind } from '../src/data/race.js';
import { createCourse } from '../src/sim/course.js';
import { createCountdown } from '../src/sim/countdown.js';
import { createRival, createRun } from '../src/sim/rival.js';
import { mulberry32 } from '../src/sim/rng.js';
import { handle } from '../server/board.js';
import { localDatabase } from '../server/local.js';
import { Race } from '../server/race.js';
import { lets, ready } from './rider.js';

const NOW = Date.UTC(2026, 11, 28, 12);
const KEYS = ['a', 'b', 'c', 'd', 'e', 'f'].map((c) => c.repeat(32));
const HERO = ['lance', 'uther', 'merlin', 'arthur', 'galahop', 'lance'];

// As much of a Durable Object as a race uses, with a clock that only moves when it is told to.
async function room(friends = 3) {
  const db = localDatabase();
  const ask = async (path, body) => (await handle(new Request(`http://x${path}`, { method: 'POST', body: JSON.stringify(body) }), db, NOW)).json();
  const who = (i) => ({ key: KEYS[i], name: [i, 1, 2], hero: HERO[i] });
  for (let i = 1; i <= friends; i++) await ask('/accept', { ...who(i), code: (await ask('/invite', who(0))).code });
  const { code } = await ask('/race', who(0));
  const kept = new Map();
  let sockets = [];
  const ctx = {
    alarm: null,
    acceptWebSocket: (ws) => sockets.push(ws),
    getWebSockets: () => sockets.filter((ws) => !ws.closed),
    storage: {
      get: async (k) => structuredClone(kept.get(k)),
      put: async (k, v) => void kept.set(k, structuredClone(v)),
      deleteAll: async () => kept.clear(),
      setAlarm: async (at) => void (ctx.alarm = at),
      deleteAlarm: async () => void (ctx.alarm = null),
    },
  };
  const it = { ask, code, ctx, kept, now: NOW, race: new Race(ctx, { DB: db }) };
  // Forgets all that is not stored, as Cloudflare does.
  it.sleep = () => void (it.race = new Race(ctx, { DB: db }));
  it.ring = async () => {
    it.now = ctx.alarm;
    await it.race.look(it.now);
  };
  it.join = async (i, more) => {
    const heard = [];
    let kept2 = null;
    const ws = {
      closed: false, heard,
      send: (words) => heard.push(JSON.parse(words)),
      close() { this.closed = true; },
      serializeAttachment: (a) => void (kept2 = structuredClone(a)),
      deserializeAttachment: () => kept2,
      last: (t) => heard.findLast((m) => m.t === t),
      say: (m) => it.race.webSocketMessage(ws, JSON.stringify(m), it.now),
      async drop() {
        ws.closed = true;
        await it.race.webSocketClose(ws, 1006, '', false, it.now);
      },
    };
    it.race.enter(ws, code);
    await ws.say({ t: 'join', rules: RACE.rules, ...who(i), ...more });
    return ws;
  };
  return it;
}

test('friends find the race, and strangers cannot come in', async () => {
  const r = await room(1);
  assert.equal((await r.ask('/friends', { key: KEYS[1] })).friends[0].race, r.code);
  const a = await r.join(0);
  const b = await r.join(1);
  assert.deepEqual(a.last('room').players.map((p) => [p.n, p.hero, p.here]), [[0, 'lance', true], [1, 'uther', true]]);
  assert.ok(!JSON.stringify(b.heard).includes('"id"'), 'ids stay on the server');
  assert.equal((await r.join(2)).last('sorry').why, 'friend');
  assert.equal((await r.join(1, { rules: 0 })).last('sorry').why, 'old');
  assert.equal((await r.join(1, { key: 'x' })).last('sorry').why, 'rider');
});

test('no more than four, and only the one who leads begins', async () => {
  const r = await room(4);
  const all = [];
  for (let i = 0; i < 4; i++) all.push(await r.join(i));
  assert.equal((await r.join(4)).last('sorry').why, 'full');
  await all[1].say({ t: 'go' });
  assert.equal(all[0].last('go'), undefined);
  await all[0].say({ t: 'go' });
  const seeds = all.map((ws) => ws.last('go').seed);
  assert.equal(new Set(seeds).size, 1, 'the same course for all');
  assert.equal((await r.join(4)).last('sorry').why, 'begun');
});

test('hops are passed on, the first in wins, and the rest have a while', async () => {
  const r = await room(2);
  const [a, b, c] = [await r.join(0), await r.join(1), await r.join(2)];
  await a.say({ t: 'go' });
  r.now += RACE.count * 1000 + 30_000;
  await b.say({ t: 'hop', i: 0, hop: [0.4, 3, 90, 66] });
  assert.deepEqual(a.last('hop'), { t: 'hop', n: 1, i: 0, hop: [0.4, 3, 90, 66] });
  assert.equal(b.last('hop'), undefined, 'not back to the one who hopped');
  for (const bad of [[1], [0.4, 3], ['x', 1, 9, 9], [0.4, 999, 9, 9], [0.4, -1, 9, 9], [0.4, 3, 9, 1.5], [0.4, 3, 9, 1e9], [-5, 3, 9, 9], null]) await b.say({ t: 'hop', i: 1, hop: bad });
  assert.equal(a.heard.filter((m) => m.t === 'hop').length, 1);
  await b.say({ t: 'in', ticks: 30 / TICK });
  assert.equal(a.last('in').left, RACE.after * 1000);
  // The clock of a player counts, so long as it can be right.
  r.now += 2000;
  await a.say({ t: 'in', ticks: 1 });
  await c.say({ t: 'at', at: 21 });
  assert.equal(a.last('over'), undefined);
  await r.ring();
  assert.deepEqual(c.last('over').order, [{ n: 1, ticks: 1800, at: 40 }, { n: 0, ticks: 1920, at: 40 }, { n: 2, ticks: null, at: 21 }]);
  await a.say({ t: 'go' });
  assert.equal(c.heard.filter((m) => m.t === 'go').length, 2, 'and again');
});

test('a phone that loses the way comes back into the same race, also after the server slept', async () => {
  const r = await room(1);
  const [a, b] = [await r.join(0), await r.join(1)];
  await a.say({ t: 'go' });
  r.now += 14_000;
  await b.drop();
  assert.equal(a.last('room').players[1].here, false);
  r.sleep();
  r.now += 3000;
  const again = await r.join(1);
  assert.equal(again.last('you').n, 1);
  assert.equal(again.last('go').in, RACE.count * 1000 - 17_000);
  assert.ok(a.last('again'), 'everyone tells their hops again');
  await a.say({ t: 'all', hops: [[0.3, 0, 40, 22], [0.5, 1, 90, 60, 12]] });
  assert.equal(again.last('all').hops.length, 2);
});

test('whoever stays away is not waited for, and an empty race leaves nothing behind', async () => {
  const r = await room(1);
  const [a, b] = [await r.join(0), await r.join(1)];
  await a.say({ t: 'go' });
  r.now += 24_000;
  await b.say({ t: 'in', ticks: 20 / TICK });
  await a.drop();
  await r.ring();
  assert.ok(b.last('over'));
  await r.ring();
  assert.equal(b.last('room').host, 1, 'the other leads now');
  await b.say({ t: 'leave' });
  assert.equal(r.kept.size, 0);
  assert.equal(r.ctx.alarm, null);
  assert.equal((await r.ask('/friends', { key: KEYS[1] })).friends[0].race, null);
});

// A ride on anything that can be raced on, by a hand that misses some and now and then waits too long, and beside it the same
// ride as a friend sees it, told `late` ticks after each hop.
function together(kind, seed, late) {
  const rnd = mulberry32(seed).next;
  const run = createRun(kind, seed);
  const rival = createRival(kind, seed);
  const seen = { fall: 0, trip: 0, gaveWay: 0 };
  let [off, rest, sent, t] = [0, 0.1, 0, 0];
  const onWay = [];
  for (; t < 60 * 300 && !rival.run.over; t++) {
    if (run.mode === 'idle' && run.modeTime > rest && ready(run)) {
      run.press(TICK * 0.3);
      off = rnd() < 0.12 ? 1.6 : 0;
      rest = 0.1 + rnd() * 0.5;
      if (rnd() < 0.05) rest = 1.9;
    } else if (run.mode === 'charging' && lets(run, off)) run.release(TICK * 0.2);
    run.step();
    run.drain((e) => {
      if (e.type in seen) seen[e.type] += 1;
    });
    for (; sent < run.told.length; sent++) onWay.push([t + late, sent, JSON.parse(JSON.stringify(run.told[sent]))]);
    while (onWay.length && onWay[0][0] <= t) rival.hear(...onWay.shift().slice(1));
    rival.step(t + 1);
    rival.run.drain(() => {});
  }
  return { run, rival, seen };
}

test("on every course and stage a friend's hero does what they did on their own phone, falls and all", () => {
  let gave = 0;
  let fell = 0;
  for (const { id, last } of [...RACE_ON.dailies, ...RACE_ON.stages]) {
    for (const [seed, late] of [[1, 5], [2, 30]]) {
      const { run, rival, seen } = together(id, seed, late);
      assert.ok(run.finished && rival.run.finished, `${id}: a fall does not end it`);
      fell += seen.fall + seen.trip;
      gave += seen.gaveWay;
      assert.equal(run.reached, last, id);
      assert.equal(rival.run.reached, last, id);
      assert.equal(rival.moved, 0, `${id}: and never had to be put right`);
    }
  }
  assert.ok(fell > 50);
  assert.ok(gave > 0, 'platforms that give way are among it');
});

test('a friend whose hops were lost is put where they are', () => {
  for (const { id } of [RACE_ON.dailies[0], RACE_ON.dailies[2], RACE_ON.stages[5]]) {
    const rival = createRival(id, 7);
    rival.hear(0, [0.4, 0, 30, 6, 0]);
    rival.hear(5, [0.4, 12, 500, 476, 0]);
    assert.equal(rival.gap, true);
    rival.hearAll([[0.4, 0, 30, 6, 0], [0.4, 12, 500, 476, 0]]);
    for (let t = 0; t < 600; t++) rival.step(t);
    assert.ok(rival.run.reached >= 12, id);
  }
});

test('a friend who closed the game and came back starts over', async () => {
  for (const id of ['race', 'stage3']) {
    const rival = createRival(id, 7);
    rival.hearAll([[0.4, 0, 30, 6, 0], [0.4, 12, 200, 176, 0]]);
    for (let t = 0; t < 600; t++) rival.step(t);
    rival.hearAll([]);
    rival.hear(0, [0.01, 0, 601, 600, 0]);
    for (let t = 600; t < 700; t++) rival.step(t);
    assert.equal(rival.run.cur, 0, id);
  }
  const r = await room(1);
  assert.equal((await r.ask('/race', { key: KEYS[0], name: [0, 1, 2], hero: 'lance' })).code, r.code, 'into the same race');
});

test('the count says each word once, and nothing more for the whole race', () => {
  const said = (from, to) => {
    const count = createCountdown(RACE.count);
    const words = [];
    for (let t = from; t < to; t += 1 / 60) {
      const left = count(t);
      if (left !== null) words.push(left);
    }
    return words;
  };
  assert.deepEqual(said(-4, 60), [3, 2, 1, 0]);
  assert.deepEqual(said(-1.5, 60), [2, 1, 0]);
  assert.deepEqual(said(20, 60), [], 'nor for one who comes back in the middle');
});

test('the one who opens a race chooses what it is on, and anyone can choose what comes next', async () => {
  const r = await room(1);
  const a = await r.join(0, { kind: 'stage3' });
  const b = await r.join(1, { kind: 'tower' });
  assert.equal(b.last('room').kind, 'stage3', 'not the one who joins');
  await b.say({ t: 'kind', kind: 'tower' });
  assert.equal(a.last('room').kind, 'tower');
  await a.say({ t: 'kind', kind: 'stage3' });
  for (const kind of ['stage11', '', null, {}]) await a.say({ t: 'kind', kind });
  assert.equal(a.last('room').kind, 'stage3');
  await a.say({ t: 'kind', kind: 'stage10' });
  await a.say({ t: 'go' });
  assert.equal(b.last('go').kind, 'stage10');
  await a.say({ t: 'kind', kind: 'logs' });
  assert.equal(a.last('room').kind, 'stage10', 'not during a race');
  r.now += 60_000;
  await a.say({ t: 'in', ticks: 56 / TICK });
  await b.say({ t: 'in', ticks: 56 / TICK });
  assert.equal(a.last('over').order[0].at, raceKind('stage10').last);
  await a.say({ t: 'kind', kind: 'logs' });
  assert.deepEqual([b.last('room').kind, b.last('room').phase], ['logs', 'waiting']);
  // A quest goes on for longer than any race, and all are told who rides in which order.
  await a.say({ t: 'kind', kind: 'quest' });
  await a.say({ t: 'go', free: 99 });
  assert.deepEqual([b.last('go').free, b.last('go').party.length], [2, 2]);
  await a.say({ t: 'hop', i: 0, hop: [-2, 399, 200000, 200000, 0] });
  assert.equal(b.last('hop').hop[1], 399);
  await a.say({ t: 'hop', i: 1, hop: [-5, 1, 1, 1, 0] });
  assert.equal(b.last('hop').i, 0);
});

test('nobody can have the server write for ever by choosing again and again', async () => {
  const it = await room(1);
  const host = await it.join(0);
  let writes = 0;
  const { put } = it.ctx.storage;
  it.ctx.storage.put = async (...args) => {
    writes += 1;
    return put(...args);
  };
  for (let i = 0; i < 1000 && !host.closed; i++) await host.say({ t: 'kind', kind: i % 2 ? 'race' : 'quest' });
  assert.ok(host.closed);
  assert.ok(writes > 100 && writes < 130, `${writes} writes`);
});

test('the carrots stay on the track, and lie near and far and every way but back', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const { list } = createCourse('race', seed * 7919);
    const hops = list.slice(1).map((p, i) => ({ a: (p.x - list[i].x + p.z - list[i].z) * Math.SQRT1_2, d: (p.x - list[i].x - p.z + list[i].z) * Math.SQRT1_2 }));
    const far = hops.map((h) => Math.hypot(h.a, h.d));
    for (const p of list) assert.ok(Math.abs(p.x + p.z) * Math.SQRT1_2 <= COURSE.race.lane + 1e-9);
    assert.ok(hops.every((h) => h.d > 0) && Math.max(...far) < JUMP.Dmax);
    assert.ok(Math.max(...far) > 1.8 * Math.min(...far));
    assert.ok(new Set(hops.map((h) => Math.round((h.a / Math.hypot(h.a, h.d)) * 8))).size >= 6);
  }
});
