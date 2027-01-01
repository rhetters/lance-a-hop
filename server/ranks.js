// Where players stand on the leaderboard. Counting everyone ahead of somebody reads as many lines as there are players ahead,
// so only the first RANKED get a number. All others are told what share of the board they are in, from a list made twice a day.
import { turnOf } from '../src/sim/course.js';

export const RANKED = 200;
// How many lines the board shows.
export const TOP = 50;
const HOUR = 3600 * 1000;
// Weeks turn over at midnight before Monday, UTC. The first of January 1970 was a Thursday.
export const weekOf = (now) => Math.floor((now + 3 * 24 * HOUR) / (7 * 24 * HOUR));

// What each board shows and out of what. `turn` is the week or the Daily it is of.
export const SPANS = {
  all: { table: 'riders r', from: 'riders r', id: 'r.id', score: 'r.best', hops: 'r.hops', party: 'r.party', where: 'r.best > 0 AND ? = 0', turn: () => 0 },
  week: { table: 'riders r', from: 'riders r', id: 'r.id', score: 'r.week_best', hops: 'r.week_hops', party: 'r.week_party', where: 'r.week = ? AND r.week_best > 0', turn: weekOf },
  endless: { table: 'riders r', from: 'riders r', id: 'r.id', score: 'r.endless', hops: 'r.endless', party: 'r.endless_party', where: 'r.endless > 0 AND ? = 0', turn: () => 0 },
  daily: { table: 'dailies d', from: 'dailies d JOIN riders r ON r.id = d.id', id: 'd.id', score: 'd.score', hops: 'd.hops', party: 'json_array(d.hero)', where: 'd.turn = ? AND d.score > 0', turn: turnOf },
};

const shareOf = (spread, turn, score) => {
  if (spread?.turn !== turn) return null;
  return JSON.parse(spread.steps).find(([, least]) => score >= least)?.[0] ?? 100;
};

// Null for one who is not on the board. Otherwise `rank`, or for those further down `top`, in hundredths.
export async function placeOf(db, id, span, now) {
  const { table, score, hops, where, turn } = SPANS[span];
  const mine = await db.prepare(`SELECT ${score} AS score, ${hops} AS hops FROM ${table} WHERE ${SPANS[span].id} = ? AND ${where}`).bind(id, turn(now)).first();
  if (!mine) return null;
  const { n } = await db.prepare(`SELECT COUNT(*) AS n FROM (SELECT 1 FROM ${table} WHERE ${where} AND ${score} > ? LIMIT ${RANKED})`).bind(turn(now), mine.score).first();
  if (n < RANKED) return { rank: n + 1, top: null, ...mine };
  const spread = await db.prepare('SELECT turn, steps FROM spreads WHERE span = ?').bind(span).first();
  return { rank: null, top: shareOf(spread, turn(now), mine.score), ...mine };
}

// The scores that get a number, best first.
export async function numbered(db, span, now) {
  const { table, score, where, turn } = SPANS[span];
  const { results } = await db.prepare(`SELECT ${score} AS score FROM ${table} WHERE ${where} ORDER BY ${score} DESC LIMIT ${RANKED}`).bind(turn(now)).all();
  return results.map((r) => r.score);
}

// Reads every board through once, so not more often than the timer in wrangler.toml says.
export async function spreadAll(db, now) {
  for (const [span, { table, score, where, turn }] of Object.entries(SPANS)) {
    const at = turn(now);
    const { n } = await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`).bind(at).first();
    if (n <= RANKED) continue;
    const step = Math.max(1, Math.floor(n / 100));
    const { results } = await db.prepare(`SELECT score, n FROM (SELECT ${score} AS score, ROW_NUMBER() OVER (ORDER BY ${score} DESC) AS n FROM ${table} WHERE ${where}) WHERE n % ? = 0`).bind(at, step).all();
    const steps = results.map((r) => [Math.min(100, Math.ceil((r.n / n) * 100)), r.score]);
    await db.prepare('INSERT OR REPLACE INTO spreads (span, turn, steps) VALUES (?, ?, ?)').bind(span, at, JSON.stringify(steps)).run();
  }
}
