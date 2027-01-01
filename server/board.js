// The leaderboard's server, a Cloudflare Worker with a D1 database. See docs/leaderboard.md.
// It keeps no names, addresses or accounts: only a made-up name, the best scores and what it has counted itself.
import { SIDE_QUESTS } from '../src/data/side-quests.js';
import { QUEST, ROADS, WORLD } from '../src/data/config.js';
import { NOTE_MOST } from '../src/data/notices.js';
import { isName, pickName } from '../src/data/names.js';
import { courseOf, seedOf, turnOf } from '../src/sim/course.js';
import { RES } from '../src/sim/kingdom.js';
import { addTo, emptyTally, recordOfTally } from '../src/sim/record.js';
import { RULES, replayCourse, replayEndless, replayQuest, replaySide } from '../src/sim/replay.js';
import { MUST_PROVE, checkRide, newChallenge, takeKey } from './attest.js';
import { HAS_BADGE, isPayment, takeProof } from './badge.js';
import { mayAsk } from './brake.js';
import { health } from './dashboard/health.js';
import { takeError, tidyErrors } from './errors.js';
import { DAY, count, dayOf, ofRide } from './history.js';
import { isGift, isMark, kingdomFor, takeGift } from './kingdom.js';
import { SPANS, TOP, numbered, placeOf, spreadAll, weekOf } from './ranks.js';
import { friendsOf, idOf, isCode, isHero, newCode } from './riders.js';
import { isOurRoad, newRoads } from './roads.js';
import { keepJumps, tidyJumps } from './tops.js';

export { Race } from './race.js';

// How much may be sent: a long ride, and anything else.
const MAX_RIDE = 1_000_000;
const MAX_BODY = 50_000;
const MAX_HOPS = 5000;
// Endless Mode is told again in one go too, so it has an end here: many hours of riding.
const MAX_ENDLESS = 40_000;
const MAX_TICKS = 60 * 60 * 30;
const HOUR = 3600 * 1000;
const WEEK = 7 * 24 * HOUR;
// A Daily ridden just before the next one opened may still come in.
const LATE = HOUR;
// How long a player keeps a name before it can be changed again.
const RENAME = 24 * HOUR;
// Nobody can ride for longer than there is time. This much may have been ridden before the first ride was sent.
const BEFORE = 8 * 3600;
// An invitation to be friends works this long, and once. Nobody has more of them open, or more friends, than this.
const INVITED = WEEK;
const MOST_INVITES = 10;
const MOST_FRIENDS = 100;
// A race can be found by the friends of whoever opened it for this long, or until it closes.
const RACE_OPEN = 3 * HOUR;
// A line remembers this many of its last rides. The phone never holds more that wait to be sent.
const RECENT = 40;
// A quest steadier than this was not ridden by a hand (`steady` in replay.js), so it stays off the board. The best player there was when this
// was set lands a perfect hop, which allows 44 each way, about half of the time.
const HAND = 5;
// No more notes to the maker than this are taken in a day, so that nobody can fill the database.
const NOTES = 200;
// Where the game's pages come from inside the iPhone app.
const IPHONE = 'capacitor://localhost';
// The testers' website. It is closed, but phones keep a copy of it.
const CLOSED = 'https://rhetters.github.io';
// How many names a player gets to choose from at a time.
const OFFERED = 12;

const HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'cache-control': 'no-store',
};
const reply = (data, status = 200) => Response.json(data, { status, headers: HEADERS });
const refuse = (why) => reply({ error: why }, 400);
const tooOften = () => reply({ error: 'full' }, 429);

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

// The start of a Daily in a few letters. Its end is left out, so that a try cut short is still known as the same.
function shortened(hops) {
  let h = 0;
  for (const c of JSON.stringify(hops.slice(0, 6))) h = (Math.imul(h, 31) + c.charCodeAt(0)) | 0;
  return (h >>> 0).toString(36);
}

