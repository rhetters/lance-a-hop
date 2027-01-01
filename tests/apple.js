// A pretend Apple for the tests of the server: it gives out certificates, iPhones sign with it, and it answers about payments.
import { webcrypto as crypto } from 'node:crypto';
import { base64Of, joined, sha256 } from '../server/certificates.js';

const utf8 = (text) => new TextEncoder().encode(text);
const hex = (text) => Uint8Array.from(text.match(/../g), (b) => parseInt(b, 16));
export const base64 = base64Of;
const url = (bytes) => Buffer.from(bytes).toString('base64url');

// DER
function der(tag, ...parts) {
  const body = joined(...parts);
  const n = body.length;
  return joined(Uint8Array.from(n < 128 ? [tag, n] : n < 256 ? [tag, 129, n] : [tag, 130, n >> 8, n & 255]), body);
}
const list = (...parts) => der(0x30, ...parts);
const oid = (text) => der(6, hex(text));
const number = (bytes) => {
  const at = bytes.findIndex((b) => b);
  const n = bytes.subarray(at);
  return der(2, n[0] > 127 ? joined(Uint8Array.of(0), n) : n);
};
const slip = (plain) => list(number(plain.subarray(0, plain.length / 2)), number(plain.subarray(plain.length / 2)));
const day = (time) => der(0x17, utf8(`${new Date(time).toISOString().replace(/[-:T]|\.\d+/g, '').slice(2)}`));

const keys = (namedCurve) => crypto.subtle.generateKey({ name: 'ECDSA', namedCurve }, true, ['sign', 'verify']);
const sign = async (key, hash, bytes) => new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash }, key.privateKey, bytes));
const YEAR = 365 * 24 * 3600 * 1000;

// `by` is who signs it, or nobody for a root.
async function certificate(name, { key, by, ca = false, now, from = now - 1000, until = now + YEAR, extensions = [] }) {
  const sha = list(oid('2a8648ce3d040303'));
  const called = (who) => list(der(0x31, list(oid('550403'), der(0x0c, utf8(who)))));
  const spki = new Uint8Array(await crypto.subtle.exportKey('spki', key.publicKey));
  const more = [...(ca ? [['551d13', list(der(1, Uint8Array.of(255)))]] : []), ...extensions];
  const signed = list(der(0xa0, der(2, Uint8Array.of(2))), der(2, Uint8Array.of(7)), sha, called(by?.name ?? name), list(day(from), day(until)), called(name), spki,
    ...(more.length ? [der(0xa3, list(...more.map(([id, value]) => list(oid(id), der(4, value)))))] : []));
  return { name, key, bytes: list(signed, sha, der(3, Uint8Array.of(0), slip(await sign((by ?? { key }).key, 'SHA-384', signed)))) };
}

// CBOR
function cbor(value) {
  const head = (kind, n) => Uint8Array.from(n < 24 ? [kind * 32 + n] : n < 256 ? [kind * 32 + 24, n] : [kind * 32 + 25, n >> 8, n & 255]);
  if (typeof value === 'number') return value < 0 ? head(1, -1 - value) : head(0, value);
  if (typeof value === 'string') return joined(head(3, value.length), utf8(value));
  if (value instanceof Uint8Array) return joined(head(2, value.length), value);
  if (Array.isArray(value)) return joined(head(4, value.length), ...value.map(cbor));
  return joined(head(5, value.size), ...[...value].flatMap(([k, v]) => [cbor(k), cbor(v)]));
}

export async function pretendApple(now) {
  const root = await certificate('Root', { key: await keys('P-384'), ca: true, now });
  const middle = await certificate('Middle', { key: await keys('P-384'), by: root, ca: true, now, extensions: [['2a864886f76364060201', Uint8Array.of(5, 0)]] });
  const till = await certificate('Till', { key: await keys('P-256'), by: middle, now, extensions: [['2a864886f76364060b01', Uint8Array.of(5, 0)]] });

  // An iPhone with a key of its own. `odd` is what is wrong with what Apple says of it.
  async function phone(odd = {}) {
    const key = await keys('P-256');
    const point = new Uint8Array(await crypto.subtle.exportKey('raw', key.publicKey));
    const id = await sha256(point);
    const data = async (counter, more = new Uint8Array()) => joined(await sha256(utf8(odd.app ?? 'H23FM98YH6.com.lanceahop.game')), Uint8Array.of(64, 0, 0, counter >> 8, counter & 255), more);
    let signed = odd.signed ?? 0;
    return {
      id: base64(id),
      async attest(challenge) {
        const cose = new Map([[1, 2], [3, -7], [-1, 1], [-2, point.subarray(1, 33)], [-3, point.subarray(33)]]);
        const home = odd.home === undefined ? new Uint8Array() : cbor(new Map([['apple_validation_category_01', Uint8Array.of(odd.home, 0, 0, 0)]]));
        const authData = await data(odd.counter ?? 0, joined(utf8(odd.aaguid ?? 'appattest\0\0\0\0\0\0\0'), Uint8Array.of(0, 32), id, cbor(cose), home));
        const nonce = await sha256(authData, await sha256(utf8(challenge)));
        const leaf = await certificate('Phone', { key, by: odd.by ?? middle, now, ...odd.dates, extensions: [['2a864886f763640802', list(der(0xa1, der(4, nonce)))]] });
        return base64(cbor(new Map([['fmt', 'apple-appattest'], ['attStmt', new Map([['x5c', [leaf.bytes, (odd.by ?? middle).bytes]], ['receipt', new Uint8Array(3000)]])], ['authData', authData]])));
      },
      async sign(text, counter = ++signed) {
        const authenticatorData = await data(counter);
        const nonce = await sha256(authenticatorData, await sha256(utf8(text)));
        return { id: base64(id), assertion: base64(cbor(new Map([['signature', slip(await sign(key, 'SHA-256', nonce))], ['authenticatorData', authenticatorData]]))) };
      },
    };
  }

  // A payment as the phone's store hands it out.
  async function payment(more = {}, by = till) {
    const paid = { transactionId: '2000000123456789', bundleId: 'com.lanceahop.game', productId: 'gift_pie', environment: 'Production', signedDate: now, ...more };
    const text = `${url(utf8(JSON.stringify({ alg: 'ES256', x5c: [by, middle, root].map((c) => base64(c.bytes)) })))}.${url(utf8(JSON.stringify(paid)))}`;
    return `${text}.${url(await sign(by.key, 'SHA-256', utf8(text)))}`;
  }

  const owner = await keys('P-256');
  const pem = base64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', owner.privateKey))).replace(/.{64}/g, '$&\n');
  const env = { APPLE_IAP_KEY: `-----BEGIN PRIVATE KEY-----\n${pem}\n-----END PRIVATE KEY-----\r\n`, APPLE_IAP_KEY_ID: 'TESTKEY123', APPLE_IAP_ISSUER: 'issuer' };
  return { root, middle, phone, payment, certificate, keys, env, owner, roots: { attest: root.bytes, store: root.bytes } };
}
