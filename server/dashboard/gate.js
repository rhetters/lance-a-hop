// Who may see the dashboard. Cloudflare Access asks for the sign-in before anything gets here, and sends its signed word along. That word is
// checked again, so that a slip in the settings over there opens nothing: without a right one, or without the secrets, there is only a 404.
const KEYS_FOR = 3600 * 1000;
// Clocks may differ by this many seconds.
const SLACK = 60;
let known = { team: null, at: 0, keys: [] };

const bytesOf = (text) => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const partOf = (text) => JSON.parse(new TextDecoder().decode(bytesOf(text)));

async function keyOf(team, kid, now, get) {
  const find = () => known.team === team && known.keys.find((key) => key.kid === kid);
  // Cloudflare changes its keys now and then, so an unknown one is asked for, but not more than once a minute.
  const old = now - known.at;
  if (known.team !== team || old > KEYS_FOR || (!find() && old > 60_000)) {
    const answer = await get(`https://${team}/cdn-cgi/access/certs`);
    if (!answer.ok) return null;
    known = { team, at: now, keys: (await answer.json()).keys };
  }
  return find() || null;
}

// `TEAM` is as in name.cloudflareaccess.com, `AUDIENCE` the mark of the application there, `OWNER` the address he signs in with.
export async function isOwner(request, { TEAM, AUDIENCE, OWNER }, now = Date.now(), get = fetch) {
  const word = request.headers.get('cf-access-jwt-assertion');
  if (!TEAM || !AUDIENCE || !OWNER || !word) return false;
  try {
    const [head, body, sign, more] = word.split('.');
    const { alg, kid } = partOf(head);
    if (alg !== 'RS256' || !kid || more !== undefined) return false;
    const jwk = await keyOf(TEAM, kid, now, get);
    if (!jwk) return false;
    const how = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, how, false, ['verify']);
    if (!(await crypto.subtle.verify(how, key, bytesOf(sign), new TextEncoder().encode(`${head}.${body}`)))) return false;
    const { aud, iss, exp, nbf, email } = partOf(body);
    const at = now / 1000;
    return [aud].flat().includes(AUDIENCE) && iss === `https://${TEAM}` && exp > at - SLACK && !(nbf > at + SLACK)
      && typeof email === 'string' && email.toLowerCase() === OWNER.trim().toLowerCase();
  } catch {
    return false;
  }
}
