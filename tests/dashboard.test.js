// The owner's dashboard: who gets in, what it shows, the odd rides, and the alarm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseOf, seedOf, turnOf } from '../src/sim/course.js';
import { createSimulation } from '../src/sim/simulation.js';
import { QUEST } from '../src/data/config.js';
import { LIMITS, errorsNow, limitsNow, watch } from '../server/dashboard/alarm.js';
import { health } from '../server/dashboard/health.js';
import { serve } from '../server/dashboard/index.js';
import { asker, comeBack, gather, paceOf } from '../server/dashboard/numbers.js';
import { ENV, addDaily, addRider, emptyDatabase, fill, pretendAccess, rideQuest } from '../server/dashboard/pretend.js';
import { lookOn, oddOf, stepsOf, sumUp, topRides, usualOf } from '../server/dashboard/rides.js';
import server from '../server/board.js';
import { dayOf, weekOfDay } from '../server/history.js';

const NOW = Date.UTC(2027, 1, 10, 15);
const HOUR = 3600 * 1000;
const access = await pretendAccess();
const AT = 'https://watch.example';

async function visit(db, path, { now = NOW, env = ENV, word, get = access.get, ...more } = {}) {
  const signed = word === undefined ? await access.sign(now) : word;
  const res = await serve(new Request(AT + path, { ...more, headers: { ...more.headers, ...(signed && { 'cf-access-jwt-assertion': signed }) } }), { ...env, DB: db }, now, get);
  return { status: res.status, text: await res.text(), headers: res.headers };
}

test('without a right sign-in there is only a 404, whatever is asked for', async () => {
  const db = await emptyDatabase();
  const other = await pretendAccess();
  const right = await access.sign(NOW);
  const [head, , sign] = right.split('.');
  const forged = Buffer.from(JSON.stringify({ aud: [ENV.AUDIENCE], iss: `https://${ENV.TEAM}`, email: ENV.OWNER, exp: NOW })).toString('base64url');
  const words = [
    '', 'nonsense', `${head}.${forged}.${sign}`, `${right}.x`, await other.sign(NOW), await access.sign(NOW, { email: 'else@example.com' }), await access.sign(NOW, { email: undefined }),
    await access.sign(NOW, { aud: ['another'] }), await access.sign(NOW, { iss: 'https://another.cloudflareaccess.com' }), await access.sign(NOW - 2 * HOUR), await access.sign(NOW + 2 * HOUR),
    await access.sign(NOW, { exp: undefined }), await access.sign(NOW, {}, { alg: 'none' }), await access.sign(NOW, {}, { kid: 'two' }),
  ];
  for (const word of words) for (const path of ['/', '/style.css', '/rides', '/off']) {
    const { status, text } = await visit(db, path, { word });
    assert.deepEqual([status, text], [404, 'Not found'], `${word} ${path}`);
  }
  for (const left of Object.keys(ENV)) assert.equal((await visit(db, '/', { env: { ...ENV, [left]: undefined } })).status, 404, left);
  assert.equal((await visit(db, '/')).status, 200);
  assert.equal((await visit(db, '/nothing')).status, 404);
});

