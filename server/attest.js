// Whether a ride comes from the real app on a real iPhone, by Apple's App Attest. How it works, and the game's side, are in docs/phone-apps.md.
// It follows Apple's guide "Validating apps that connect to your server", as it was on 2027-01-01.
import { ROOTS, base64Of, bytesOf, isSigned, piecesOf, plainSignature, same, sha256, vouched } from './certificates.js';

// Turned to true, a ride without a good proof is turned away. Until then they are only counted. Read docs/phone-apps.md first.
export const MUST_PROVE = false;

const APP = 'H23FM98YH6.com.lanceahop.game';
const MINUTES = 10 * 60 * 1000;
const NONCE = '2a864886f763640802';
const REAL = new TextEncoder().encode('appattest\0\0\0\0\0\0\0');
// Where the app was got: TestFlight or the App Store. Older iPhones do not say.
const FROM = 'apple_validation_category_01';
const HOMES = [2, 4];
const P256 = { name: 'P-256', size: 32 };

const utf8 = (text) => new TextEncoder().encode(text);

// CBOR, a kind of JSON in bytes, as far as Apple uses it. Gives the value and where it ends.
function valueAt(bytes, at, deep = 0) {
  if (deep > 8 || at >= bytes.length) throw new Error('cbor');
  const kind = bytes[at] >> 5;
  let n = bytes[at] & 31;
  at += 1;
  if (n > 27) throw new Error('cbor');
  if (n > 23) {
    const size = 2 ** (n - 24);
    if (at + size > bytes.length) throw new Error('cbor');
    n = 0;
    for (let i = 0; i < size; i++) n = n * 256 + bytes[at++];
  }
  if (kind === 0) return [n, at];
  if (kind === 1) return [-1 - n, at];
  if (kind === 2 || kind === 3) {
    if (at + n > bytes.length) throw new Error('cbor');
    const part = bytes.subarray(at, at + n);
    return [kind === 2 ? part : new TextDecoder().decode(part), at + n];
  }
  if (kind !== 4 && kind !== 5) throw new Error('cbor');
  const list = [];
  for (let i = 0; i < n * (kind - 3); i++) {
    const [value, end] = valueAt(bytes, at, deep + 1);
    list.push(value);
    at = end;
  }
  return [kind === 4 ? list : new Map(list.flatMap((key, i) => (i % 2 ? [] : [[key, list[i + 1]]]))), at];
}
export const readCbor = (bytes) => valueAt(bytes, 0)[0];

const counterOf = (data) => new DataView(data.buffer, data.byteOffset).getUint32(33);

// Undefined if it does not say. Four bytes, the lowest first, in Apple's own example.
function homeOf(data, at) {
  const home = at < data.length ? valueAt(data, at)[0].get(FROM) : undefined;
  return home instanceof Uint8Array ? home[0] : home;
}

// Goes through what Apple says of a new key. Gives its public half and where the app is from, or throws the reason. `dataHash` is what the app gave to Apple to be signed.
export async function checkAttestation({ id, attestation, dataHash, app = APP, root = ROOTS.attest, now }) {
  const must = (fine, why) => {
    if (!fine) throw new Error(why);
  };
  const given = readCbor(attestation);
  const statement = given.get('attStmt');
  const data = given.get('authData');
  const chain = statement.get('x5c');
  must(given.get('fmt') === 'apple-appattest' && chain.length === 2, 'form');
  const { leaf } = await vouched(chain[0], chain[1], root, now);
  // A list, with one thing in it, with the 32 bytes in that.
  const nonce = piecesOf(piecesOf(piecesOf(leaf.extensions[NONCE])[0].body)[0].body)[0].body;
  must(same(nonce, await sha256(data, dataHash)), 'nonce');
  must(leaf.curve?.name === 'P-256' && same(await sha256(leaf.point), id), 'key');
  must(same(data.subarray(0, 32), await sha256(utf8(app))), 'app');
  must(counterOf(data) === 0, 'counter');
  must(same(data.subarray(37, 53), REAL), 'aaguid');
  must(data[53] === 0 && data[54] === 32 && same(data.subarray(55, 87), id), 'key');
  return { point: leaf.point, home: homeOf(data, valueAt(data, 87)[1]) };
}

// A random text for the app to have signed. One to a player, and the next takes its place.
export async function newChallenge(db, id, now) {
  const challenge = base64Of(crypto.getRandomValues(new Uint8Array(24)));
  const given = await db.prepare('INSERT OR REPLACE INTO challenges (id, challenge, until) SELECT id, ?, ? FROM riders WHERE id = ? RETURNING id').bind(challenge, now + MINUTES, id).first();
  return given ? challenge : null;
}

// Takes a new key in. Gives why not, or nothing.
export async function takeKey(db, player, { id, challenge, attestation }, now, root) {
  if (![id, challenge, attestation].every((text) => typeof text === 'string')) return 'form';
  // Whoever takes it out is the only one to have it.
  const had = await db.prepare('DELETE FROM challenges WHERE id = ? AND challenge = ? RETURNING until').bind(player, challenge).first();
  if (!had || had.until < now) return 'challenge';
  let point;
  let home;
  try {
    ({ point, home } = await checkAttestation({ id: bytesOf(id), attestation: bytesOf(attestation), dataHash: await sha256(utf8(challenge)), root, now }));
  } catch (error) {
    return ['certificate', 'nonce', 'key', 'app', 'counter', 'aaguid'].includes(error.message) ? error.message : 'form';
  }
  if (home !== undefined && !HOMES.includes(home)) return 'home';
  const kept = await db.prepare('INSERT INTO attests (key, id, point, counter) SELECT ?, id, ?, 0 FROM riders WHERE id = ? ON CONFLICT DO NOTHING RETURNING key')
    .bind(base64Of(bytesOf(id)), base64Of(point), player).first();
  return kept ? null : 'used';
}

const PROOF = ',"proof":';

// What was signed, and the proof behind it. The proof has to be the last thing there is, or a ride could be put behind a good one.
function takenApart(text) {
  const at = text.lastIndexOf(PROOF);
  const tail = JSON.parse(`{${text.slice(at + 1)}`);
  if (at < 0 || Object.keys(tail).join() !== 'proof') throw new Error('form');
  return { signed: `${text.slice(0, at)}}`, ...tail.proof };
}

// How a ride was signed, in a word: `good`, `none`, `unknown` (the key), `wrong` (the signature, or anything else about it) or `old` (the counter).
export async function checkRide(db, player, body, text, app = APP) {
  if (body.proof === undefined) return 'none';
  try {
    const { signed, id, assertion } = takenApart(text);
    const key = typeof id === 'string' && player && (await db.prepare('SELECT point FROM attests WHERE key = ? AND id = ?').bind(id, player).first());
    if (!key) return 'unknown';
    const given = readCbor(bytesOf(assertion));
    const data = given.get('authenticatorData');
    const nonce = await sha256(data, await sha256(utf8(signed)));
    // The nonce is what was signed, and ECDSA hashes it once more.
    const fine = same(data.subarray(0, 32), await sha256(utf8(app)))
      && (await isSigned({ point: bytesOf(key.point), curve: P256, hash: 'SHA-256', signature: plainSignature(given.get('signature'), 32), signed: nonce }));
    if (!fine) return 'wrong';
    const counter = counterOf(data);
    return (await db.prepare('UPDATE attests SET counter = ? WHERE key = ? AND id = ? AND counter < ? RETURNING key').bind(counter, id, player, counter).first()) ? 'good' : 'old';
  } catch {
    return 'wrong';
  }
}
