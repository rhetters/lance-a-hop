// Who is asking, and whose friends they are. For the leaderboard and the races.
import { HEROES } from '../src/data/heroes.js';

// The key is a secret of the player's own device. What is kept is only its hash.
export async function idOf(key) {
  if (typeof key !== 'string' || !/^[0-9a-f]{32}$/.test(key)) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const isHero = (id) => HEROES.some((h) => h.id === id);

// Without letters and figures that look like others. A guess at one is of no use to anybody: there are 700 million.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ2345679';
export const isCode = (code) => typeof code === 'string' && code.length === 6 && [...code].every((c) => LETTERS.includes(c));
export const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => LETTERS[n % LETTERS.length]).join('');

export const friendsOf = async (db, id) => (await db.prepare('SELECT friend FROM friends WHERE id = ?').bind(id).all()).results.map((f) => f.friend);
