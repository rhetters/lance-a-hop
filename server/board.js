// The leaderboard's server, a Cloudflare Worker with a D1 database. See docs/leaderboard.md.
// It keeps no names, addresses or accounts: only a made-up name, the best scores and what it has counted itself.
import { SIDE_QUESTS } from '../src/data/side-quests.js';
import { QUEST, WORLD } from '../src/data/config.js';
import { isName } from '../src/data/names.js';
import { courseOf, seedOf, turnOf } from '../src/sim/course.js';
import { addTo, emptyTally, recordOfTally } from '../src/sim/record.js';
import { RULES, replayCourse, replayQuest, replaySide } from '../src/sim/replay.js';
import { isGift, isMark, kingdomFor, takeGift } from './kingdom.js';
import { friendsOf, idOf, isCode, isHero, newCode } from './riders.js';

export { Race } from './race.js';

const TOP = 50;
const MAX_BODY = 120_000;
const MAX_HOPS = 5000;
const MAX_TICKS = 60 * 60 * 30;
const HOUR = 3600 * 1000;
const WEEK = 7 * 24 * HOUR;
// A Daily ridden just before the next one opened may still come in.
const LATE = HOUR;
// Nobody can ride for longer than there is time. This much may have been ridden before the first ride was sent.
const BEFORE = 8 * 3600;
// An invitation to be friends works this long, and once. Nobody has more of them open, or more friends, than this.
const INVITED = WEEK;
const MOST_INVITES = 10;
const MOST_FRIENDS = 100;
// A race can be found by the friends of whoever opened it for this long, or until it closes.
const RACE_OPEN = 3 * HOUR;
// Weeks turn over at midnight before Monday, UTC. The first of January 1970 was a Thursday.
export const weekOf = (now) => Math.floor((now + 3 * 24 * HOUR) / WEEK);

// What each board shows and out of what.
const SPANS = {
  all: { from: 'riders r', score: 'r.best', hops: 'r.hops', party: 'r.party', where: 'r.best > 0', bind: () => [] },
  week: { from: 'riders r', score: 'r.week_best', hops: 'r.week_hops', party: 'r.week_party', where: 'r.week = ? AND r.week_best > 0', bind: (now) => [weekOf(now)] },
  daily: { from: 'dailies d JOIN riders r ON r.id = d.id', score: 'd.score', hops: 'd.hops', party: 'json_array(d.hero)', where: 'd.turn = ? AND d.score > 0', bind: (now) => [turnOf(now)] },
};

const HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'cache-control': 'no-store',
};
const reply = (data, status = 200) => Response.json(data, { status, headers: HEADERS });
const refuse = (why) => reply({ error: why }, 400);

const isCount = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
const isList = (list, most, each) => Array.isArray(list) && list.length <= most && list.every(each);
const isSeed = (n) => isCount(n, 0, 0xffffffff);
// Ticks never go back.
const isInOrder = (list) => list.every((it, i) => !i || it[0] >= list[i - 1][0]);

// Who rode, from which hop on. Those of a party may trade places, but nobody joins or leaves on the way.
function isCrew(crew, hops) {
  if (!isList(crew, 500, (c) => Array.isArray(c) && isCount(c[0], 0, hops) && isList(c[1], 3, isHero)) || !crew.length) return false;
  const same = [...crew[0][1]].sort().join();
  return crew[0][0] === 0 && crew[0][1].length > 0 && new Set(crew[0][1]).size === crew[0][1].length && isInOrder(crew)
    && crew.every((c) => [...c[1]].sort().join() === same);
}

