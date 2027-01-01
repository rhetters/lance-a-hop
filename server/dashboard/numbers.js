// Gathers what the page shows, out of what the server records (docs/leaderboard.md, "What is recorded"). Nothing is guessed: what is not
// recorded is null or missing, and the page leaves it out.
import { KINGDOM } from '../../src/data/kingdom.js';
import { turnOf } from '../../src/sim/course.js';
import { RES } from '../../src/sim/kingdom.js';
import { DAY, dayOf, weekOfDay } from '../history.js';
import { LAUNCH, SUCCESS } from './success.js';
import { topRides } from './rides.js';

// Weeks of new players shown, and so how many days are read: the last of them may come back 30 days later.
const WEEKS = 6;
const DAYS = 7 * (WEEKS + 1);
export const BACK = [1, 7, 30];

// Asks the database, and adds up how many rows that cost. (`first` does not tell.)
export function asker(db) {
  const ask = async (sql, ...values) => {
    const { results, meta } = await db.prepare(sql).bind(...values).all();
    ask.read += meta?.rows_read ?? 0;
    return results;
  };
  return Object.assign(ask, { read: 0 });
}

const sum = (days, what) => days.reduce((n, day) => n + (day.counts[what] || 0), 0);
// All of the totals that begin so, as [the rest of the word, how many], the most first.
function those(days, start) {
  const all = new Map();
  for (const { counts } of days) for (const [what, n] of Object.entries(counts)) if (what.startsWith(start)) all.set(what.slice(start.length), (all.get(what.slice(start.length)) || 0) + n);
  return [...all].sort((a, b) => b[1] - a[1]);
}

// For each week of new players the share that came back, or null while it is too soon to say.
export function comeBack(days, today) {
  const now = weekOfDay(today);
  return Array.from({ length: WEEKS }, (_, i) => now - i).map((week) => {
    const fresh = sum(days.filter(({ day }) => weekOfDay(day) === week), 'new');
    const ends = week * 7 - 3 + 6;
    return { week, starts: ends - 6, fresh, back: BACK.map((after) => (fresh && ends + after < today ? sum(days, `back.${after}.${week}`) / fresh : null)) };
  }).filter((w) => w.fresh);
}

// How the step being filled comes along: at the pace of the last seven whole days, and by when it must be full.
export function paceOf(row, days, now) {
  const step = KINGDOM[row?.step];
  if (!step) return null;
  const week = days.filter(({ day }) => day < dayOf(now) && day >= dayOf(now) - 7);
  const parts = RES.map((res) => {
    const [have, need, each] = [row[res], step.needs[res], sum(week, `gift.${res}`) / 7];
    return { res, have, need, each, full: have >= need ? 0 : each ? Math.ceil((need - have) / each) : null };
  });
  const slow = parts.some((p) => p.full === null);
  return { step: row.step, opens: step.opens, until: step.until ?? null, parts, full: slow ? null : now + Math.max(...parts.map((p) => p.full)) * DAY };
}

export async function gather(db, now) {
  const ask = asker(db);
  const today = dayOf(now);
  // The many lines about where rides ended are left to the database to add up.
  const days = (await ask("SELECT day, (SELECT json_group_object(key, value) FROM json_each(counts) WHERE key NOT LIKE 'end.%') AS counts FROM days WHERE day > ? ORDER BY day", today - DAYS))
    .map(({ day, counts }) => ({ day, counts: JSON.parse(counts) }));
  const ends = await ask("SELECT key, SUM(value) AS n FROM days, json_each(counts) WHERE day > ? AND key LIKE 'end.%' GROUP BY key", today - 7);
  const endsOf = (kind) => ends.filter(({ key }) => key.startsWith(`end.${kind}.`)).map(({ key, n }) => [Number(key.split('.')[2]), n]).sort((a, b) => a[0] - b[0]);
  const last = (n) => days.filter(({ day }) => day > today - n);
  const turn = turnOf(now);
  const riders = async (at) => (await ask('SELECT COUNT(*) AS n FROM dailies WHERE turn = ? AND score > 0', at))[0].n;
  const [alarm] = await ask('SELECT * FROM alarms WHERE one = 1');
  const [kingdom] = await ask('SELECT * FROM kingdom ORDER BY step DESC LIMIT 1');
  const began = LAUNCH === null ? today - 29 : dayOf(LAUNCH);
  const weeks = comeBack(days, today);
  const backAt = BACK.indexOf(SUCCESS.backDays);
  const told = {
    now, today, days,
    alarm: alarm && { at: alarm.at, errors: JSON.parse(alarm.errors), limits: JSON.parse(alarm.limits) },
    rides: await topRides(ask),
    weeks,
    success: { players: sum(days.filter(({ day }) => day >= began && day < began + 30), 'new'), back: weeks.find((w) => w.back[backAt] !== null)?.back[backAt] ?? null },
    ends: { quest: endsOf('quest'), daily: endsOf('daily'), endless: endsOf('endless') },
    daily: { now: await riders(turn), before: await riders(turn - 1) },
    kingdom: paceOf(kingdom, days, now),
    month: { invites: sum(last(30), 'invites'), friends: sum(last(30), 'friends') },
    refused: { today: those(last(1), 'refused.').reduce((n, [, more]) => n + more, 0), week: those(last(7), 'refused.') },
    off: those(last(7), 'off.'),
    proof: those(last(7), 'proof.'),
    errors: await ask('SELECT what, place, version, platform, device, SUM(n) AS n, MAX(day) AS day FROM errors WHERE day > ? GROUP BY 1, 2, 3, 4, 5 ORDER BY n DESC LIMIT 12', today - 7),
    notes: await ask('SELECT at, home, words FROM notes ORDER BY one DESC LIMIT 20'),
  };
  return { ...told, read: ask.read };
}
