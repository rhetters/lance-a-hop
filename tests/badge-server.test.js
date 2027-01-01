// The server's side of the Contributor badge (docs/badge.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto as crypto } from 'node:crypto';
import { dayOf } from '../server/history.js';
import { pretendApple } from './apple.js';
import { KEYS, NOW, play, ride, server } from './board-rides.js';

const apple = await pretendApple(NOW);
const NAMES = [[0, 1, 2, 3], [0, 1, 2, 4], [0, 1, 2, 5]];

// `knows` is what Apple answers: a status, or what has changed about the payment since.
function world({ env = apple.env, knows = {} } = {}) {
  const asked = [];
  const outside = {
    env,
    roots: apple.roots,
    async fetch(address, { headers }) {
      asked.push({ address, pass: headers.authorization });
      if (typeof outside.knows === 'number') return new Response('{}', { status: outside.knows });
      const paid = { transactionId: address.split('/').at(-1), environment: address.includes('sandbox') ? 'Sandbox' : 'Production', ...outside.knows };
      return Response.json({ signedTransactionInfo: await apple.payment(paid) });
    },
    knows,
  };
  const ask = server(outside);
  const give = (i, proof, more) => ask('/badge', { key: KEYS[i], name: NAMES[i], hero: 'lance', store: 'apple', gift: 'gift_pie', proof, ...more });
  const badges = async () => (await ask.db.prepare('SELECT id, proof, sandbox FROM badges').bind().all()).results;
  return Object.assign(ask, { asked, outside, give, badges });
}

test('a gift that was paid gives the badge, and Apple is asked just once', async () => {
  const ask = world();
  const proof = await apple.payment();
  assert.deepEqual(await ask.give(0, proof), { status: 200, badge: true });
  assert.deepEqual(await ask.give(0, proof), { status: 200, badge: true });
  assert.equal(ask.asked.length, 1);
  assert.equal(ask.asked[0].address, 'https://api.storekit.apple.com/inApps/v1/transactions/2000000123456789');
  const [row, ...more] = await ask.badges();
  assert.deepEqual([row.sandbox, more.length], [0, 0]);
  assert.ok(!JSON.stringify(row).includes('2000000123456789'));

  const [head, body, signature] = ask.asked[0].pass.replace('Bearer ', '').split('.');
  const read = (part) => JSON.parse(Buffer.from(part, 'base64url'));
  const at = Math.floor(NOW / 1000);
  assert.deepEqual(read(head), { alg: 'ES256', kid: 'TESTKEY123', typ: 'JWT' });
  assert.deepEqual(read(body), { iss: 'issuer', iat: at, exp: at + 300, aud: 'appstoreconnect-v1', bid: 'com.lanceahop.game' });
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, apple.owner.publicKey, Buffer.from(signature, 'base64url'), Buffer.from(`${head}.${body}`)));
});

test('pretend money gives it too, is marked, and only the sandbox is asked', async () => {
  const ask = world();
  assert.equal((await ask.give(0, await apple.payment({ environment: 'Sandbox' }))).badge, true);
  assert.deepEqual(ask.asked.map((a) => new URL(a.address).host), ['api.storekit-sandbox.apple.com']);
  assert.equal((await ask.badges())[0].sandbox, 1);
  const { counts } = await ask.db.prepare('SELECT counts FROM days WHERE day = ?').bind(dayOf(NOW)).first();
  assert.equal(JSON.parse(counts)['badge.sandbox'], 1);
});

test('a forged proof is refused without asking Apple', async () => {
  const ask = world();
  const good = await apple.payment();
  const [head, , signature] = good.split('.');
  const other = Buffer.from(JSON.stringify({ transactionId: '2000000123456780', bundleId: 'com.lanceahop.game', productId: 'gift_pie', environment: 'Production', signedDate: NOW })).toString('base64url');
  const stranger = await pretendApple(NOW);
  // Given out by the right one, but not for payments.
  const wrongKind = await apple.certificate('Other', { key: await apple.keys('P-256'), by: apple.middle, now: NOW });
  const forged = ['x', 'a.b.c', `${head}.${other}.${signature}`, `${head}.${other}.`, await stranger.payment(), await apple.payment({}, wrongKind), await apple.payment({ signedDate: NOW + 9e11 }),
    await apple.payment({ bundleId: 'com.other.game' }), await apple.payment({ productId: 'gift_feast' }), await apple.payment({ revocationDate: NOW }), await apple.payment({ environment: 'Xcode' }), await apple.payment({ transactionId: '1/../2' })];
  for (const proof of forged) assert.deepEqual(await ask.give(0, proof), { status: 400, error: 'proof' });
  for (const more of [{ gift: 'gift_none' }, { store: 'other' }, { proof: 5 }, { proof: '' }]) assert.equal((await ask.give(0, good, more)).error, 'proof');
  assert.equal((await ask.give(0, good, { hero: 'nobody' })).error, 'rider');
  assert.deepEqual([ask.asked.length, (await ask.badges()).length], [0, 0]);
  assert.equal((await ask.db.prepare('SELECT COUNT(*) AS n FROM riders').bind().first()).n, 0);
});