// The kinds of ride there are. Each checks what was sent, tells it again, and gives what came of it, with a `mark` that
// is the same whenever the same ride is sent.
const KINDS = {
  quest(r) {
    const { seed, start, free, holds, waits, crew } = r;
    const fine = isSeed(seed) && isCount(start, 0, QUEST.last) && start % WORLD.platformsPerWorld === 0 && isCount(free, 0, 2)
      && isList(holds, MAX_HOPS, Number.isFinite) && holds.length > 0 && isList(waits, MAX_HOPS, (w) => isCount(w, 0, 1e8)) && waits.length === holds.length
      && isCrew(crew, holds.length);
    const told = fine && replayQuest(r);
    return told && { ...told, start, mark: `quest ${seed} ${start}`, riders: crew.at(-1)[1] };
  },
  daily(r, now) {
    const { turn, hero, hops, ticks } = r;
    const open = turn === turnOf(now) || turn === turnOf(now - LATE);
    const fine = open && isHero(hero) && isCount(ticks, 1, MAX_TICKS) && isList(hops, MAX_HOPS, (h) => Array.isArray(h) && isCount(h[0], 0, ticks) && isCount(h[1], h[0], ticks) && Number.isFinite(h[2])) && isInOrder(hops);
    const told = fine && replayCourse({ id: courseOf(turn).id, seed: seedOf(turn), hero, hops, ticks });
    return told && { ...told, turn, mark: `daily ${turn} ${JSON.stringify(hops.slice(0, 6))}`, riders: [hero] };
  },
  side(r) {
    const { id, seed, taught, touches, ticks } = r;
    const fine = Object.hasOwn(SIDE_QUESTS, id) && isSeed(seed) && typeof taught === 'boolean' && isCount(ticks, 1, MAX_TICKS)
      && isList(touches, MAX_HOPS, (t) => Array.isArray(t) && isCount(t[0], 0, ticks) && ['press', 'release', 'cancel'].includes(t[1])) && isInOrder(touches);
    const told = fine && replaySide(r);
    return told && { ...told, mark: `side ${id} ${seed}`, riders: ['lance'] };
  },
};

// The player's line, begun if there is none yet.
async function lineOf(db, id, name, hero, now) {
  const find = () => db.prepare('SELECT * FROM riders WHERE id = ?').bind(id).first();
  const line = await find();
  if (line) return line;
  await db.prepare('INSERT INTO riders (id, name, hero, tally, since) VALUES (?, ?, ?, ?, ?)').bind(id, JSON.stringify(name), hero, JSON.stringify(emptyTally()), now).run();
  return find();
}

// A line as the game is told of it. Whose it is stays here.
const shown = ({ id, name, tally, party, ...row }) => ({ ...row, party: JSON.parse(party), name: JSON.parse(name), record: recordOfTally(JSON.parse(tally)) });

async function placeOf(db, id, span, now) {
  const { from, score, hops, where, bind } = SPANS[span];
  const mine = await db.prepare(`SELECT ${score} AS score, ${hops} AS hops FROM ${from} WHERE r.id = ? AND ${where}`).bind(id, ...bind(now)).first();
  if (!mine) return null;
  const ahead = await db.prepare(`SELECT COUNT(*) AS n FROM ${from} WHERE ${where} AND ${score} > ?`).bind(...bind(now), mine.score).first();
  return { rank: ahead.n + 1, ...mine };
}

// A quest from the first platform goes on the boards of the week and of all time.
async function rankQuest(db, id, { score, hops, riders }, before, now) {
  const week = weekOf(now);
  const beats = { all: score > before.best, week: score > 0 && (before.week !== week || score > before.week_best) };
  if (beats.all) await db.prepare('UPDATE riders SET best = ?, hops = ?, party = ?, hero = ? WHERE id = ?').bind(score, hops, JSON.stringify(riders), riders[0], id).run();
  if (beats.week) await db.prepare('UPDATE riders SET week = ?, week_best = ?, week_hops = ?, week_party = ? WHERE id = ?').bind(week, score, hops, JSON.stringify(riders), id).run();
  return { beats, place: await placeOf(db, id, 'week', now) };
}

async function rankDaily(db, id, { score, hops, riders, turn }, now) {
  const best = await db.prepare('SELECT score FROM dailies WHERE turn = ? AND id = ?').bind(turn, id).first();
  const daily = score > (best?.score ?? 0);
  if (daily) {
    await db.prepare('INSERT OR REPLACE INTO dailies (turn, id, hero, score, hops) VALUES (?, ?, ?, ?, ?)').bind(turn, id, riders[0], score, hops).run();
    await db.prepare('DELETE FROM dailies WHERE turn < ?').bind(turn - 1).run();
  }
  return { beats: { daily }, place: await placeOf(db, id, 'daily', now) };
}

