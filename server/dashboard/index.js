// The owner's dashboard, a Cloudflare Worker of its own. See docs/dashboard.md.
import { count } from '../history.js';
import { watch } from './alarm.js';
import { isOwner } from './gate.js';
import { asker, gather } from './numbers.js';
import { askOff, dashboard, note, ridePage, topList } from './page.js';
import { lookOn, oneRide, stepsOf, sumUp, takeOff, topRides } from './rides.js';
import { RULES } from '../../src/sim/replay.js';
import { STYLE } from './style.js';

const HEADERS = {
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; style-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
  // Not `no-referrer`: with that a form does not say which page it came from.
  'referrer-policy': 'same-origin',
};
const show = (body, status = 200, type = 'text/html') => new Response(body, { status, headers: { ...HEADERS, 'content-type': `${type}; charset=utf-8` } });
const nothing = () => new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
const gone = () => show(note('Not there any more', 'The player has ridden better since, or the ride has left the top.'), 404);

// Which ride is meant, out of an address or a form.
const meant = (ask, from) => oneRide(ask, Number(from.get('n')), Number(from.get('at')));

const PAGES = {
  'GET /': async (_, db, now) => show(dashboard(await gather(db, now))),
  'GET /style.css': async () => show(STYLE, 200, 'text/css'),
  'GET /rides': async (_, db) => show(topList(await topRides(asker(db)))),
  async 'GET /ride'({ url }, db) {
    const row = await meant(asker(db), url.searchParams);
    if (!row) return gone();
    const can = row.rules === RULES;
    return show(ridePage(row, can && stepsOf(row.span, row.ride), can && sumUp(row.span, row.ride)));
  },
  async 'GET /off'({ url }, db) {
    const row = await meant(asker(db), url.searchParams);
    return row ? show(askOff(row)) : gone();
  },
  async 'POST /off'({ url, request }, db, now) {
    // Another site must not be able to press the button in his name.
    if (request.headers.get('origin') !== url.origin) return nothing();
    const ask = asker(db);
    const row = await meant(ask, new URLSearchParams(await request.text()));
    if (!row) return gone();
    await takeOff(ask, row);
    await count(db, now, { 'off.owner': 1 });
    return show(note('Taken off', 'The score is gone from the boards.'));
  },
};

export async function serve(request, env, now = Date.now(), get = fetch) {
  if (!(await isOwner(request, env, now, get))) return nothing();
  const url = new URL(request.url);
  const page = `${request.method} ${url.pathname}`;
  return Object.hasOwn(PAGES, page) ? PAGES[page]({ url, request }, env.DB, now) : nothing();
}

export default {
  fetch: (request, env) => serve(request, env),
  async scheduled(event, env) {
    const ask = asker(env.DB);
    await watch(ask, env, Date.now());
    await lookOn(ask);
  },
};