// The kinds of ride there are. Each checks what was sent, tells it again, and gives what came of it, with a `mark` that
// is the same whenever the same ride is sent. A side quest needs none, as only the best of it counts.
const KINDS = {
  quest(r) {
    const { seed, start, free, holds, waits, crew } = r;
    const fine = isSeed(seed) && isCount(start, 0, QUEST.last) && start % WORLD.platformsPerWorld === 0 && isCount(free, 0, 2)
      && isList(holds, MAX_HOPS, Number.isFinite) && holds.length > 0 && isList(waits, MAX_HOPS, (w) => isCount(w, 0, 1e8)) && waits.length === holds.length
      && isCrew(crew, holds.length);
    const told = fine && replayQuest(r);
    return told && { ...told, start, mark: `q${seed}.${start}`, riders: crew.at(-1)[1] };
  },
  endless(r) {
    const { seed, free, holds, waits, crew } = r;
    const fine = isSeed(seed) && isCount(free, 0, 2)
      && isList(holds, MAX_ENDLESS, Number.isFinite) && holds.length > 0 && isList(waits, MAX_ENDLESS, (w) => isCount(w, 0, 1e8)) && waits.length === holds.length
      && isCrew(crew, holds.length);
    const told = fine && replayEndless(r);
    return told && { ...told, mark: `e${seed}`, riders: crew.at(-1)[1] };
  },
  daily(r, now) {
    const { turn, hero, hops, ticks } = r;
    const fine = isOpen(turn, now) && isHero(hero) && isCount(ticks, 1, MAX_TICKS) && isList(hops, MAX_HOPS, (h) => Array.isArray(h) && isCount(h[0], 0, ticks) && isCount(h[1], h[0], ticks) && Number.isFinite(h[2])) && isInOrder(hops);
    const told = fine && replayCourse({ id: courseOf(turn).id, seed: seedOf(turn), hero, hops, ticks });
    return told && { ...told, turn, mark: `d${turn}.${shortened(hops)}`, riders: [hero] };
  },
  side(r) {
    const { id, seed, taught, touches, ticks } = r;
    const fine = Object.hasOwn(SIDE_QUESTS, id) && isSeed(seed) && typeof taught === 'boolean' && isCount(ticks, 1, MAX_TICKS)
      && isList(touches, MAX_HOPS, (t) => Array.isArray(t) && isCount(t[0], 0, ticks) && ['press', 'release', 'cancel'].includes(t[1])) && isInOrder(touches);
    const told = fine && replaySide(r);
    return told && { ...told, riders: ['lance'] };
  },
};

const isOpen = (turn, now) => turn === turnOf(now) || turn === turnOf(now - LATE);

// Why a ride could not be told again. Only when it is for other rules is the game told so, and the history hears the rest.
function whyNot(rules, kind, ride, now) {
  if (Number.isInteger(rules) && rules !== RULES) return rules < RULES ? 'rules' : 'newer';
  return kind === 'daily' && Number.isInteger(ride?.turn) && !isOpen(ride.turn, now) ? 'closed' : 'impossible';
}

const lineAt = (db, id) => db.prepare('SELECT * FROM riders WHERE id = ?').bind(id).first();

// The player's line, begun if there is none yet. Null if another player has the name: that can only be asked and answered in one
// go, or two could take it at once. The names of old, without a word before, may be shared.
async function lineOf(db, id, name, hero, now) {
  const line = await lineAt(db, id);
  if (line) return line;
  const begun = await db.prepare('INSERT INTO riders (id, name, hero, tally, since) SELECT ?, ?, ?, ?, ? WHERE ? = 3 OR NOT EXISTS (SELECT 1 FROM riders WHERE name = ?) RETURNING id')
    .bind(id, JSON.stringify(name), hero, JSON.stringify(emptyTally()), now, name.length, JSON.stringify(name)).first();
  if (begun) await count(db, now, { new: 1 });
  return lineAt(db, id);
}

// A line as the game is told of it. Whose it is stays here.
const shown = ({ id, name, tally, party, badge, ...row }) => ({ ...row, party: JSON.parse(party), name: JSON.parse(name), record: recordOfTally(JSON.parse(tally)), ...(badge && { badge: true }) });

// A quest from the first platform goes on the boards of the week and of all time.
async function rankQuest(db, id, { score, hops, riders, steady }, before, ride, now) {
  const week = weekOf(now);
  const beats = { all: score > before.best, week: score > 0 && (before.week !== week || score > before.week_best) };
  if (beats.all) await db.prepare('UPDATE riders SET best = ?, hops = ?, party = ?, hero = ?, steady = ? WHERE id = ?').bind(score, hops, JSON.stringify(riders), riders[0], steady, id).run();
  if (beats.week) await db.prepare('UPDATE riders SET week = ?, week_best = ?, week_hops = ?, week_party = ? WHERE id = ?').bind(week, score, hops, JSON.stringify(riders), id).run();
  for (const span of ['all', 'week']) if (beats[span]) await keepJumps(db, span, id, score, ride, now);
  return { beats, place: beats.week ? await placeOf(db, id, 'week', now) : null };
}