const ROUTES = {
  // The top of the board, and where the one asking stands. With `friends` only they and their friends, each with the
  // rank they have among all.
  async '/board'({ span, friends }, db, id, now) {
    if (!Object.hasOwn(SPANS, span)) return refuse('span');
    const { from, score, hops, party, where, bind } = SPANS[span];
    if (friends && !id) return refuse('rider');
    const line = `r.id AS id, r.name AS name, r.tally AS tally, ${party} AS party, ${score} AS score, ${hops} AS hops`;
    const query = friends
      ? db.prepare(`SELECT * FROM (SELECT ${line}, RANK() OVER (ORDER BY ${score} DESC) AS rank FROM ${from} WHERE ${where}) WHERE id = ? OR id IN (SELECT friend FROM friends WHERE id = ?) ORDER BY rank`).bind(...bind(now), id, id)
      : db.prepare(`SELECT ${line} FROM ${from} WHERE ${where} ORDER BY ${score} DESC LIMIT ${TOP}`).bind(...bind(now));
    const known = new Set(id ? await friendsOf(db, id) : []);
    const top = (await query.all()).results.map((row) => ({ ...shown(row), me: row.id === id, friend: known.has(row.id) }));
    return reply({ top, me: id && (await placeOf(db, id, span, now)) });
  },

  // A ride that is over. Its score, and all else that counts, is worked out here from how it was played.
  async '/ride'({ name, rules, kind, ride }, db, id, now) {
    if (!id || !isName(name)) return refuse('rider');
    const told = rules === RULES && !!ride && Object.hasOwn(KINDS, kind) && KINDS[kind](ride, now);
    if (!told) return refuse('run');
    const before = await lineOf(db, id, name, told.riders[0], now);
    const ridden = before.ridden + told.seconds;
    if (ridden > (now - before.since) / 1000 + BEFORE) return refuse('time');
    if (await db.prepare('SELECT 1 AS n FROM rides WHERE id = ? AND mark = ?').bind(id, told.mark).first()) return refuse('twice');
    await db.prepare('INSERT INTO rides (id, mark) VALUES (?, ?)').bind(id, told.mark).run();
    const tally = JSON.parse(before.tally);
    // The coach only goes where the player has been. What was won on the way counts all the same.
    if (told.start > tally.farthest) Object.assign(told, { farthest: 0, grails: 0 });
    await db.prepare('UPDATE riders SET name = ?, tally = ?, ridden = ? WHERE id = ?').bind(JSON.stringify(name), JSON.stringify(addTo(tally, told)), ridden, id).run();
    if (kind === 'side' || told.start) return reply({ kept: true });
    const { beats, place } = await (kind === 'daily' ? rankDaily(db, id, told, now) : rankQuest(db, id, told, before, now));
    return reply({ score: told.score, beats, place });
  },

  // All of the player's friends, and the code of the race that each has open.
  async '/friends'(_, db, id, now) {
    if (!id) return refuse('rider');
    const { results } = await db.prepare('SELECT r.id AS id, r.name AS name, r.tally AS tally, COALESCE(r.party, json_array(r.hero)) AS party, r.best AS score, r.hops AS hops, f.pair AS pair, o.code AS race FROM friends f JOIN riders r ON r.id = f.friend LEFT JOIN races o ON o.id = f.friend AND o.until > ? WHERE f.id = ? ORDER BY r.best DESC').bind(now, id).all();
    return reply({ friends: results.map(shown) });
  },

  // Opens a race that friends can come to, or leads back to the one the player still has open.
  async '/race'({ name, hero }, db, id, now) {
    if (!id || !isName(name) || !isHero(hero)) return refuse('rider');
    await lineOf(db, id, name, hero, now);
    const open = await db.prepare('SELECT code FROM races WHERE id = ? AND until > ?').bind(id, now).first();
    const code = open?.code || newCode();
    await db.prepare('INSERT OR REPLACE INTO races (id, code, until) VALUES (?, ?, ?)').bind(id, code, now + RACE_OPEN).run();
    return reply({ code });
  },

  // A new code to hand to a friend.
  async '/invite'({ name, hero }, db, id, now) {
    if (!id || !isName(name) || !isHero(hero)) return refuse('rider');
    await lineOf(db, id, name, hero, now);
    await db.prepare('DELETE FROM invites WHERE until <= ?').bind(now).run();
    await db.prepare(`DELETE FROM invites WHERE id = ? AND code NOT IN (SELECT code FROM invites WHERE id = ? ORDER BY until DESC LIMIT ${MOST_INVITES - 1})`).bind(id, id).run();
    const code = newCode();
    await db.prepare('INSERT INTO invites (code, id, until) VALUES (?, ?, ?)').bind(code, id, now + INVITED).run();
    return reply({ code });
  },

  // Who a code is from, to be asked about before it is used.
  async '/invited'({ code }, db, id, now) {
    const from = isCode(code) && (await db.prepare('SELECT r.id AS id, r.name AS name, COALESCE(r.party, json_array(r.hero)) AS party FROM invites i JOIN riders r ON r.id = i.id WHERE i.code = ? AND i.until > ?').bind(code, now).first());
    if (!from) return refuse('code');
    const already = !!id && (await friendsOf(db, id)).includes(from.id);
    return reply({ name: JSON.parse(from.name), party: JSON.parse(from.party), mine: from.id === id, already });
  },

  // Uses a code up, and makes the two friends.
  async '/accept'({ name, hero, code }, db, id, now) {
    if (!id || !isName(name) || !isHero(hero)) return refuse('rider');
    const from = isCode(code) && (await db.prepare('SELECT id FROM invites WHERE code = ? AND until > ?').bind(code, now).first());
    if (!from || from.id === id) return refuse('code');
    const [mine, theirs] = [await friendsOf(db, id), await friendsOf(db, from.id)];
    if (mine.includes(from.id)) return reply({ friends: true });
    if (Math.max(mine.length, theirs.length) >= MOST_FRIENDS) return refuse('full');
    // Whoever takes the code out is the only one to have it.
    if (!(await db.prepare('DELETE FROM invites WHERE code = ? RETURNING id').bind(code).first())) return refuse('code');
    await lineOf(db, id, name, hero, now);
    const pair = crypto.randomUUID();
    await db.prepare('INSERT OR IGNORE INTO friends (id, friend, pair) VALUES (?, ?, ?), (?, ?, ?)').bind(id, from.id, pair, from.id, id, pair).run();
    return reply({ friends: true });
  },

  // Either of the two can end it, for both.
  async '/unfriend'({ pair }, db, id) {
    if (!id || typeof pair !== 'string') return refuse('rider');
    await db.prepare('DELETE FROM friends WHERE pair = ? AND pair IN (SELECT pair FROM friends WHERE id = ?)').bind(pair, id).run();
    return reply({ gone: true });
  },

  // How far the kingdom has come, and the player's own part in it.
  async '/kingdom'(_, db, id) {
    return reply(await kingdomFor(db, id));
  },

  async '/gift'({ name, hero, mark, step, gift }, db, id, now) {
    if (!id || !isName(name) || !isHero(hero)) return refuse('rider');
    if (!isMark(mark) || !Number.isInteger(step) || !isGift(gift)) return refuse('gift');
    const { tally } = await lineOf(db, id, name, hero, now);
    const took = await takeGift(db, id, JSON.parse(tally), { mark, step, gift });
    return took ? reply({ took, kingdom: await kingdomFor(db, id) }) : refuse('step');
  },

  // Takes the player off for good. What they gave stays in the kingdom, but not whose it was.
  async '/leave'(_, db, id) {
    if (!id) return refuse('rider');
    for (const table of ['riders', 'rides', 'dailies', 'friends', 'invites', 'races', 'gifts']) await db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
    await db.prepare('DELETE FROM friends WHERE friend = ?').bind(id).run();
    return reply({ gone: true });
  },
};

