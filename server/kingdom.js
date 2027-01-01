// Expand the Kingdom: counts what everybody gives. See docs/leaderboard.md.
import { KINGDOM } from '../src/data/kingdom.js';
import { RES, isFull, mostEarned, nothing, openStep } from '../src/sim/kingdom.js';

const needs = KINGDOM.map((s) => s.needs);
const until = KINGDOM.map((s) => s.until ?? null);
const only = (row) => Object.fromEntries(RES.map((res) => [res, row?.[res] || 0]));
// So many gifts of one player are kept for a step. All of them are read whenever they look, so nobody may pile them up.
const MOST_GIFTS = 1000;
const SUMS = RES.map((res) => `COALESCE(SUM(${res}), 0) AS ${res}`).join(', ');

// The step being filled. The next one is begun as soon as somebody asks and finds this one full.
async function stepNow(db) {
  for (;;) {
    const row = await db.prepare('SELECT * FROM kingdom ORDER BY step DESC LIMIT ?').bind(1).first();
    if (row && !(openStep({ step: row.step, needs }) && isFull(row, needs[row.step]))) return row;
    await db.prepare('INSERT OR IGNORE INTO kingdom (step) VALUES (?)').bind(row ? row.step + 1 : 0).run();
  }
}

// How it stands, for the one asking.
export async function kingdomFor(db, id) {
  const row = await stepNow(db);
  const told = { step: row.step, needs, until, filled: only(row), own: nothing(), may: nothing() };
  const line = id && (await db.prepare('SELECT tally FROM riders WHERE id = ?').bind(id).first());
  if (!line) return told;
  const given = await db.prepare(`SELECT ${SUMS}, ${RES.map((res) => `SUM(${res} * (step = ?)) AS own_${res}`).join(', ')} FROM gifts WHERE id = ?`).bind(...RES.map(() => row.step), id).first();
  for (const res of RES) told.own[res] = given[`own_${res}`] || 0;
  const most = mostEarned(JSON.parse(line.tally));
  for (const res of RES) told.may[res] = Math.max(0, most[res] - given[res]);
  return told;
}

export const isMark = (mark) => typeof mark === 'string' && /^[0-9a-f]{32}$/.test(mark);
export const isGift = (gift) => !!gift && RES.every((res) => Number.isInteger(gift[res]) && gift[res] >= 0 && gift[res] <= 1e8) && RES.some((res) => gift[res]);

// Takes a gift, and says how much of each was taken: no more than there is room for, nor than the player can have earned.
// Null for a step that is not open. The three go through together or not at all, and one gift after another, so two
// players can never fill the same room, and the same gift sent twice finds itself counted. One of which nothing is taken is not kept.
export async function takeGift(db, id, tally, { mark, step, gift }) {
  if (!openStep({ step, needs }) || step > (await stepNow(db)).step) return null;
  const most = mostEarned(tally);
  const take = RES.map((res) => `MAX(0, MIN(?, ? - k.${res}, ? - g.${res})) AS ${res}`).join(', ');
  await db.batch([
    db.prepare(`INSERT OR IGNORE INTO gifts (id, mark, step, ${RES.join(', ')}) SELECT * FROM
      (SELECT ?, ?, k.step, ${take} FROM kingdom k, (SELECT ${SUMS}, COALESCE(SUM(step = ?), 0) AS many FROM gifts WHERE id = ?) g WHERE k.step = ? AND g.many < ${MOST_GIFTS}) WHERE ${RES.join(' + ')} > 0`)
      .bind(id, mark, ...RES.flatMap((res) => [gift[res], needs[step][res], most[res]]), step, id, step),
    db.prepare(`UPDATE kingdom SET ${RES.map((res) => `${res} = kingdom.${res} + g.${res}`).join(', ')} FROM gifts g WHERE g.id = ? AND g.mark = ? AND g.counted = 0 AND kingdom.step = g.step`).bind(id, mark),
    db.prepare('UPDATE gifts SET counted = 1 WHERE id = ? AND mark = ?').bind(id, mark),
  ]);
  return only(await db.prepare('SELECT * FROM gifts WHERE id = ? AND mark = ?').bind(id, mark).first());
}