async function rankDaily(db, id, { score, hops, riders, turn }, ride, now) {
  const best = await db.prepare('SELECT score FROM dailies WHERE turn = ? AND id = ?').bind(turn, id).first();
  const daily = score > (best?.score ?? 0);
  if (daily) {
    await db.prepare('INSERT OR REPLACE INTO dailies (turn, id, hero, score, hops) VALUES (?, ?, ?, ?, ?)').bind(turn, id, riders[0], score, hops).run();
    // One sent late is of a board that is closed.
    if (turn === turnOf(now)) await keepJumps(db, 'daily', id, score, ride, now);
  }
  return { beats: { daily }, place: daily ? await placeOf(db, id, 'daily', now) : null };
}

// Endless goes by the platforms reached, not by the gold.
async function rankEndless(db, id, { hops, riders }, before, ride, now) {
  const endless = hops > (before.endless || 0);
  if (endless) await db.prepare('UPDATE riders SET endless = ?, endless_party = ? WHERE id = ?').bind(hops, JSON.stringify(riders), id).run();
  if (endless) await keepJumps(db, 'endless', id, hops, ride, now);
  return { beats: { endless }, place: endless ? await placeOf(db, id, 'endless', now) : null };
}

// A ride that is over, `signed` as the history has it.
async function takeRide({ name, rules, kind, ride }, db, id, now, proof, signed) {
  const turnAway = async (reason, told = reason) => {
    await count(db, now, { [`refused.${reason}`]: 1, ...signed });
    return refuse(told);
  };
  if (!id || !isName(name)) return turnAway('rider');
  if (MUST_PROVE && proof !== 'good') return turnAway('proof');
  const told = rules === RULES && !!ride && Object.hasOwn(KINDS, kind) && KINDS[kind](ride, now);
  if (!told) {
    const why = whyNot(rules, kind, ride, now);
    // The game keeps a ride that is `newer` until the server has caught up.
    return turnAway(why, ['rules', 'newer'].includes(why) ? why : 'run');
  }
  const before = await lineOf(db, id, name, told.riders[0], now);
  if (!before) return turnAway('taken');
  // On a road of the phone's own a quest counts for levels and achievements, but not on the board.
  const steady = (told.steady ?? HAND) >= HAND;
  const ranked = kind === 'daily' || (((kind === 'quest' && !told.start) || (kind === 'endless' && JSON.parse(before.tally).grails > 0)) && steady && (await isOurRoad(db, ride, told.seconds, now)));
  const ridden = before.ridden + told.seconds;
  if (ridden > (now - before.since) / 1000 + BEFORE) return turnAway('time');
  const recent = JSON.parse(before.recent);
  if (recent.includes(told.mark)) return turnAway('twice');
  if (told.mark) recent.push(told.mark);
  const tally = JSON.parse(before.tally);
  // The coach only goes where the player has been. What was won on the way counts all the same.
  if (told.start > tally.farthest) Object.assign(told, { farthest: 0, grails: 0 });
  // Only if no other ride of theirs came in meanwhile. Then the phone sends this one again.
  const done = await db.prepare('UPDATE riders SET tally = ?, ridden = ?, recent = ?, last = ? WHERE id = ? AND ridden = ? RETURNING id')
    .bind(JSON.stringify(addTo(tally, told)), ridden, JSON.stringify(recent.slice(-RECENT)), dayOf(now), id, before.ridden).first();
  if (!done) return reply({ error: 'busy' }, 503);
  await count(db, now, { ...ofRide(before, kind, told, ride.id, ranked, steady, now), ...signed });
  if (!ranked) return reply({ kept: true });
  const { beats, place } = await (kind === 'daily' ? rankDaily(db, id, told, ride, now) : kind === 'endless' ? rankEndless(db, id, told, before, ride, now) : rankQuest(db, id, told, before, ride, now));
  return reply({ score: told.score, beats, place });
}