export async function handle(request, db, now = Date.now()) {
  if (request.method === 'OPTIONS') return new Response(null, { headers: HEADERS });
  const { pathname } = new URL(request.url);
  const route = Object.hasOwn(ROUTES, pathname) && ROUTES[pathname];
  if (!route || request.method !== 'POST') return reply({ error: 'nothing here' }, 404);
  const text = await request.text();
  let body = null;
  try {
    if (text.length <= MAX_BODY) body = JSON.parse(text);
  } catch { /* refused below */ }
  if (!body || typeof body !== 'object') return refuse('body');
  return route(body, db, await idOf(body.key), now);
}

// Into a race. Only for codes that are open, so that nobody can make Cloudflare keep races that are not there.
async function toRace(request, env, code) {
  if (request.headers.get('upgrade') !== 'websocket' || !isCode(code)) return refuse('race');
  const open = await env.DB.prepare('SELECT 1 AS n FROM races WHERE code = ? AND until > ?').bind(code, Date.now()).first();
  if (!open) return refuse('gone');
  return env.RACES.get(env.RACES.idFromName(code)).fetch(request);
}

export default {
  fetch(request, env) {
    const [, room, code] = new URL(request.url).pathname.split('/');
    return room === 'race' && code ? toRace(request, env, code) : handle(request, env.DB);
  },
};
