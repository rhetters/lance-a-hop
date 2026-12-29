// Hands out roads for quests, and knows its own again. Nothing is kept of them: each carries the server's signature, with when
// it was made.
import { ROADS } from '../src/data/config.js';

const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
const text = (words) => new TextEncoder().encode(words);
// By database, so that it is read once and not for every road.
const keys = new WeakMap();

async function keyOf(db) {
  if (!keys.has(db)) {
    const find = () => db.prepare('SELECT key FROM secret WHERE one = ?').bind(1).first();
    if (!(await find())) await db.prepare('INSERT OR IGNORE INTO secret (one, key) VALUES (?, ?)').bind(1, hex(crypto.getRandomValues(new Uint8Array(32)))).run();
    keys.set(db, await crypto.subtle.importKey('raw', text((await find()).key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
  }
  return keys.get(db);
}

const signOf = async (db, seed, at) => hex(await crypto.subtle.sign('HMAC', await keyOf(db), text(`${seed} ${at}`))).slice(0, 32);

export const roadOf = async (db, seed, at) => ({ seed, at, sign: await signOf(db, seed, at) });

export const newRoads = (db, count, now) => Promise.all(Array.from(crypto.getRandomValues(new Uint32Array(count)), (seed) => roadOf(db, seed || 1, now)));

// Whether a quest that took this long can have been ridden on a road of the server's, since it was handed out.
export async function isOurRoad(db, { seed, ticket }, seconds, now) {
  if (!Number.isInteger(ticket?.at) || now - ticket.at > ROADS.good || (now - ticket.at) / 1000 < seconds) return false;
  return ticket.sign === (await signOf(db, seed, ticket.at));
}
