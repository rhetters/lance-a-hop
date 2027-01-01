// The jumps of the rides at the top of each board, so that one that looks too good can be told again and looked at.
import { turnOf } from '../src/sim/course.js';
import { quietly } from './history.js';
import { SPANS, TOP, weekOf } from './ranks.js';
import { RULES } from '../src/sim/replay.js';

// All that a ride is told again from. Anything else a phone sends is not kept, also not behind a hop.
const PARTS = ['seed', 'start', 'free', 'holds', 'waits', 'crew', 'turn', 'hero', 'hops', 'ticks'];
const LONG = { crew: 2, hops: 3 };
const only = (ride) => JSON.stringify(Object.fromEntries(PARTS.filter((part) => ride[part] !== undefined).map((part) => [part, LONG[part] ? ride[part].map((one) => one.slice(0, LONG[part])) : ride[part]])));

// Called when the ride is on the board already. What it pushes out of the top goes.
export const keepJumps = (db, span, id, score, ride, now) => quietly(async () => {
  const { table, id: who, score: by, where, turn } = SPANS[span];
  const at = turn(now);
  const kept = await db.prepare(`INSERT OR REPLACE INTO jumps (id, span, turn, score, at, rules, ride) SELECT ?, ?, ?, ?, ?, ?, ?
    WHERE (SELECT COUNT(*) FROM (SELECT 1 FROM ${table} WHERE ${where} AND ${by} > ? LIMIT ${TOP})) < ${TOP} RETURNING id`)
    .bind(id, span, at, score, now, RULES, only(ride), at, score).first();
  if (!kept) return;
  await db.prepare(`DELETE FROM jumps WHERE span = ? AND turn = ? AND id NOT IN (SELECT ${who} FROM ${table} WHERE ${where} ORDER BY ${by} DESC LIMIT ${TOP})`).bind(span, at, at).run();
});

// The boards of weeks and Dailies that are over.
export async function tidyJumps(db, now) {
  for (const [span, turn] of [['week', weekOf(now)], ['daily', turnOf(now) - 1]]) await db.prepare('DELETE FROM jumps WHERE span = ? AND turn < ?').bind(span, turn).run();
}
