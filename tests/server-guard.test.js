// What keeps strangers from harming the leaderboard's server: who is let in at all, how often, and with how much.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, * as board from '../server/board.js';
import * as dashboard from '../server/dashboard/index.js';
import { mayAsk, senderOf } from '../server/brake.js';
import { localDatabase } from '../server/local.js';
import { DAY, KEYS, NOW, play, ride, server } from './board-rides.js';

const { handle } = board;
const post = (path, body, headers = {}) => new Request(`http://x${path}`, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) });

test("the closed website is turned away everywhere, and the app, the server's own pages and this computer are not", async () => {
  const env = { DB: localDatabase() };
  const from = (origin, path = '/board', more = {}) => worker.fetch(post(path, { span: 'all' }, { ...(origin && { origin }), ...more }), env);
  const site = 'https://rhetters.github.io';
  for (const path of ['/board', '/ride', '/health', '/race', '/race/ABC234', '/nowhere']) assert.equal((await from(site, path, { upgrade: 'websocket' })).status, 410, path);
  assert.equal((await worker.fetch(new Request('http://x/board', { method: 'OPTIONS', headers: { origin: site } }), env)).status, 410);
  // What the iPhone app sends, by the defaults of Capacitor.
  const { server: app = {} } = JSON.parse(readFileSync(new URL('../capacitor.config.json', import.meta.url), 'utf8'));
  const iphone = `${app.iosScheme ?? 'capacitor'}://${app.hostname ?? 'localhost'}`;
  await from(iphone, '/ride');
  assert.ok((await env.DB.prepare('SELECT counts FROM days').bind().first()).counts.includes('proof.none.iphone'), 'and the server knows it by that');
  for (const origin of [iphone, 'https://localhost', 'http://localhost:5173', 'http://192.168.1.5:5173', 'https://lance-a-hop-board.lance-a-hop.workers.dev', null]) assert.equal((await from(origin)).status, 200, origin);
});

test('the servers give out only what Cloudflare can start', () => {
  for (const all of [board, dashboard]) for (const [name, it] of Object.entries(all)) assert.ok(typeof it === 'function' || name === 'default', name);
});

test('one sender may ask only so often in a day, and others go on', async () => {
  const db = localDatabase();
  const note = async (n, address, now = NOW) => (await handle(post('/note', { words: `${address} ${n}` }, { 'cf-connecting-ip': address }), db, now)).status;
  for (let n = 0; n < 10; n++) assert.equal(await note(n, '7.7.7.7'), 200);
  assert.equal(await note(10, '7.7.7.7'), 429);
  assert.equal(await note(0, '8.8.8.8'), 200);
  assert.equal(await note(11, '7.7.7.7', NOW + DAY), 200);
  const until = (what) => {
    let n = 0;
    while (mayAsk(what, '9.9.9.9', NOW)) n += 1;
    return n;
  };
  for (const what of ['/name', '/invite', '/race', '/badge', '/attest', '/challenge', '/gift', '/ride', '/board', '/kingdom', 'join', '/names']) {
    const most = until(what);
    assert.ok(most >= 200 && most <= 3000, `${what}: ${most}`);
  }
});

test('whoever has a whole block of long addresses is one sender', () => {
  const same = ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2::9', '2001:db8:1:2:ffff::'];
  assert.equal(new Set(same.map(senderOf)).size, 1);
  assert.notEqual(senderOf('2001:db8:1:3::9'), senderOf(same[0]));
  assert.deepEqual(['2001:db8::1', '::1', '1.2.3.4'].map(senderOf), ['2001:db8:0:0', '0:0:0:0', '1.2.3.4']);
});

test('what is too long is not read to its end', async () => {
  const db = localDatabase();
  const long = (path, n) => handle(post(path, `{"span":"all","x":"${'x'.repeat(n)}"}`), db, NOW);
  assert.equal((await long('/board', 40_000)).status, 200);
  assert.deepEqual(await (await long('/board', 60_000)).json(), { error: 'body' });
  assert.deepEqual(await (await long('/ride', 60_000)).json(), { error: 'rider' });
  assert.deepEqual(await (await long('/ride', 1_100_000)).json(), { error: 'body' });
  let read = 0;
  const endless = new ReadableStream({
    pull(c) {
      read += 1;
      c.enqueue(new Uint8Array(10_000));
    },
  });
  assert.deepEqual(await (await handle(new Request('http://x/board', { method: 'POST', body: endless, duplex: 'half' }), db, NOW)).json(), { error: 'body' });
  assert.ok(read < 20, `read ${read} parts`);
});

test('gifts of nothing leave no lines behind, and nobody can pile up small ones', async () => {
  const ask = server();
  const { db } = ask;
  const give = (n, gold) => ask('/gift', { key: KEYS[0], name: [0, 1, 2], hero: 'lance', mark: n.toString(16).padStart(32, '0'), step: 0, gift: { gold, wood: 0, stone: 0, prestige: 0 } });
  const lines = async () => (await db.prepare('SELECT COUNT(*) AS n FROM gifts').bind().first()).n;
  assert.equal((await give(1, 5)).took.gold, 0, 'nothing ridden yet');
  assert.equal(await lines(), 0);
  await ask('/ride', ride(KEYS[0], play(4, 1, 0, 60)));
  assert.equal((await give(2, 5)).took.gold, 5);
  await db.prepare(`WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM c WHERE i < 999)
    INSERT INTO gifts SELECT id, 'x' || i, 0, 0, 0, 0, 0, 1 FROM gifts, c WHERE mark LIKE ?`).bind('%2').run();
  const { took, kingdom } = await give(3, 5);
  assert.deepEqual([took.gold, kingdom.own.gold, await lines()], [0, 5, 1000]);
  assert.equal((await give(2, 5)).took.gold, 5, 'one that was taken is still known');
});

test('nothing a phone hides behind its hops is kept with a top ride', async () => {
  const ask = server();
  const { run } = play(4, 1, 0, 60);
  await ask('/ride', ride(KEYS[0], { run: { ...run, crew: [[0, ['lance'], 'my secret']] } }));
  const { ride: kept } = await ask.db.prepare('SELECT ride FROM jumps').bind().first();
  assert.deepEqual(JSON.parse(kept).crew, [[0, ['lance']]]);
});
