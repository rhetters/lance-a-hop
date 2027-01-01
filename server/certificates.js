// Apple's certificates: whether one was given out, step by step, by Apple itself. For App Attest (attest.js) and for gifts (badge.js).
// Cloudflare can check a signature but cannot read a certificate, so that is done here, as far as these need it.

export const bytesOf = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
export const base64Of = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
export const same = (a, b) => a.length === b.length && a.every((n, i) => n === b[i]);
export const sha256 = async (...parts) => new Uint8Array(await crypto.subtle.digest('SHA-256', joined(...parts)));
export function joined(...parts) {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

// Both from https://www.apple.com/certificateauthority/ on 2027-01-01. Their SHA-256 fingerprints begin with 1C:B9:82:3B and 63:34:3A:BF.
export const ROOTS = {
  attest: bytesOf('MIICITCCAaegAwIBAgIQC/O+DvHN0uD7jG5yH2IXmDAKBggqhkjOPQQDAzBSMSYwJAYDVQQDDB1BcHBsZSBBcHAgQXR0ZXN0YXRpb24gUm9vdCBDQTETMBEGA1UECgwKQXBwbGUgSW5jLjETMBEGA1UECAwKQ2FsaWZvcm5pYTAeFw0yMDAzMTgxODMyNTNaFw00NTAzMTUwMDAwMDBaMFIxJjAkBgNVBAMMHUFwcGxlIEFwcCBBdHRlc3RhdGlvbiBSb290IENBMRMwEQYDVQQKDApBcHBsZSBJbmMuMRMwEQYDVQQIDApDYWxpZm9ybmlhMHYwEAYHKoZIzj0CAQYFK4EEACIDYgAERTHhmLW07ATaFQIEVwTtT4dyctdhNbJhFs/Ii2FdCgAHGbpphY3+d8qjuDngIN3WVhQUBHAoMeQ/cLiP1sOUtgjqK9auYen1mMEvRq9Sk3Jm5X8U62H+xTD3FE9TgS41o0IwQDAPBgNVHRMBAf8EBTADAQH/MB0GA1UdDgQWBBSskRBTM72+aEH/pwyp5frq5eWKoTAOBgNVHQ8BAf8EBAMCAQYwCgYIKoZIzj0EAwMDaAAwZQIwQgFGnByvsiVbpTKwSga0kP0e8EeDS4+sQmTvb7vn53O5+FRXgeLhpJ06ysC5PrOyAjEAp5U4xDgEgllF7En3VcE3iexZZtKeYnpqtijVoyFraWVIyd/dganmrduC1bmTBGwD'),
  store: bytesOf('MIICQzCCAcmgAwIBAgIILcX8iNLFS5UwCgYIKoZIzj0EAwMwZzEbMBkGA1UEAwwSQXBwbGUgUm9vdCBDQSAtIEczMSYwJAYDVQQLDB1BcHBsZSBDZXJ0aWZpY2F0aW9uIEF1dGhvcml0eTETMBEGA1UECgwKQXBwbGUgSW5jLjELMAkGA1UEBhMCVVMwHhcNMTQwNDMwMTgxOTA2WhcNMzkwNDMwMTgxOTA2WjBnMRswGQYDVQQDDBJBcHBsZSBSb290IENBIC0gRzMxJjAkBgNVBAsMHUFwcGxlIENlcnRpZmljYXRpb24gQXV0aG9yaXR5MRMwEQYDVQQKDApBcHBsZSBJbmMuMQswCQYDVQQGEwJVUzB2MBAGByqGSM49AgEGBSuBBAAiA2IABJjpLz1AcqTtkyJygRMc3RCV8cWjTnHcFBbZDuWmBSp3ZHtfTjjTuxxEtX/1H7YyYl3J6YRbTzBPEVoA/VhYDKX1DyxNB0cTddqXl5dvMVztK517IDvYuVTZXpmkOlEKMaNCMEAwHQYDVR0OBBYEFLuw3qFYM4iapIqZ3r6966/ayySrMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMAoGCCqGSM49BAMDA2gAMGUCMQCD6cHEFl4aXTQY2e3v9GwOAEZLuN+yRhHFD/3meoyhpmvOwgPUnPWTxnS4at+qIxUCMG1mihDK1A3UT82NQz60imOlM27jbdoXt2QfyFMm+YhidDkLF1vLUagM6BgD56KyKA=='),
};

// One piece of DER, the way certificates are written: its tag, what is in it, and all of it with the tag.
function piece(bytes, at = 0) {
  const tag = bytes[at];
  let size = bytes[at + 1];
  let from = at + 2;
  if (size > 127) {
    const more = size - 128;
    if (more < 1 || more > 3) throw new Error('der');
    size = 0;
    for (let i = 0; i < more; i++) size = size * 256 + bytes[from++];
  }
  const end = from + size;
  if (!(end <= bytes.length)) throw new Error('der');
  return { tag, body: bytes.subarray(from, end), whole: bytes.subarray(at, end), end };
}

export function piecesOf(bytes) {
  const list = [];
  for (let at = 0; at < bytes.length; at = list.at(-1).end) list.push(piece(bytes, at));
  return list;
}

const hexOf = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
// The names of things in certificates, as they stand there.
const HASHES = { '2a8648ce3d040302': 'SHA-256', '2a8648ce3d040303': 'SHA-384' };
const CURVES = { '2a8648ce3d030107': { name: 'P-256', size: 32 }, '2b81040022': { name: 'P-384', size: 48 } };
const IS_CA = '551d13';

// Two forms of time: 261231235959Z and 20501231235959Z. Those with two figures for the year go up to 2049.
function timeOf({ tag, body }) {
  const text = String.fromCharCode(...body);
  const full = tag === 0x17 ? (text < '5' ? '20' : '19') + text : text;
  const [, y, mo, d, h, mi, s] = full.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)Z$/) || [];
  return Date.UTC(y, mo - 1, d, h, mi, s);
}

