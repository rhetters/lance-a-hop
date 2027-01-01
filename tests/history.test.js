// What the leaderboard's server keeps of each day, of the top rides and of errors.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RULES, replayQuest } from '../src/sim/replay.js';
import { turnOf } from '../src/sim/course.js';
import { handle, tidy } from '../server/board.js';
import { dayOf, weekOfDay } from '../server/history.js';
import { TOP, weekOf } from '../server/ranks.js';
import { DAY, KEYS, NOW, play, ride, server } from './board-rides.js';

const all = async (db, sql, ...values) => (await db.prepare(sql).bind(...values).all()).results;
const counts = async (db, now = NOW) => JSON.parse((await db.prepare('SELECT counts FROM days WHERE day = ?').bind(dayOf(now)).first())?.counts ?? '{}');
const spans = async (db) => (await all(db, 'SELECT span FROM jumps ORDER BY span')).map((j) => j.span);

test('a day is told in totals, without anybody in them', async () => {
  const ask = server();
  const [one, two] = [play(3, 1, 0, 10), play(4, 1, 0, 12)];
  await ask('/name', { key: KEYS[0], name: [0, 1, 2, 3], hero: 'lance' });
  for (const r of [one, two]) await ask('/ride', { ...ride(KEYS[0], r), name: [0, 1, 2, 3] });
  const { code } = await ask('/invite', { key: KEYS[0], name: [0, 1, 2, 3], hero: 'lance' });
  await ask('/accept', { key: KEYS[1], name: [0, 1, 2, 4], hero: 'lance', code });
  await ask('/leave', { key: KEYS[1] });
  await ask('/leave', { key: KEYS[1] });
  const ends = {};
  for (const { hops } of [one, two]) ends[`end.quest.${hops}`] = (ends[`end.quest.${hops}`] || 0) + 1;
  assert.deepEqual(await counts(ask.db), { new: 2, 'ride.quest': 2, 'proof.none': 2, rode: 1, ...ends, invites: 1, friends: 1, left: 1 });
  assert.equal((await ask.db.prepare('SELECT last FROM riders').bind().first()).last, dayOf(NOW));
});

test('a gift sent twice is counted once, as much of it as was taken', async () => {
  const ask = server();
  await ask('/ride', ride(KEYS[0], play(4, 1, 0, 60)));
  const gift = { key: KEYS[0], name: [0, 1, 2], hero: 'lance', mark: 'd'.repeat(32), step: 0, gift: { gold: 5, wood: 0, stone: 0, prestige: 0 } };
  const { took } = await ask('/gift', gift);
  assert.equal(took.gold, 5);
  await ask('/gift', gift);
  const day = await counts(ask.db);
  assert.deepEqual([day.gifts, day['gift.gold'], day['gift.wood']], [1, 5, undefined]);
});

test('who comes back after 1, 7 and 30 days is noted once, under the week they were new in', async () => {
  const ask = server();
  const week = weekOf(NOW);
  const come = (seed, days) => ask('/ride', ride(KEYS[0], play(seed, 1, 0, 8)), NOW + days * DAY);
  const backs = async (days) => Object.keys(await counts(ask.db, NOW + days * DAY)).filter((k) => k.startsWith('back'));
  for (const [i, days] of [0, 2, 2, 3, 40].entries()) await come(i + 3, days);
  assert.equal(weekOfDay(dayOf(NOW)), week);
  assert.deepEqual(await backs(0), []);
  assert.deepEqual(await backs(2), [`back.1.${week}`]);
  assert.deepEqual(await counts(ask.db, NOW + 2 * DAY).then((c) => [c.rode, c['ride.quest'], c[`back.1.${week}`]]), [1, 2, 1]);
  assert.deepEqual(await backs(3), []);
  assert.deepEqual(await backs(40), [`back.7.${week}`, `back.30.${week}`]);
});

test('rides that are turned away are counted by why, and a game with other rules is told which of the two is behind', async () => {
  const ask = server();
  const good = play(3, 1, 0, 10);
  const send = (more) => ask('/ride', ride(KEYS[0], good, more));
  await send();
  assert.equal((await send()).error, 'twice');
  assert.equal((await send({ rules: RULES - 1 })).error, 'rules');
  assert.equal((await send({ rules: RULES + 1 })).error, 'newer');
  assert.equal((await send({ ride: null })).error, 'run');
  assert.equal((await send({ kind: 'daily', ride: { turn: turnOf(NOW) - 2 } })).error, 'run');
  assert.equal((await send({ key: 'x' })).error, 'rider');
  await ask.db.prepare('UPDATE riders SET ridden = ?').bind(1e9).run();
  assert.equal((await ask('/ride', ride(KEYS[0], play(5, 1, 0, 8)))).error, 'time');
  const day = await counts(ask.db);
  const refused = Object.fromEntries(Object.entries(day).filter(([k]) => k.startsWith('refused')));
  assert.deepEqual(refused, Object.fromEntries(['twice', 'rules', 'newer', 'impossible', 'closed', 'rider', 'time'].map((k) => [`refused.${k}`, 1])));
});