const ROUTES = {
  // The top of the board, and where the one asking stands. With `friends` only they and their friends, each with the
  // rank they have among all.
  async '/board'({ span, friends }, db, id, now) {
    if (!Object.hasOwn(SPANS, span)) return refuse('span');
    const { from, score, hops, party, where, turn } = SPANS[span];
    if (friends && !id) return refuse('rider');
    const known = id ? await friendsOf(db, id) : [];
    const lines = `SELECT r.id AS id, r.name AS name, r.tally AS tally, ${party} AS party, ${score} AS score, ${hops} AS hops, ${HAS_BADGE} FROM ${from} WHERE ${where}`;
    const query = friends
      ? db.prepare(`${lines} AND r.id IN (SELECT value FROM json_each(?)) ORDER BY ${score} DESC`).bind(turn(now), JSON.stringify([id, ...known]))
      : db.prepare(`${lines} ORDER BY ${score} DESC LIMIT ${TOP}`).bind(turn(now));
    const top = (await query.all()).results.map((row) => ({ ...shown(row), me: row.id === id, friend: known.includes(row.id) }));
    if (friends && top.length) {
      const ahead = await numbered(db, span, now);
      for (const row of top) row.rank = ahead.indexOf(row.score) + 1 || null;
    }
    return reply({ top, me: id && (await placeOf(db, id, span, now)) });
  },

  // Names to choose from, that nobody has. Whoever asks does not have to say who they are. A player who does is told how long
  // theirs cannot be changed yet, if so.
  async '/names'(_, db, id, now) {
    const line = id && (await lineAt(db, id));
    if (line && line.named + RENAME > now) return reply({ names: [], wait: line.named + RENAME - now });
    const names = Array.from({ length: OFFERED }, () => pickName(Math.random));
    const { results } = await db.prepare('SELECT name FROM riders WHERE name IN (SELECT value FROM json_each(?))').bind(JSON.stringify(names.map((n) => JSON.stringify(n)))).all();
    const taken = new Set(results.map((r) => r.name));
    return reply({ names: names.filter((n) => !taken.has(JSON.stringify(n))) });
  },

  // Takes a name for the player, if it is still to be had. Asked again with the same key it may be another one, but only once in
  // `RENAME`. The first name does not count as a change. A refusal for that says which name they have, as the phone may not know.
  async '/name'({ name, hero }, db, id, now) {
    if (!id || !isName(name) || name.length < 4 || !isHero(hero)) return refuse('rider');
    const words = JSON.stringify(name);
    const line = await lineOf(db, id, name, hero, now);
    if (line && line.name !== words) {
      if (line.named + RENAME > now) return reply({ error: 'wait', wait: line.named + RENAME - now, name: JSON.parse(line.name) }, 400);
      await db.prepare('UPDATE riders SET name = ?, named = ? WHERE id = ? AND named = ? AND NOT EXISTS (SELECT 1 FROM riders WHERE name = ?)').bind(words, now, id, line.named, words).run();
    }
    return (await lineAt(db, id))?.name === words ? reply({ name }) : refuse('taken');
  },

  // Roads for the next quests. Whoever asks does not have to say who they are.
  async '/roads'({ count }, db, id, now) {
    return isCount(count, 1, ROADS.most) ? reply({ roads: await newRoads(db, count, now) }) : refuse('count');
  },

  // A ride that is over. Its score, and all else that counts, is worked out here from how it was played.
  async '/ride'(body, db, id, now, { text, home }) {
    const proof = await checkRide(db, id, body, text);
    // Those from iPhones without one are told apart, as no others can have one.
    const answer = await takeRide(body, db, id, now, proof, { [`proof.${proof}${proof === 'none' && home === IPHONE ? '.iphone' : ''}`]: 1 });
    // The phone then makes a new key.
    return proof === 'unknown' ? reply({ ...(await answer.json()), attest: true }, answer.status) : answer;
  },

  // All of the player's friends, and the code of the race that each has open.
  async '/friends'(_, db, id, now) {
    if (!id) return refuse('rider');
    const { results } = await db.prepare(`SELECT r.id AS id, r.name AS name, r.tally AS tally, COALESCE(r.party, json_array(r.hero)) AS party, r.best AS score, r.hops AS hops, f.pair AS pair, o.code AS race, ${HAS_BADGE} FROM friends f JOIN riders r ON r.id = f.friend LEFT JOIN races o ON o.id = f.friend AND o.until > ? WHERE f.id = ? ORDER BY r.best DESC`).bind(now, id).all();
    return reply({ friends: results.map(shown) });
  },

  // Opens a race that friends can come to, or leads back to the one the player still has open.
  async '/race'({ name, hero }, db, id, now) {
    if (!id || !isName(name) || !isHero(hero)) return refuse('rider');
    if (!(await lineOf(db, id, name, hero, now))) return refuse('taken');
    const open = await db.prepare('SELECT code FROM races WHERE id = ? AND until > ?').bind(id, now).first();
    const code = open?.code || newCode();
    await db.prepare('INSERT OR REPLACE INTO races (id, code, until) VALUES (?, ?, ?)').bind(id, code, now + RACE_OPEN).run();
    return reply({ code });
  },

  // A new code to hand to a friend.
  async '/invite'({ name, hero }, db, id, now) {
    if (!id || !isName(name) || !isHero(hero)) return refuse('rider');
    if (!(await lineOf(db, id, name, hero, now))) return refuse('taken');
    await db.prepare(`DELETE FROM invites WHERE id = ? AND code NOT IN (SELECT code FROM invites WHERE id = ? ORDER BY until DESC LIMIT ${MOST_INVITES - 1})`).bind(id, id).run();
    const code = newCode();
    await db.prepare('INSERT INTO invites (code, id, until) VALUES (?, ?, ?)').bind(code, id, now + INVITED).run();
    await count(db, now, { invites: 1 });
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
    if (!(await lineOf(db, id, name, hero, now))) return refuse('taken');
    const pair = crypto.randomUUID();
    await db.prepare('INSERT OR IGNORE INTO friends (id, friend, pair) VALUES (?, ?, ?), (?, ?, ?)').bind(id, from.id, pair, from.id, id, pair).run();
    await count(db, now, { friends: 1 });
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
    const line = await lineOf(db, id, name, hero, now);
    if (!line) return refuse('taken');
    const had = await db.prepare('SELECT 1 AS n FROM gifts WHERE id = ? AND mark = ?').bind(id, mark).first();
    const took = await takeGift(db, id, JSON.parse(line.tally), { mark, step, gift });
    if (took && !had && RES.some((res) => took[res])) await count(db, now, { gifts: 1, ...Object.fromEntries(Object.entries(took).map(([res, n]) => [`gift.${res}`, n])) });
    return took ? reply({ took, kingdom: await kingdomFor(db, id) }) : refuse('step');
  },

  // A text for the app to have signed by Apple, and the key that comes of it (attest.js).
  async '/challenge'(_, db, id, now) {
    const challenge = id && (await newChallenge(db, id, now));
    return challenge ? reply({ challenge }) : refuse('rider');
  },

  async '/attest'(body, db, id, now, { roots }) {
    if (!id) return refuse('rider');
    const wrong = await takeKey(db, id, body, now, roots?.attest);
    await count(db, now, { [wrong ? `attest.${wrong}` : 'attest.good']: 1 });
    return wrong ? refuse(wrong) : reply({ ok: true });
  },

  // The Contributor badge, for the store's proof of a gift to the maker (badge.js).
  async '/badge'({ name, hero, store, gift, proof }, db, id, now, outside) {
    if (!id || !isName(name) || !isHero(hero)) return refuse('rider');
    if (!isPayment(store, gift, proof)) return refuse('proof');
    const { error, away, fresh, sandbox } = await takeProof(db, id, { store, gift, proof }, now, outside, () => lineOf(db, id, name, hero, now));
    if (away) return reply({ error: away }, 503);
    if (fresh || error) await count(db, now, { [error ? `badge.${error}` : sandbox ? 'badge.sandbox' : 'badge.good']: 1 });
    return error ? refuse(error) : reply({ badge: true });
  },

  // A note to the maker. Who wrote it is not asked and not kept. One sent again, because no answer came, is kept once.
  async '/note'({ words, home }, db, id, now) {
    const said = typeof words === 'string' ? words.trim() : '';
    if (!said || said.length > NOTE_MOST) return refuse('note');
    const { results } = await db.prepare('SELECT at, words FROM notes ORDER BY one DESC LIMIT ?').bind(NOTES).all();
    const today = results.filter(({ at }) => at > now - DAY);
    if (today.some((note) => note.words === said)) return reply({ kept: true });
    if (today.length === NOTES) return refuse('full');
    await db.prepare('INSERT INTO notes (at, home, words) VALUES (?, ?, ?)').bind(now, ['ios', 'android'].includes(home) ? home : 'web', said).run();
    return reply({ kept: true });
  },

  // An error in the game.
  async '/error'(body, db, _, now) {
    const wrong = await takeError(db, body, now);
    return wrong ? refuse(wrong) : reply({ kept: true });
  },

  // Takes the player off for good. What they gave stays in the kingdom, but not whose it was.
  async '/leave'(_, db, id, now) {
    if (!id) return refuse('rider');
    await db.prepare('DELETE FROM friends WHERE pair IN (SELECT pair FROM friends WHERE id = ?)').bind(id).run();
    await db.prepare('DELETE FROM dailies WHERE id = ? AND turn IN (?, ?, ?)').bind(id, turnOf(now), turnOf(now) - 1, turnOf(now) - 2).run();
    const was = await db.prepare('DELETE FROM riders WHERE id = ? RETURNING id').bind(id).first();
    for (const table of ['invites', 'races', 'gifts', 'jumps', 'badges', 'attests', 'challenges']) await db.prepare(`DELETE FROM ${table} WHERE id = ?`).bind(id).run();
    if (was) await count(db, now, { left: 1 });
    return reply({ gone: true });
  },
};

