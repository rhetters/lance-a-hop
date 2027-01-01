// The one thing of the dashboard that the public server has: whether all is well, for a service outside to ask every few minutes.
// Three addresses, so that what reaches the owner's phone says which: /health, /health/errors and /health/limit.

// The timer runs every quarter of an hour. Older than this, and nobody is looking.
export const STALE = 3600 * 1000;

export async function health(db, what, now = Date.now()) {
  let well = false;
  try {
    if (!what) well = !!(await db.prepare('SELECT 1 AS n FROM riders LIMIT ?').bind(1).all());
    else {
      const line = await db.prepare('SELECT at, errors, limits FROM alarms WHERE one = ?').bind(1).first();
      const told = JSON.parse((what === 'errors' ? line?.errors : what === 'limit' ? line?.limits : null) ?? null);
      // What cannot be measured is not well either, or it would stay quiet for ever.
      well = !!told && !told.bad && now - line.at < STALE;
    }
  } catch (error) {
    console.error(error);
  }
  return new Response(well ? 'well' : 'not well', { status: well ? 200 : 503, headers: { 'cache-control': 'no-store' } });
}