export function readCertificate(bytes) {
  const [signed, how, signature] = piecesOf(piece(bytes).body);
  const parts = piecesOf(signed.body);
  // The version stands first and may be missing.
  const [, , issuer, dates, subject, key] = parts[0].tag === 0xa0 ? parts.slice(1) : parts;
  const [algorithm, point] = piecesOf(key.body);
  const extensions = {};
  const list = parts.find((p) => p.tag === 0xa3);
  for (const one of list ? piecesOf(piece(list.body).body) : []) {
    const inside = piecesOf(one.body);
    extensions[hexOf(inside[0].body)] = inside.at(-1).body;
  }
  const [from, until] = piecesOf(dates.body).map(timeOf);
  return {
    signed: signed.whole,
    hash: HASHES[hexOf(piecesOf(how.body)[0].body)],
    signature: signature.body.subarray(1),
    issuer: issuer.whole,
    subject: subject.whole,
    from,
    until,
    curve: CURVES[hexOf(piecesOf(algorithm.body)[1].body)],
    point: point.body.subarray(1),
    extensions,
    ca: !!extensions[IS_CA] && piecesOf(piece(extensions[IS_CA]).body)[0]?.tag === 1,
  };
}

// A signature of two numbers in DER, as the two behind one another, each as long as `size`.
export function plainSignature(der, size) {
  const numbers = piecesOf(piece(der).body).map(({ body }) => {
    const n = body.subarray(body.findIndex((b) => b !== 0));
    if (n.length > size) throw new Error('signature');
    return joined(new Uint8Array(size - n.length), n);
  });
  if (numbers.length !== 2) throw new Error('signature');
  return joined(...numbers);
}

export async function isSigned({ point, curve, hash, signature, signed }) {
  const key = await crypto.subtle.importKey('raw', point, { name: 'ECDSA', namedCurve: curve.name }, false, ['verify']);
  return crypto.subtle.verify({ name: 'ECDSA', hash }, key, signature, signed);
}

// Reads `leaf` and `middle`, and gives the first if the second vouches for it, `root` for the second, and both were good at `time`. Throws otherwise.
export async function vouched(leaf, middle, root, time) {
  const chain = [leaf, middle, root].map(readCertificate);
  for (let i = 0; i < 2; i++) {
    const [one, above] = [chain[i], chain[i + 1]];
    const fine = above.ca && same(one.issuer, above.subject) && one.from <= time && time <= one.until && one.hash && above.curve
      && (await isSigned({ ...above, hash: one.hash, signature: plainSignature(one.signature, above.curve.size), signed: one.signed }));
    if (!fine) throw new Error('certificate');
  }
  return { leaf: chain[0], middle: chain[1] };
}
