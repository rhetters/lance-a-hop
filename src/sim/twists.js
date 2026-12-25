// What makes four of the later stages play differently. The hop itself never changes, only the platforms.
// Everything follows from how long the hero has stood on this one, so a quest can be told again from that.
import { TWIST, WORLD, JUMP, QUEST } from '../data/config.js';
import { WORLDS } from '../data/worlds.js';
import { AXES } from './generation.js';
import { hash2, mulberry32 } from './rng.js';

const roll = (seed, n) => mulberry32(hash2(seed ^ 0x51ed270b, n)).next();

// The twist at a platform, or nothing. The first few of a stage are always as they were, to look about.
export function twistAt(p) {
  const { twist } = WORLDS[p.world];
  return twist && p.index % WORLD.platformsPerWorld >= TWIST.calm && p.index !== QUEST.last ? twist : null;
}

export const isThin = (gen, p) => twistAt(p) === 'ice' && roll(gen.seed, p.index) < TWIST.ice.odds;

// How many seconds the hero may stand on a platform. `grace` is what is left of the lead over the crumbling road.
export function limitOf(gen, p, grace) {
  const twist = twistAt(p);
  if (twist === 'sink') return TWIST.sink.time;
  if (twist === 'crumble') return grace;
  return isThin(gen, p) ? TWIST.ice.time : Infinity;
}

// How deep a platform of the Marsh has gone down.
export const sunk = (p, stood) => (twistAt(p) === 'sink' ? TWIST.sink.depth * Math.min(1, stood / TWIST.sink.time) ** 1.5 : 0);

// How a cloud drifts along the hop: `swing` to either side of `mid`, which lies nearer the hero where the hop is long
// already. Never so far that it, or the next one from it, is out of reach, and never two in a row.
function course(gen, n) {
  const still = { swing: 0, mid: 0 };
  const p = gen.get(n);
  if (twistAt(p) !== 'drift' || p.royal || (n > gen.base && gen.get(n - 1).home?.swing)) return still;
  const next = gen.get(n + 1);
  const reach = JUMP.Dmax - TWIST.drift.spare;
  const { far, least } = TWIST.drift;
  // Around a corner the next one is hardly farther off.
  const aside = Math.sqrt(Math.max(0, reach * reach - next.gap * next.gap));
  const out = Math.max(0, Math.min(far, reach - p.gap, next.axis === p.axis ? far : aside));
  const back = Math.max(0, Math.min(2 * far - out, next.axis === p.axis ? reach - next.gap : aside));
  const swing = (out + back) / 2;
  return swing >= least ? { swing, mid: (out - back) / 2 } : still;
}

// Moves a cloud to where it is after the hero has waited so long before it. It holds still during the hop.
export function drift(gen, n, stood) {
  if (n >= QUEST.last) return false;
  const p = gen.get(n);
  if (twistAt(p) !== 'drift') return false;
  p.home ??= { x: p.x, z: p.z, ...course(gen, n) };
  const { swing, mid } = p.home;
  if (!swing) return false;
  // It sets out from its own place.
  const off = mid + swing * Math.sin((stood / TWIST.drift.time) * Math.PI * 2 - Math.asin(mid / swing));
  p.x = p.home.x + AXES[p.axis].x * off;
  p.z = p.home.z + AXES[p.axis].z * off;
  return true;
}
