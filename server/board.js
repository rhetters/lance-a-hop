// The leaderboard's server, a Cloudflare Worker with a D1 database. See docs/leaderboard.md.
// It keeps no names, addresses or accounts: only a made-up name and the best scores.
import { HEROES } from '../src/data/heroes.js';
import { isName } from '../src/data/names.js';
import { RULES, replay } from '../src/sim/replay.js';

const TOP = 50;
const MAX_BODY = 120_000;
const MAX_HOPS = 5000;
const WEEK = 7 * 24 * 3600 * 1000;
// Weeks turn over at midnight before Monday, UTC. The first of January 1970 was a Thursday.
export const weekOf = (now) => Math.floor((now + 3 * 24 * 3600 * 1000) / WEEK);

const SPANS = {
  all: { score: 'best', hops: 'hops', party: 'party', where: 'best > 0', bind: () => [] },
  week: { score: 'week_best', hops: 'week_hops', party: 'week_party', where: 'week = ? AND week_best > 0', bind: (now) => [weekOf(now)] },
};

const HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'content-type',
  'cache-control': 'no-store',
};
const reply = (data, status = 200) => Response.json(data, { status, headers: HEADERS });
const refuse = (why) => reply({ error: why }, 400);

async function idOf(key) {
  if (typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const isCount = (n, low, high) => Number.isInteger(n) && n >= low && n <= high;
const isRun = (r) => !!r && isCount(r.seed, 0, 0xffffffff) && isCount(r.party, 1, 3) && isCount(r.free, 0, 2)
  && Array.isArray(r.holds) && r.holds.length <= MAX_HOPS && r.holds.every((h) => Number.isFinite(h));

// Who rode, the first of them the hero. The game before this did not say.
const isParty = (riders, hero, count) => riders === undefined || (Array.isArray(riders) && riders.length === count && riders[0] === hero
  && new Set(riders).size === count && riders.every((id) => HEROES.some((h) => h.id === id)));

// Phones run a saved copy of the game for one visit after an update, so quests under older rules
// still come in. The first had checkpoints; without any, a quest comes out the same. The second did not yet
// pay more for a Grail without a fall, and is told again as if it did.
const asNow = (rules, run) => (rules === 1 && run?.checkpoints === 0 ? { ...run, free: 0 } : rules === 2 || rules === RULES ? run : null);

async function placeOf(db, id, span, now) {
  const { score, hops, where, bind } = SPANS[span];
  const mine = await db.prepare(`SELECT ${score} AS score, ${hops} AS hops FROM riders WHERE id = ? AND ${where}`).bind(id, ...bind(now)).first();
  if (!mine) return null;
  const ahead = await db.prepare(`SELECT COUNT(*) AS n FROM riders WHERE ${where} AND ${score} > ?`).bind(...bind(now), mine.score).first();
  return { rank: ahead.n + 1, ...mine };
}

const ROUTES = {
  // The top of the board, and where the one asking stands.
  async '/board'({ span }, db, id, now) {
    if (!Object.hasOwn(SPANS, span)) return refuse('span');
    const { score, hops, party, where, bind } = SPANS[span];
    const { results } = await db.prepare(`SELECT id, name, hero, ${party} AS party, ${score} AS score, ${hops} AS hops FROM riders WHERE ${where} ORDER BY ${score} DESC LIMIT ${TOP}`).bind(...bind(now)).all();
    const top = results.map(({ id: whose, name, hero, party: riders, ...row }) => {
      const rode = riders && JSON.parse(riders);
      return { ...row, hero: rode?.[0] ?? hero, party: rode, name: JSON.parse(name), me: whose === id };
    });
    return reply({ top, me: id && (await placeOf(db, id, span, now)) });
  },

  // A finished quest. The score is worked out here from how it was played.
  async '/ride'({ name, hero, riders, rules, run: sent }, db, id, now) {
    if (!id || !isName(name) || !HEROES.some((h) => h.id === hero)) return refuse('rider');
    const run = asNow(rules, sent);
    const told = isRun(run) && replay(run);
    if (!told || !(told.score > 0) || !isParty(riders, hero, run.party)) return refuse('run');
    const week = weekOf(now);
    const before = await db.prepare('SELECT best, week, week_best FROM riders WHERE id = ?').bind(id).first();
    const beats = { all: told.score > (before?.best ?? 0), week: before?.week !== week || told.score > before.week_best };
    if (beats.all || beats.week) {
      await db.prepare(`INSERT INTO riders (id, name, hero, best, hops, week, week_best, week_hops, party, week_party) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?4, ?5, ?7, ?7)
        ON CONFLICT (id) DO UPDATE SET name = ?2, hero = CASE WHEN ?4 > best THEN ?3 ELSE hero END,
          party = CASE WHEN ?4 > best THEN ?7 ELSE party END,
          week_party = CASE WHEN week <> ?6 OR ?4 > week_best THEN ?7 ELSE week_party END,
          hops = CASE WHEN ?4 > best THEN ?5 ELSE hops END, best = MAX(best, ?4),
          week_hops = CASE WHEN week <> ?6 OR ?4 > week_best THEN ?5 ELSE week_hops END,
          week_best = CASE WHEN week <> ?6 THEN ?4 ELSE MAX(week_best, ?4) END, week = ?6`)
        .bind(id, JSON.stringify(name), hero, told.score, told.hops, week, riders ? JSON.stringify(riders) : null).run();
    }
    return reply({ score: told.score, beats, place: await placeOf(db, id, 'week', now) });
  },

  // Takes the player off for good.
  async '/leave'(_, db, id) {
    if (!id) return refuse('rider');
    await db.prepare('DELETE FROM riders WHERE id = ?').bind(id).run();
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

export default {
  fetch: (request, env) => handle(request, env.DB),
};