test('money paid back since, or a payment Apple does not know, gives none', async () => {
  for (const knows of [{ revocationDate: NOW }, { productId: 'gift_feast' }, { transactionId: '5' }, 404, 400]) {
    const ask = world({ knows });
    assert.deepEqual(await ask.give(0, await apple.payment()), { status: 400, error: 'proof' });
    assert.equal((await ask.badges()).length, 0);
  }
});

test('if the store cannot be asked the game is told to try later', async () => {
  const proof = await apple.payment();
  for (const knows of [401, 429, 500]) assert.equal((await world({ knows }).give(0, proof)).status, 503);
  for (const env of [undefined, {}, { ...apple.env, APPLE_IAP_KEY: 'nonsense' }]) assert.equal((await world({ env: env ?? {} }).give(0, proof)).status, 503);
  const ask = world();
  assert.equal((await ask.give(0, 'token', { store: 'google' })).status, 503);
  ask.outside.knows = 500;
  await ask.give(0, proof);
  ask.outside.knows = {};
  assert.equal((await ask.give(0, proof)).badge, true);
});

test('one proof is good for one name, until that name is removed', async () => {
  const ask = world();
  const first = await apple.payment();
  await ask.give(0, first);
  // Signed anew by Apple it is still the same gift.
  const anew = await apple.payment({ signedDate: NOW - 500 });
  assert.notEqual(anew, first);
  assert.deepEqual(await ask.give(1, anew), { status: 400, error: 'used' });
  await ask('/leave', { key: KEYS[0] });
  assert.equal((await ask.badges()).length, 0);
  assert.equal((await ask.give(1, anew)).badge, true);
  // A second gift takes the place of the first, which is free again.
  assert.equal((await ask.give(1, await apple.payment({ transactionId: '7' }))).badge, true);
  assert.equal((await ask.badges()).length, 1);
  assert.equal((await ask.give(2, first)).badge, true);
});

test('two that send the same proof at once do not both get it', async () => {
  const ask = world();
  const proof = await apple.payment();
  const answers = await Promise.all([0, 1, 2].map((i) => ask.give(i, proof)));
  assert.deepEqual(answers.map((a) => a.status).sort(), [200, 400, 400]);
  assert.equal((await ask.badges()).length, 1);
});

test('the badge is shown on the boards and to friends, and nothing else of it', async () => {
  const ask = world();
  for (const i of [0, 1]) {
    await ask('/name', { key: KEYS[i], name: NAMES[i], hero: 'lance' });
    await ask('/ride', { ...ride(KEYS[i], play(3 + i, 1, 0, 20)), name: NAMES[i] });
  }
  const { code } = await ask('/invite', { key: KEYS[0], name: NAMES[0], hero: 'lance' });
  await ask('/accept', { key: KEYS[1], name: NAMES[1], hero: 'lance', code });
  await ask.give(0, await apple.payment());
  for (const more of [{ span: 'all' }, { span: 'week' }, { span: 'all', friends: true }]) {
    const { top } = await ask('/board', { key: KEYS[1], ...more });
    assert.deepEqual(top.map((t) => [t.name[3], t.badge]).sort(), [[3, true], [4, undefined]]);
    for (const word of ['"id"', 'proof', 'sandbox', 'point']) assert.ok(!JSON.stringify(top).includes(word), word);
  }
  assert.deepEqual((await ask('/friends', { key: KEYS[1] })).friends.map((f) => f.badge), [true]);
  assert.deepEqual((await ask('/friends', { key: KEYS[0] })).friends.map((f) => f.badge), [undefined]);
});
