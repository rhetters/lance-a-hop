// The Contributor badge: whether the store says that a gift was paid, and whose badge it gives. See docs/badge.md.
import { ROOTS, base64Of, bytesOf, isSigned, sha256, vouched } from './certificates.js';

const APP = 'com.lanceahop.game';
const GIFTS = ['gift_crust', 'gift_pie', 'gift_feast'];
// Apple's App Store Server API, for real money and for pretend money.
const APPLE = { Production: 'https://api.storekit.apple.com', Sandbox: 'https://api.storekit-sandbox.apple.com' };
// What marks the two certificates with which Apple signs payments, among all that it signs.
const SIGNS_PAYMENTS = '2a864886f76364060b01';
const MIDDLE = '2a864886f76364060201';
// The game waits 8 seconds for an answer.
const PATIENCE = 6000;
const LONGEST = 20_000;

// For a question about players `r`: whether they have one.
export const HAS_BADGE = 'EXISTS (SELECT 1 FROM badges b WHERE b.id = r.id) AS badge';

export const isPayment = (store, gift, proof) => ['apple', 'google'].includes(store) && GIFTS.includes(gift) && typeof proof === 'string' && proof.length > 0 && proof.length <= LONGEST;

const utf8 = (text) => new TextEncoder().encode(text);
const fromUrl = (text) => bytesOf(text.replaceAll('-', '+').replaceAll('_', '/'));
const toUrl = (bytes) => base64Of(bytes).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const partOf = (jws, i) => JSON.parse(new TextDecoder().decode(fromUrl(jws.split('.')[i])));

// A payment as signed by Apple, or null if Apple did not sign it. So a made-up one is never asked about.
async function readPayment(jws, root = ROOTS.store) {
  try {
    const { alg, x5c } = partOf(jws, 0);
    const paid = partOf(jws, 1);
    const [head, body, signature] = jws.split('.');
    // The certificates had to be good on the day it was signed: a proof may wait on the phone for long.
    const { leaf, middle } = await vouched(bytesOf(x5c[0]), bytesOf(x5c[1]), root, paid.signedDate);
    const fine = alg === 'ES256' && leaf.curve.name === 'P-256' && leaf.extensions[SIGNS_PAYMENTS] && middle.extensions[MIDDLE]
      && (await isSigned({ ...leaf, hash: 'SHA-256', signature: fromUrl(signature), signed: utf8(`${head}.${body}`) }));
    return fine ? paid : null;
  } catch {
    return null;
  }
}

// Shows Apple that it is us who ask, with the owner's In-App Purchase key.
async function passFor({ APPLE_IAP_KEY, APPLE_IAP_KEY_ID, APPLE_IAP_ISSUER }, now) {
  const key = await crypto.subtle.importKey('pkcs8', bytesOf(APPLE_IAP_KEY.replace(/-----[A-Z ]+-----|\s/g, '')), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const at = Math.floor(now / 1000);
  const words = [
    { alg: 'ES256', kid: APPLE_IAP_KEY_ID.trim(), typ: 'JWT' },
    { iss: APPLE_IAP_ISSUER.trim(), iat: at, exp: at + 300, aud: 'appstoreconnect-v1', bid: APP },
  ].map((part) => toUrl(utf8(JSON.stringify(part)))).join('.');
  return `${words}.${toUrl(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(words))))}`;
}

// What Apple knows of the payment today, also whether it was paid back. Null if it knows none, and throws if it could not be asked.
async function askApple({ transactionId, environment }, { env, fetch: get = fetch }, now) {
  const res = await get(`${APPLE[environment]}/inApps/v1/transactions/${transactionId}`, {
    headers: { authorization: `Bearer ${await passFor(env, now)}` }, signal: AbortSignal.timeout(PATIENCE),
  });
  if (res.status === 400 || res.status === 404) return null;
  if (!res.ok) throw new Error(`Apple said ${res.status}`);
  // It came from Apple's own address, so the signature need not be looked at again.
  return partOf((await res.json()).signedTransactionInfo, 1);
}

// Gives `error` if the proof is no good, `away` if that could not be found out, `fresh` if it gave a badge just now. `begin` begins the player's line.
export async function takeProof(db, id, { store, gift, proof }, now, outside, begin) {
  // Comes with the Android app.
  if (store === 'google') return { away: 'store' };
  const isOurs = (paid) => paid?.bundleId === APP && paid.productId === gift && !paid.revocationDate && Object.hasOwn(APPLE, paid.environment) && /^\d{1,40}$/.test(paid.transactionId);
  const paid = await readPayment(proof, outside.roots?.store);
  if (!isOurs(paid)) return { error: 'proof' };
  const mark = base64Of(await sha256(utf8(`apple ${paid.transactionId}`)));
  const has = await db.prepare('SELECT id FROM badges WHERE proof = ?').bind(mark).first();
  if (has) return has.id === id ? {} : { error: 'used' };
  const { env } = outside;
  if (!env?.APPLE_IAP_KEY || !env.APPLE_IAP_KEY_ID || !env.APPLE_IAP_ISSUER) return { away: 'store' };
  let known;
  try {
    known = await askApple(paid, outside, now);
  } catch (error) {
    console.error('The badge:', error.message);
    return { away: 'store' };
  }
  if (!isOurs(known) || known.transactionId !== paid.transactionId) return { error: 'proof' };
  if (!(await begin())) return { error: 'taken' };
  // In one go, or two could take it at once. A player's new proof takes the place of the old one.
  const sandbox = known.environment === 'Sandbox' ? 1 : 0;
  const took = await db.prepare('INSERT OR REPLACE INTO badges (id, proof, sandbox) SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM badges WHERE proof = ? AND id != ?) RETURNING id')
    .bind(id, mark, sandbox, mark, id).first();
  return took ? { fresh: true, sandbox } : { error: 'used' };
}
