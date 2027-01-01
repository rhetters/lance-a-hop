// A pretend database and a pretend Cloudflare Access, for the tests and for try.js. Never part of the server.
import { readFileSync } from 'node:fs';
import { emptyTally } from '../../src/sim/record.js';
import { createSimulation } from '../../src/sim/simulation.js';
import { RULES } from '../../src/sim/replay.js';
import { chargeForDistance } from '../../src/sim/jump.js';
import { mulberry32 } from '../../src/sim/rng.js';
import { JUMP, TICK } from '../../src/data/config.js';
import { courseOf, seedOf, turnOf } from '../../src/sim/course.js';
import { ride as rideCourse } from '../../tests/rider.js';
import { DAY, dayOf, weekOfDay } from '../history.js';
import { localDatabase } from '../local.js';
import { weekOf } from '../ranks.js';

export const ENV = { TEAM: 'pretend.cloudflareaccess.com', AUDIENCE: 'pretend-dashboard', OWNER: 'owner@example.com' };

export async function emptyDatabase() {
  const db = localDatabase();
  const tables = readFileSync(new URL('./tables.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '');
  for (const sql of tables.split(';')) if (sql.trim()) await db.prepare(sql).bind().run();
  return db;
}

// Signs in as Access does. `get` hands out the key to check it with.
export async function pretendAccess() {
  const how = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
  const { privateKey, publicKey } = await crypto.subtle.generateKey(how, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', publicKey)), kid: 'one' };
  const text = (it) => Buffer.from(typeof it === 'string' ? it : JSON.stringify(it)).toString('base64url');
  return {
    get: async () => Response.json({ keys: [jwk] }),
    async sign(now, more = {}, head = {}) {
      const body = { aud: [ENV.AUDIENCE], iss: `https://${ENV.TEAM}`, email: ENV.OWNER, exp: Math.floor(now / 1000) + 600, nbf: Math.floor(now / 1000), ...more };
      const words = `${text({ alg: 'RS256', kid: 'one', ...head })}.${text(body)}`;
      return `${words}.${Buffer.from(await crypto.subtle.sign(how, privateKey, Buffer.from(words))).toString('base64url')}`;
    },
  };
}

// Rides a quest with a hand that is `off` by so many metres at most, and now and then by far more.
export function rideQuest(seed, hops, off, miss = 0) {
  const rnd = mulberry32(seed + 7).next;
  const sim = createSimulation(seed, 0);
  const over = () => ['results', 'grail'].includes(sim.mode);
  for (let i = 0; i < hops && !over(); i++) {
    while (sim.mode !== 'idle' && !over()) {
      sim.step();
      sim.goOn();
    }
    if (over()) break;
    for (let n = rnd() * 40; n > 0; n--) sim.step();
    if (sim.mode !== 'idle') continue;
    const next = sim.gen.get(sim.cur + 1);
    const far = Math.hypot(next.x - sim.pos.x, next.z - sim.pos.z) + (rnd() + rnd() - 1) * (rnd() < miss ? 4 : off);
    const hold = chargeForDistance(far) * JUMP.chargeTime;
    sim.pressStart(rnd() * TICK);
    while (sim.holdTime + TICK < hold) sim.step();
    sim.pressEnd(rnd() * TICK);
  }
  while (!over() && sim.mode !== 'idle') {
    sim.step();
    sim.giveUp();
  }
  return { score: sim.score.total, hops: sim.reached, ride: { seed, start: 0, free: 0, holds: sim.holds, waits: sim.waits, crew: [[0, ['lance']]] } };
}

const add = (db, table, line) => db.prepare(`INSERT INTO ${table} (${Object.keys(line)}) VALUES (${Object.keys(line).map(() => '?')})`).bind(...Object.values(line)).run();

// A player with a quest at the top of the boards, whose share of perfect landings is usually `usual`.
export async function addRider(db, now, i, { score, hops, ride }, usual = 0.35) {
  const id = String(i).padStart(64, '0');
  const tally = { ...emptyTally(), perfects: Math.round(1000 * usual), xp: { lance: 1000 + Math.round(1000 * usual) } };
  await add(db, 'riders', { id, name: JSON.stringify([i % 6, i + 3, i + 5, i + 1]), hero: 'lance', best: score, hops, week: weekOf(now), week_best: score, week_hops: hops, party: '["lance"]', week_party: '["lance"]', tally: JSON.stringify(tally), since: now - 20 * DAY, last: dayOf(now) });
  for (const [span, turn] of [['all', 0], ['week', weekOf(now)]]) await add(db, 'jumps', { id, span, turn, score, at: now - i * 1000, rules: RULES, ride: JSON.stringify(ride) });
  return id;
}

export async function addDaily(db, now, id) {
  const turn = turnOf(now);
  const { gold: score, reached: hops, hops: made, ticks } = rideCourse(courseOf(turn).id, seedOf(turn));
  await add(db, 'dailies', { turn, id, hero: 'lance', score, hops });
  await add(db, 'jumps', { id, span: 'daily', turn, score, at: now - 5000, rules: RULES, ride: JSON.stringify({ turn, hero: 'lance', hops: made, ticks }) });
}

// Seven weeks of made-up days, and some of everything else.
export async function fill(db, now) {
  const rnd = mulberry32(5).next;
  const some = (n) => Math.round(n * (0.7 + rnd() * 0.6));
  const today = dayOf(now);
  for (let day = today - 48; day <= today; day++) {
    const u = (day === today ? 0.5 : 1) * (1 + (day - today + 48) / 24);
    const counts = {
      new: some(14 * u), rode: some(60 * u), 'ride.quest': some(300 * u), 'ride.coach': some(40 * u), 'ride.daily': some(110 * u), 'ride.endless': some(12 * u), 'ride.side.joust': some(35 * u), 'ride.side.village': some(28 * u),
      invites: some(9 * u), friends: some(3 * u), gifts: some(20 * u), 'gift.gold': some(5200 * u), 'gift.wood': some(640 * u), 'gift.stone': some(500 * u), 'gift.prestige': some(120 * u),
      'refused.twice': some(3), 'refused.rules': some(5 * u), 'off.road': some(2), 'off.hand': day % 9 ? 0 : 1, 'proof.good': some(300 * u), 'proof.none': some(4),
    };
    for (let i = 0; i < 300 * u; i++) {
      const at = Math.min(399, Math.floor(-Math.log(1 - rnd()) * 70) + (rnd() < 0.06 ? 114 : 0));
      counts[`end.quest.${rnd() < 0.05 ? 114 : at}`] = (counts[`end.quest.${at}`] || 0) + 1;
    }
    for (let i = 0; i < 30; i++) counts[`end.daily.${Math.floor(rnd() * 41)}`] = 1 + Math.floor(rnd() * 4);
    for (const [after, n] of [[1, 6], [7, 3.4], [30, 1.6]]) if (day - after > today - 48) counts[`back.${after}.${weekOfDay(day - after)}`] = some(n * (1 + (day - after - today + 48) / 24));
    await add(db, 'days', { day, counts: JSON.stringify(counts) });
  }
  await add(db, 'kingdom', { step: 1, gold: 1_420_000, wood: 171_000, stone: 118_000, prestige: 30_500 });
  for (let i = 0; i < 12; i++) await addRider(db, now, i + 1, rideQuest(20 + i, 60 + i * 25, 0.9, 0.004), 0.3 + i / 60);
  await addRider(db, now, 14, rideQuest(50, 240, 0.3), 0.34);
  await addDaily(db, now, '1'.padStart(64, '0'));
  for (let i = 0; i < 260; i++) await add(db, 'dailies', { turn: turnOf(now) - (i % 2), id: `x${i}`, hero: 'lance', score: some(900), hops: 20 });
  for (const [n, what] of [[14, "TypeError: null is not an object (evaluating 'a.b')"], [3, '<img src=x onerror=alert(1)> is only text here']]) await add(db, 'errors', { day: today, version: '1.0.0', platform: 'ios', device: 'iPhone 15', what, place: 'main.js:12:40', n });
  const words = ['The dragon is great but I always fall at platform 114.', 'More songs please', '<script>alert("hello")</script>', 'My daughter and I ride the Daily every evening.\nCould there be a second knight on the road?'];
  for (const [i, said] of words.entries()) await add(db, 'notes', { at: now - (words.length - i) * 9 * 3_600_000, home: ['ios', 'android', 'web'][i % 3], words: said });
}
