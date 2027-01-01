// The server's side of App Attest: which keys it takes in, and which rides it believes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { withProof } from '../src/platform/attest.js';
import { RULES } from '../src/sim/replay.js';
import { checkAttestation } from '../server/attest.js';
import { base64Of, bytesOf } from '../server/certificates.js';
import { dayOf } from '../server/history.js';
import { roadOf } from '../server/roads.js';
import { tidy } from '../server/board.js';
import { pretendApple } from './apple.js';
import { DAY, KEYS, NOW, play, server } from './board-rides.js';

const apple = await pretendApple(NOW);
const NAMES = [[0, 1, 2, 3], [0, 1, 2, 4]];
const counts = async (db) => JSON.parse((await db.prepare('SELECT counts FROM days WHERE day = ?').bind(dayOf(NOW)).first()).counts);
const keysOf = async (db) => (await db.prepare('SELECT key, id, counter FROM attests').bind().all()).results;

async function world() {
  const ask = server({ roots: apple.roots });
  for (const i of [0, 1]) await ask('/name', { key: KEYS[i], name: NAMES[i], hero: 'lance' });
  return ask;
}
async function join(ask, phone, key = KEYS[0]) {
  const { challenge } = await ask('/challenge', { key });
  return ask('/attest', { key, id: phone.id, challenge, attestation: await phone.attest(challenge) });
}
// A quest as the game sends it, before it is signed.
async function questText(ask, seed = 3, key = KEYS[0], name = NAMES[0]) {
  const { run } = play(seed, 1, 0, 10);
  const { at, sign } = await roadOf(ask.db, run.seed, NOW - DAY);
  return JSON.stringify({ key, name, rules: RULES, kind: 'quest', ride: { ...run, ticket: { at, sign } } });
}

test("Apple's own example passes every step", async () => {
  // From Apple's "Attestation Object Validation Guide". It was made with the plain text where our app has its hash.
  const attestation = bytesOf(readFileSync(new URL('./apple-attestation.txt', import.meta.url), 'utf8').trim());
  const given = { id: bytesOf('zgSY9YSD+7TaDXssY6WlOPVS1K3Lmk+pFhlcSWE+ZV0='), attestation, dataHash: new TextEncoder().encode('example_server_challenge'), app: '1234567890.com.example.myapp', now: Date.UTC(2026, 3, 21) };
  const { point, home } = await checkAttestation(given);
  assert.deepEqual([point.length, home], [65, 1]);
  await assert.rejects(checkAttestation({ ...given, app: undefined }), /app/);
  await assert.rejects(checkAttestation({ ...given, now: Date.UTC(2026, 4, 21) }), /certificate/);
  await assert.rejects(checkAttestation({ ...given, dataHash: new TextEncoder().encode('another') }), /nonce/);
  await assert.rejects(checkAttestation({ ...given, root: apple.root.bytes }), /certificate/);
});

test('a real phone is taken in, and its rides are believed', async () => {
  const ask = await world();
  const phone = await apple.phone({ home: 2 });
  assert.equal((await join(ask, phone)).ok, true);
  for (const seed of [3, 4]) {
    const text = await questText(ask, seed);
    const answer = await ask('/ride', withProof(text, await phone.sign(text)));
    assert.equal(answer.status, 200);
    assert.ok(answer.score > 0 && answer.attest === undefined);
  }
  const day = await counts(ask.db);
  assert.deepEqual([day['proof.good'], day['attest.good'], (await keysOf(ask.db))[0].counter], [2, 1, 2]);
});

test('a challenge is good once, for one player and some minutes', async () => {
  const ask = await world();
  const phone = await apple.phone();
  const { challenge } = await ask('/challenge', { key: KEYS[0] });
  const sent = { key: KEYS[0], id: phone.id, challenge, attestation: await phone.attest(challenge) };
  assert.equal((await ask('/attest', { ...sent, key: KEYS[1] })).error, 'challenge');
  assert.equal((await ask('/attest', sent)).ok, true);
  assert.equal((await ask('/attest', sent)).error, 'challenge');
  const late = await ask('/challenge', { key: KEYS[0] });
  assert.equal((await ask('/attest', { ...sent, challenge: late.challenge }, NOW + 3600 * 1000)).error, 'challenge');
  await ask('/challenge', { key: KEYS[0] });
  await tidy(ask.db, NOW + 3600 * 1000);
  assert.equal((await ask.db.prepare('SELECT COUNT(*) AS n FROM challenges').bind().first()).n, 0);
  assert.equal((await ask('/challenge', { key: 'f'.repeat(32) })).error, 'rider');
});

