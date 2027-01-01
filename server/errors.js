// Errors in the game, as its phones tell of them: equal ones are one line a day, with how often. Nobody's name or key is asked for.
import { DAY, dayOf } from './history.js';

const LONGEST = { version: 20, platform: 10, device: 120, what: 200, place: 400 };
// How many one sender may post in a day, how many different ones are kept, and how many are counted in all, so that nobody can fill the
// database or use up its writes.
const FROM_ONE = 20;
const KINDS = 200;
const MOST = 3000;
const KEPT = 90;

// Who has sent how many today. Only in memory, and never written down: Cloudflare starts the server anew now and then, so this is a
// brake, and the numbers above are the wall.
const senders = { day: 0, full: false, counts: new Map() };

function mayPost(from, day) {
  if (senders.day !== day || senders.counts.size > 10_000) Object.assign(senders, { day, full: false, counts: new Map() });
  const sent = (senders.counts.get(from) || 0) + 1;
  senders.counts.set(from, sent);
  return sent <= FROM_ONE && !senders.full;
}

// Gives what was wrong, or nothing.
export async function takeError(db, { version, platform, device, what, where }, from, now) {
  const given = { version, platform, device, what, place: where };
  if (!Object.values(given).every((words) => typeof words === 'string') || !what.trim()) return 'error';
  const day = dayOf(now);
  if (!mayPost(from, day)) return 'full';
  const values = [day, ...Object.entries(LONGEST).map(([part, most]) => given[part].trim().slice(0, most))];
  const { kinds, all } = await db.prepare('SELECT COUNT(*) AS kinds, COALESCE(SUM(n), 0) AS "all" FROM errors WHERE day = ?').bind(day).first();
  if (all >= MOST) {
    senders.full = true;
    return 'full';
  }
  const again = await db.prepare('UPDATE errors SET n = n + 1 WHERE day = ? AND version = ? AND platform = ? AND device = ? AND what = ? AND place = ? RETURNING n').bind(...values).first();
  if (again) return null;
  if (kinds >= KINDS) return 'full';
  await db.prepare('INSERT INTO errors (day, version, platform, device, what, place) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO UPDATE SET n = n + 1').bind(...values).run();
  return null;
}

export const tidyErrors = (db, now) => db.prepare('DELETE FROM errors WHERE day < ?').bind(dayOf(now - KEPT * DAY)).run();