// What was sent, or null if it is longer than `most`. Read piece by piece, as it need not say beforehand how long it is.
async function textOf(request, most) {
  if (Number(request.headers.get('content-length')) > most) return null;
  const decoder = new TextDecoder();
  let [text, size] = ['', 0];
  for await (const part of request.body ?? []) {
    size += part.length;
    if (size > most) return null;
    text += decoder.decode(part, { stream: true });
  }
  return text + decoder.decode();
}

// `outside` is what comes from elsewhere: the secrets in `env`, and for the tests another `fetch` and other `roots`.
export async function handle(request, db, now = Date.now(), outside = {}) {
  if (request.method === 'OPTIONS') return new Response(null, { headers: HEADERS });
  const { pathname } = new URL(request.url);
  const route = Object.hasOwn(ROUTES, pathname) && ROUTES[pathname];
  if (!route || request.method !== 'POST') return reply({ error: 'nothing here' }, 404);
  // The address only keeps one sender from asking too often, and is not kept.
  if (!mayAsk(pathname, request.headers.get('cf-connecting-ip'), now)) return tooOften();
  const text = await textOf(request, pathname === '/ride' ? MAX_RIDE : MAX_BODY);
  let body = null;
  try {
    body = JSON.parse(text);
  } catch { /* refused below */ }
  if (!body || typeof body !== 'object') return refuse('body');
  return route(body, db, await idOf(body.key), now, {
    ...outside, text, home: request.headers.get('origin') || '',
  });
}