test('a forged or broken vouching is refused, by reason', async () => {
  const ask = await world();
  const stranger = await apple.certificate('Middle', { key: await apple.keys('P-384'), ca: true, now: NOW });
  const noCa = await apple.certificate('Leaf', { key: await apple.keys('P-384'), by: apple.middle, now: NOW });
  const odd = {
    certificate: [{ by: stranger }, { by: noCa }, { dates: { from: NOW - 2000, until: NOW - 1000 } }],
    app: [{ app: 'H23FM98YH6.com.other.game' }],
    counter: [{ counter: 1 }],
    aaguid: [{ aaguid: 'appattestdevelop' }],
    home: [{ home: 3 }],
  };
  for (const [why, list] of Object.entries(odd)) for (const more of list) assert.equal((await join(ask, await apple.phone(more))).error, why, JSON.stringify(Object.keys(more)));
  const phone = await apple.phone();
  const { challenge } = await ask('/challenge', { key: KEYS[0] });
  assert.equal((await ask('/attest', { key: KEYS[0], id: phone.id, challenge, attestation: await phone.attest('another') })).error, 'nonce');
  const other = await ask('/challenge', { key: KEYS[0] });
  assert.equal((await ask('/attest', { key: KEYS[0], id: (await apple.phone()).id, challenge: other.challenge, attestation: await phone.attest(other.challenge) })).error, 'key');
  for (const attestation of ['', '%', base64Of(new Uint8Array(40).fill(0x9f)), base64Of(new Uint8Array(4000).fill(0x81))]) {
    const next = await ask('/challenge', { key: KEYS[0] });
    assert.equal((await ask('/attest', { key: KEYS[0], id: phone.id, challenge: next.challenge, attestation })).error, 'form');
  }
  assert.equal((await keysOf(ask.db)).length, 0);
});

test('one key belongs to one player, and goes with the name', async () => {
  const ask = await world();
  const phone = await apple.phone();
  await join(ask, phone);
  assert.equal((await join(ask, phone, KEYS[1])).error, 'used');
  await ask('/challenge', { key: KEYS[0] });
  await ask('/leave', { key: KEYS[0] });
  assert.deepEqual(await keysOf(ask.db), []);
  assert.equal((await ask.db.prepare('SELECT COUNT(*) AS n FROM challenges').bind().first()).n, 0);
});

test('a ride that is sent again, changed, or signed by another is counted as such, and still taken for now', async () => {
  const ask = await world();
  const phone = await apple.phone();
  await join(ask, phone);
  const text = await questText(ask);
  const sent = withProof(text, await phone.sign(text, 5));
  assert.equal((await ask('/ride', sent)).status, 200);
  assert.equal((await ask('/ride', sent)).error, 'twice');
  assert.equal((await counts(ask.db))['proof.old'], 1);

  const next = await questText(ask, 4);
  const proof = await phone.sign(next);
  // Another ride with the proof, one put behind it, and one with the wrong app.
  const changed = await questText(ask, 5);
  assert.equal((await ask('/ride', withProof(changed, proof))).status, 200);
  const behind = `${withProof(next, await phone.sign(next, 9)).slice(0, -1)},"ride":${JSON.stringify(JSON.parse(await questText(ask, 6)).ride)}}`;
  assert.equal(JSON.parse(behind).ride.seed, 6);
  assert.equal((await ask('/ride', behind)).status, 200);
  for (const broken of [{}, 7, { id: phone.id, assertion: 'AAAA' }, { id: phone.id }]) await ask('/ride', withProof(next, broken));
  const day = await counts(ask.db);
  // The first two of the broken ones name no key at all.
  assert.deepEqual([day['proof.good'], day['proof.wrong'], day['proof.unknown']], [1, 4, 2]);
  assert.equal((await keysOf(ask.db))[0].counter, 5);
});

test('a key the server does not know is asked for anew, whatever comes of the ride', async () => {
  const ask = await world();
  const phone = await apple.phone();
  const text = await questText(ask);
  const taken = await ask('/ride', withProof(text, await phone.sign(text)));
  assert.deepEqual([taken.status, taken.attest], [200, true]);
  const again = await ask('/ride', withProof(text, await phone.sign(text)));
  assert.deepEqual([again.status, again.error, again.attest], [400, 'twice', true]);
  // Also one that is another player's.
  await join(ask, phone, KEYS[1]);
  assert.equal((await ask('/ride', withProof(text, await phone.sign(text)))).attest, true);
});

test('rides without a proof are counted, those from iPhones apart', async () => {
  const ask = await world();
  await ask('/ride', await questText(ask, 3));
  await ask('/ride', await questText(ask, 4), NOW, { origin: 'capacitor://localhost' });
  const day = await counts(ask.db);
  assert.deepEqual([day['proof.none'], day['proof.none.iphone'], day['ride.quest']], [1, 1, 2]);
});