test('what players wrote is shown as text, and no script can run', async () => {
  const db = await emptyDatabase();
  await fill(db, NOW);
  const { text, headers } = await visit(db, '/');
  assert.ok(text.includes('&lt;script&gt;alert(&quot;hello&quot;)') && text.includes('&lt;img src=x'));
  assert.ok(!/<script|<img|undefined|NaN|\[object/.test(text));
  assert.match(headers.get('content-security-policy'), /default-src 'none'/);
});

test('an empty database shows a page too', async () => {
  const { status, text } = await visit(await emptyDatabase(), '/');
  assert.equal(status, 200);
  assert.ok(!/undefined|NaN/.test(text));
});

test('a week is only told once all of its players have had the time to come back', () => {
  const today = dayOf(NOW);
  const week = weekOfDay(today) - 2;
  const first = week * 7 - 3;
  const days = [{ day: first, counts: { new: 6 } }, { day: first + 6, counts: { new: 4 } }, { day: first + 8, counts: { [`back.1.${week}`]: 5, [`back.7.${week}`]: 1 } }];
  const of = (at) => comeBack(days, at).find((w) => w.week === week);
  assert.equal(weekOfDay(first - 1), week - 1);
  assert.deepEqual(of(first + 7).back, [null, null, null]);
  assert.deepEqual(of(first + 8).back, [0.5, null, null]);
  assert.deepEqual([of(first + 14).back, of(first + 14).fresh], [[0.5, 0.1, null], 10]);
});

test('the pace of the kingdom is that of the last seven whole days', () => {
  const today = dayOf(NOW);
  const days = [0, 1, 2, 7, 8].map((ago) => ({ day: today - ago, counts: { 'gift.gold': 70_000, 'gift.wood': 7_000, 'gift.stone': 7_000, 'gift.prestige': 1_400 } }));
  const row = { step: 0, gold: 500_000, wood: 50_000, stone: 44_000, prestige: 10_000 };
  const pace = paceOf(row, days, NOW);
  assert.deepEqual([pace.parts[2].each, pace.parts[2].full, pace.full], [3000, 2, NOW + 48 * HOUR]);
  assert.equal(paceOf(row, [], NOW).full, null);
  assert.equal(paceOf(undefined, days, NOW), null);
});

test('a ride told hop by hop agrees with the server', async () => {
  const { ride, score } = rideQuest(20, 90, 0.9);
  const steps = stepsOf('all', ride);
  const landed = steps.filter((s) => ['perfect', 'landed'].includes(s.what));
  const sum = sumUp('all', ride);
  assert.equal(steps.length, ride.holds.length);
  assert.deepEqual([landed.length, landed.filter((s) => s.what === 'perfect').length], [sum.landings, sum.perfects]);
  assert.ok(score > 0);

  const far = { ...ride, holds: ride.holds.slice(0, 1), waits: ride.waits.slice(0, 1) };
  const sim = createSimulation(ride.seed);
  sim.reset(ride.seed, QUEST.last, true);
  assert.equal(stepsOf('endless', far)[0].from, sim.cur);

  const db = await emptyDatabase();
  for (let day = 0; day < 15; day += 3) {
    const now = NOW + day * 24 * HOUR;
    await addDaily(db, now, `p${day}`);
    const row = JSON.parse((await db.prepare('SELECT ride FROM jumps WHERE id = ?').bind(`p${day}`).first()).ride);
    const course = stepsOf('daily', row);
    const told = sumUp('daily', row);
    assert.equal(row.turn, turnOf(now));
    assert.deepEqual([course.length, course.filter((s) => s.what === 'perfect').length], [row.hops.length, told.perfects], `${courseOf(row.turn).id} ${seedOf(row.turn)}`);
  }
});

test('a ride is odd when far above the usual of its player, above anyone, or too steady', () => {
  const look = (share, landings = 100, steady = 20) => ({ landings, perfects: Math.round(share * landings), steady });
  assert.equal(oddOf(look(0.72), 0.37).length, 1);
  assert.equal(oddOf(look(0.5), 0.37).length, 0);
  assert.equal(oddOf(look(0.6, 41), 0.37).length, 0, 'luck');
  assert.equal(oddOf(look(0.72), null).length, 1);
  assert.equal(oddOf(look(0.72), 0.7).length, 1);
  assert.equal(oddOf(look(1, 12), 0.37).length, 0);
  assert.equal(oddOf(look(0.4, 100, 7), 0.37).length, 1);
  assert.equal(oddOf({ landings: null, perfects: null, steady: null }, null).length, 0);
  // 400 landings in all, 150 of them perfect, less this ride.
  assert.equal(usualOf({ perfects: 150, xp: { lance: 300, uther: 250 } }, { landings: 100, perfects: 60 }), 0.3);
  assert.equal(usualOf({ perfects: 50, xp: { lance: 200 } }, { landings: 100, perfects: 40 }), null);
});

test('the timer looks at one top ride after another, and forgets those that are gone', async () => {
  const db = await emptyDatabase();
  const ask = asker(db);
  await addRider(db, NOW, 1, rideQuest(20, 90, 0.9));
  await addRider(db, NOW, 2, rideQuest(50, 120, 0.3));
  for (let i = 0; i < 6; i++) await lookOn(ask);
  const rides = await topRides(ask);
  assert.ok(rides.length === 4 && rides.every((r) => r.seen && r.landings > 40));
  assert.deepEqual([...new Set(rides.filter((r) => r.odd.length).map((r) => r.name[0]))], [2]);
  await ask('DELETE FROM jumps WHERE id LIKE ?', '%2');
  await addRider(db, NOW, 3, rideQuest(21, 50, 0.9));
  await lookOn(ask);
  assert.equal((await ask('SELECT COUNT(*) AS n FROM looks'))[0].n, 3);
});

test('a score goes from all the boards its ride is on, only after the second question, and only from our own page', async () => {
  const db = await emptyDatabase();
  const ask = asker(db);
  const id = await addRider(db, NOW, 1, rideQuest(20, 60, 0.9));
  await addDaily(db, NOW, id);
  const [{ n, at }] = await ask("SELECT rowid AS n, at FROM jumps WHERE span = 'all'");
  const q = `n=${n}&at=${at}`;
  assert.match((await visit(db, `/ride?${q}`)).text, /Hop by hop/);
  assert.match((await visit(db, `/off?${q}`)).text, /method="post"/);
  const best = async () => Object.values((await ask('SELECT best, week_best FROM riders'))[0]);
  const press = (headers, body = q) => visit(db, '/off', { method: 'POST', headers, body });
  assert.equal((await press({})).status, 404);
  assert.equal((await press({ origin: 'https://evil.example' })).status, 404);
  assert.ok((await best()).every((score) => score > 0));
  assert.equal((await press({ origin: AT })).status, 200);
  assert.deepEqual(await best(), [0, 0]);
  assert.deepEqual((await ask('SELECT span FROM jumps')).map((j) => j.span), ['daily']);
  assert.equal((await press({ origin: AT })).status, 404);
  const [daily] = await ask('SELECT rowid AS n, at FROM jumps');
  await press({ origin: AT }, `n=${daily.n}&at=${daily.at}`);
  assert.equal((await ask('SELECT COUNT(*) AS n FROM dailies'))[0].n, 0);
  assert.equal((await gather(db, NOW)).off[0][1], 2);
});

test('the alarm hears of errors that jump, of a limit that is near, and of a watch that stopped', async () => {
  const db = await emptyDatabase();
  const ask = asker(db);
  const fail = (day, n) => ask("INSERT INTO errors (day, version, platform, device, what, place, n) VALUES (?, '1', 'ios', '', 'x', '', ?)", day, n);
  const today = dayOf(NOW);
  await fail(today - 1, 70);
  await fail(today, 29);
  assert.deepEqual(await errorsNow(ask, NOW), { n: 29, usual: 10, bad: false });
  const used = (requests) => async () => Response.json({ data: { viewer: { accounts: [{ workersInvocationsAdaptive: [{ sum: { requests } }, { sum: { requests: 1 } }], d1AnalyticsAdaptiveGroups: [{ sum: { rowsRead: 5, rowsWritten: 6 } }] }] } } });
  const keys = { ACCOUNT: 'a', USAGE_TOKEN: 'b' };
  assert.deepEqual(await limitsNow(keys, NOW, used(9)), { used: { requests: 10, 'rows read': 5, 'rows written': 6 }, bad: false });
  assert.equal(await limitsNow({}, NOW, used(9)), null);

  const well = async (what, now = NOW) => (await health(db, what, now)).status === 200;
  const all = async (now) => [await well(undefined, now), await well('errors', now), await well('limit', now), await well('constructor', now)];
  assert.deepEqual(await all(), [true, false, false, false], 'before the first look');
  await watch(ask, keys, NOW, used(9));
  assert.deepEqual(await all(), [true, true, true, false]);
  assert.deepEqual(await all(NOW + 2 * HOUR), [true, false, false, false], 'the watch has stopped');
  await watch(ask, {}, NOW);
  assert.deepEqual(await all(), [true, true, false, false], 'not measured');
  await ask('UPDATE errors SET n = 30 WHERE day = ?', today);
  await watch(ask, keys, NOW, used(LIMITS.requests * 0.7));
  assert.deepEqual(await all(), [true, false, false, false]);
  const broken = { prepare() { throw new Error('over the limit'); } };
  assert.equal((await server.fetch(new Request('https://board.example/health'), { DB: broken })).status, 503);
  assert.equal((await server.fetch(new Request('https://board.example/health'), { DB: db })).status, 200);
});
