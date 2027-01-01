// How often one sender may ask for something in a day, so that nobody alone can fill the database or use up what the plan allows. Only in
// memory, and never written down: Cloudflare starts the server anew now and then and runs more than one, so this is a brake and not a wall.
// Many phones can share one address, so there is room for a few hundred players behind each. A phone that is told no tries again later.
import { dayOf } from './history.js';

const MOST = {
  '/error': 20, '/note': 10, '/name': 200, '/invite': 200, '/race': 200, '/leave': 200, '/badge': 200, '/challenge': 500, '/attest': 500, '/gift': 500,
  // Into a race, each time the line is lost too.
  join: 500,
  '/kingdom': 1000, '/board': 2000, '/ride': 2000,
};
const OTHERWISE = 3000;
// How many senders are remembered, so that the memory stays small.
const SENDERS = 50_000;

// Whoever has one address of the long kind has all that begin with the same four groups.
export function senderOf(address) {
  if (!address.includes(':')) return address;
  const [head, tail] = address.split('::').map((part) => part.split(':').filter(Boolean));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head;
  return groups.slice(0, 4).join(':');
}

const seen = { day: 0, counts: new Map() };

// Without an address it is a test: Cloudflare always says it, and a sender cannot change it.
export function mayAsk(what, address, now) {
  if (!address) return true;
  const day = dayOf(now);
  if (seen.day !== day || seen.counts.size > SENDERS) Object.assign(seen, { day, counts: new Map() });
  const one = `${what} ${senderOf(address)}`;
  const asked = (seen.counts.get(one) || 0) + 1;
  seen.counts.set(one, asked);
  return asked <= (MOST[what] ?? OTHERWISE);
}
