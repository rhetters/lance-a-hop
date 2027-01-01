// Looks for trouble every quarter of an hour and notes it. A service outside asks health.js, and tells the owner's phone.
import { dayOf } from '../history.js';

// What Cloudflare's free plan allows in a day. Change these with the plan.
export const LIMITS = { requests: 100_000, 'rows read': 5_000_000, 'rows written': 100_000 };
const NEAR = 0.7;
// Errors have jumped when there are this many today, and so many times the usual of the seven days before.
const MANY = 30;
const TIMES = 3;

export async function errorsNow(ask, now) {
  const today = dayOf(now);
  const days = await ask('SELECT day, SUM(n) AS n FROM errors WHERE day >= ? GROUP BY day', today - 7);
  const n = days.find(({ day }) => day === today)?.n ?? 0;
  const usual = days.reduce((sum, d) => sum + (d.day < today ? d.n : 0), 0) / 7;
  return { n, usual, bad: n >= MANY && n >= usual * TIMES };
}

const USED = `query ($account: string, $from: Time, $day: Date) { viewer { accounts(filter: { accountTag: $account }) {
  workersInvocationsAdaptive(limit: 1000, filter: { datetime_geq: $from }) { sum { requests } }
  d1AnalyticsAdaptiveGroups(limit: 1000, filter: { date_geq: $day }) { sum { rowsRead rowsWritten } }
} } }`;

// How much of the day's limits is used, in the whole account. Null when it cannot be measured.
export async function limitsNow({ ACCOUNT, USAGE_TOKEN }, now, get = fetch) {
  if (!ACCOUNT || !USAGE_TOKEN) return null;
  try {
    const day = new Date(now).toISOString().slice(0, 10);
    const answer = await get('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST',
      headers: { authorization: `Bearer ${USAGE_TOKEN}`, 'content-type': 'application/json' },
      body: JSON.stringify({ query: USED, variables: { account: ACCOUNT, from: `${day}T00:00:00Z`, day } }),
    });
    const { data } = await answer.json();
    const { workersInvocationsAdaptive: calls, d1AnalyticsAdaptiveGroups: rows } = data.viewer.accounts[0];
    const all = (list, what) => list.reduce((sum, one) => sum + one.sum[what], 0);
    const used = { requests: all(calls, 'requests'), 'rows read': all(rows, 'rowsRead'), 'rows written': all(rows, 'rowsWritten') };
    return { used, bad: Object.entries(used).some(([what, n]) => n >= LIMITS[what] * NEAR) };
  } catch (error) {
    console.error(error);
    return null;
  }
}

export async function watch(ask, env, now, get) {
  const [errors, limits] = [await errorsNow(ask, now), await limitsNow(env, now, get)];
  await ask('INSERT OR REPLACE INTO alarms (one, at, errors, limits) VALUES (1, ?, ?, ?)', now, JSON.stringify(errors), limits && JSON.stringify(limits));
}