test('a ride is taken also when the history cannot be written', async (t) => {
  t.mock.method(console, 'error', () => {});
  const ask = server();
  for (const table of ['days', 'jumps']) await ask.db.prepare(`DROP TABLE ${table}`).bind().run();
  const r = play(3, 1, 0, 10);
  assert.equal((await ask('/ride', ride(KEYS[0], r))).score, r.score);
});

test('the jumps of a top ride are kept, tell the same ride again, and go with a better one, the week and the name', async () => {
  const ask = server();
  const [low, high] = [play(3, 1, 0, 8), play(4, 3, 2, 80)].sort((a, b) => a.score - b.score);
  await ask('/ride', ride(KEYS[0], low));
  await ask('/ride', ride(KEYS[0], { run: { ...high.run, junk: 'x' } }));
  const kept = await all(ask.db, 'SELECT * FROM jumps ORDER BY span');
  assert.deepEqual(kept.map((j) => [j.span, j.score, j.rules]), [['all', high.score, RULES], ['week', high.score, RULES]]);
  assert.equal(replayQuest(JSON.parse(kept[0].ride)).score, high.score);
  assert.ok(!/junk|ticket/.test(kept[0].ride));
  await tidy(ask.db, NOW);
  assert.deepEqual(await spans(ask.db), ['all', 'week']);
  await tidy(ask.db, NOW + 7 * DAY);
  assert.deepEqual(await spans(ask.db), ['all']);
  await ask('/leave', { key: KEYS[0] });
  assert.deepEqual(await spans(ask.db), []);
});

test('jumps go when the ride leaves the top, and none are kept from below it', async () => {
  const ask = server();
  const runs = [3, 4, 5].map((seed) => play(seed, 1, 0, 10 + seed * 4)).sort((a, b) => a.score - b.score);
  const others = (n, score, from = 0) => Promise.all(Array.from({ length: n }, (_, i) => ask.db.prepare("INSERT INTO riders (id, name, hero, best, tally, since) VALUES (?, '[0,1,2]', 'lance', ?, '{}', 0)").bind(`x${from + i}`, score).run()));
  const who = async () => (await all(ask.db, "SELECT score FROM jumps WHERE span = 'all' ORDER BY score")).map((j) => j.score);
  await ask('/ride', ride(KEYS[1], runs[1]));
  await others(TOP - 1, 1e6);
  await ask('/ride', ride(KEYS[0], runs[0]));
  assert.deepEqual(await who(), [runs[1].score], 'the lower one is not in the top');
  await ask('/ride', ride(KEYS[2], runs[2]));
  assert.deepEqual(await who(), [runs[2].score], 'the one pushed out is gone');
});

const broke = { version: '1.0', platform: 'ios', device: 'iPhone', what: 'x is not a function', where: 'at y' };
const post = async (db, body, from, now = NOW) => (await handle(new Request('http://x/error', { method: 'POST', headers: { 'cf-connecting-ip': from }, body: JSON.stringify(body) }), db, now)).json();

test('equal errors are one line a day, cut short, with nothing of who sent them', async () => {
  const { db } = server();
  for (const from of ['1.1.1.1', '2.2.2.2']) assert.deepEqual(await post(db, { ...broke, key: KEYS[0] }, from), { kept: true });
  await post(db, { ...broke, where: 'z'.repeat(9999) }, '3.3.3.3');
  for (const bad of [{ what: '' }, { what: 5 }, { where: undefined }]) assert.deepEqual(await post(db, { ...broke, ...bad }, '4.4.4.4'), { error: 'error' });
  const lines = await all(db, 'SELECT * FROM errors ORDER BY n DESC');
  assert.deepEqual(lines.map((l) => [l.n, l.place.length]), [[2, 4], [1, 400]]);
  assert.deepEqual(Object.keys(lines[0]), ['day', 'version', 'platform', 'device', 'what', 'place', 'n']);
  await tidy(db, NOW + 91 * DAY);
  assert.equal((await all(db, 'SELECT * FROM errors')).length, 0);
});

test('one sender can post only so many errors, and all together too', async () => {
  const { db } = server();
  const later = NOW + DAY;
  for (let i = 0; i < 20; i++) assert.ok((await post(db, broke, '5.5.5.5', later)).kept);
  assert.equal((await post(db, broke, '5.5.5.5', later)).error, 'full');
  assert.ok((await post(db, broke, '6.6.6.6', later)).kept);
  for (let i = 0; i < 199; i++) await post(db, { ...broke, what: `${i}` }, `a${i}`, later);
  assert.equal((await post(db, { ...broke, what: 'new' }, 'b', later)).error, 'full', 'no more kinds');
  assert.ok((await post(db, broke, 'b', later)).kept, 'one that is known still counts');
  await db.prepare('UPDATE errors SET n = ? WHERE what = ?').bind(5000, broke.what).run();
  assert.equal((await post(db, broke, 'c', later)).error, 'full');
});