// Into a race. Only for codes that are open, so that nobody can make Cloudflare keep races that are not there.
async function toRace(request, env, code) {
  if (request.headers.get('upgrade') !== 'websocket' || !isCode(code)) return refuse('race');
  if (!mayAsk('join', request.headers.get('cf-connecting-ip'), Date.now())) return tooOften();
  const open = await env.DB.prepare('SELECT 1 AS n FROM races WHERE code = ? AND until > ?').bind(code, Date.now()).first();
  if (!open) return refuse('gone');
  return env.RACES.get(env.RACES.idFromName(code)).fetch(request);
}

// Twice a day, by the timer in wrangler.toml.
export async function tidy(db, now) {
  await db.prepare('DELETE FROM invites WHERE until <= ?').bind(now).run();
  await db.prepare('DELETE FROM races WHERE until <= ?').bind(now).run();
  await db.prepare('DELETE FROM challenges WHERE until <= ?').bind(now).run();
  await db.prepare('DELETE FROM dailies WHERE turn < ?').bind(turnOf(now) - 1).run();
  await tidyJumps(db, now);
  await tidyErrors(db, now);
  await spreadAll(db, now);
}

export default {
  scheduled(event, env) {
    return tidy(env.DB, Date.now());
  },

  fetch(request, env) {
    if (request.headers.get('origin') === CLOSED) return reply({ error: 'closed' }, 410);
    const [, room, code] = new URL(request.url).pathname.split('/');
    if (room === 'health') return health(env.DB, code);
    return room === 'race' && code ? toRace(request, env, code) : handle(request, env.DB, Date.now(), { env });
  },
};
