import { GEN, JUMP, WORLD, ROYAL, PICKUP, QUEST } from '../data/config.js';
import { BRINK, FLAGS, SPACE } from '../data/endless.js';
import { LANDS } from '../data/worlds.js';
import { mulberry32, hash2 } from './rng.js';

export const AXES = [
  { x: 1, z: 0 },
  { x: 0, z: -1 },
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Past the Grail the Heavens go on to the brink, and after it there is only space.
export function worldOf(index) {
  if (index > QUEST.last) return index > BRINK ? SPACE : SPACE - 1;
  return Math.floor(index / WORLD.platformsPerWorld);
}

export function createGenerator(seed) {
  const rng = mulberry32(seed);
  // Trumpeters and pickups draw from their own streams so the layout matches v1 for any seed.
  const royalRng = mulberry32(hash2(seed, 0x6a09e667));
  const flagRng = mulberry32(hash2(seed, 0x3c6ef372));
  const list = [];
  let base = 0;
  let x = 0;
  let z = 0;
  let prev = null;
  let lastAxis = 1;
  let sameRun = 0;
  let nextBreather = rng.int(GEN.breatherEvery[0], GEN.breatherEvery[1]);
  let nextLong = rng.int(GEN.longSpanEvery[0], GEN.longSpanEvery[1]);
  let nextRoyal = ROYAL.minIndex + royalRng.int(0, 3);
  let nextFlag = BRINK + flagRng.int(FLAGS.first[0], FLAGS.first[1]);
  let lastKind = 'start';
  let lastType = -1;
  let typeRun = 0;

  function pickAxis(n) {
    if (n < GEN.softEntryCount) return n % 2 === 1 ? 0 : 1;
    let axis = lastAxis;
    if (sameRun >= GEN.maxSameAxis || rng.chance(GEN.axisSwitchP)) axis = 1 - lastAxis;
    return axis;
  }

  function pickType(n, world) {
    const h = mulberry32(hash2(seed, n * 7 + 3));
    const count = LANDS[world].types.length;
    let t = Math.floor(h.next() * count);
    if (t === lastType && typeRun >= 2) t = (t + 1 + Math.floor(h.next() * (count - 1))) % count;
    typeRun = t === lastType ? typeRun + 1 : 1;
    lastType = t;
    return t;
  }

  // A platform can have a trumpeter only once the next axis is known: the hop in and the hop
  // out must run the same way so the hero passes between the posts both times.
  function settleRoyal(p, nextAxis) {
    const local = p.index % WORLD.platformsPerWorld;
    const eligible = p.index < QUEST.last && p.index >= nextRoyal && p.kind !== 'gate' && p.kind !== 'soft' && p.kind !== 'start'
      && local >= 2 && local <= WORLD.platformsPerWorld - 2 && nextAxis === p.axis;
    if (eligible) {
      p.royal = true;
      p.pickup = false;
      nextRoyal = p.index + royalRng.int(ROYAL.every[0], ROYAL.every[1]);
    }
  }

  function make(n) {
    const world = worldOf(n);
    const nEff = Math.min(n, GEN.plateauIndex);
    const look = mulberry32(hash2(seed, n));
    const visual = {
      tiltX: look.range(-1.8, 1.8) * (Math.PI / 180),
      tiltZ: look.range(-1.8, 1.8) * (Math.PI / 180),
      yaw: look.range(0, Math.PI * 2),
      tone: look.range(0.93, 1.06),
      sizeJitter: look.range(0.985, 1.015),
    };
    const extra = mulberry32(hash2(seed ^ 0x2c1b3c6d, n));
    const pickupRoll = extra.next();
    const pickupAngle = extra.range(0, Math.PI * 2);

    if (n === 0) {
      prev = { index: 0, x: 0, z: 0, r: GEN.softEntryRadius, axis: -1, gap: 0, kind: 'start', world, type: 0, royal: false, pickup: false, pickupAngle, ...visual };
      return prev;
    }

    const axis = pickAxis(n);
    if (prev) settleRoyal(prev, axis);
    let kind = 'normal';
    if (n === BRINK || (n <= QUEST.last && n % WORLD.platformsPerWorld === 0)) kind = 'gate';
    else if (n < GEN.softEntryCount) kind = 'soft';
    else if (n >= nextBreather) kind = 'breather';
    else if (n >= nextLong && lastKind !== 'long') kind = 'long';

    let r;
    let gap;
    const rp = prev.r;
    if (kind === 'soft') {
      r = GEN.softEntryRadius;
      gap = r + rp + rng.range(GEN.softEntryEdgeMin, GEN.softEntryEdgeMax);
    } else if (kind === 'gate') {
      r = GEN.gateRadius;
      gap = r + rp + rng.range(GEN.edgeGapMin, GEN.edgeGapMaxBase);
    } else if (kind === 'breather') {
      r = rng.range(GEN.breatherRadius[0], GEN.breatherRadius[1]);
      gap = r + rp + rng.range(GEN.breatherEdge[0], GEN.breatherEdge[1]);
      nextBreather = n + rng.int(GEN.breatherEvery[0], GEN.breatherEvery[1]);
    } else {
      const jitter = rng.range(GEN.jitterMin, GEN.jitterMax);
      r = clamp(JUMP.R0 * (1 - GEN.shrinkPerPlatform * nEff) * jitter, GEN.rMin, JUMP.R0 * GEN.rMax);
      if (kind === 'long') {
        r = Math.min(Math.max(r * GEN.longSpanTargetScale, 0.9), GEN.longSpanTargetMax);
        gap = JUMP.Dmax * rng.range(GEN.longSpanFrac[0], GEN.longSpanFrac[1]);
        gap = Math.max(gap, r + rp + GEN.edgeGapMin);
        nextLong = n + rng.int(GEN.longSpanEvery[0], GEN.longSpanEvery[1]);
      } else {
        const edgeMax = GEN.edgeGapMaxBase + GEN.edgeGapGrowth * nEff;
        gap = r + rp + rng.range(GEN.edgeGapMin, edgeMax);
        gap = Math.min(gap, GEN.centreGapCap);
      }
    }
    // The last hop of the quest takes a full charge, from the middle of one to the middle of the other.
    if (n === QUEST.last) gap = JUMP.Dmax;
    if (kind !== 'long' && nextLong <= n) nextLong = n + 2;

    sameRun = axis === lastAxis ? sameRun + 1 : 1;
    lastAxis = axis;
    lastKind = kind;
    x += AXES[axis].x * gap;
    z += AXES[axis].z * gap;
    const type = kind === 'gate' ? 0 : pickType(n, world);
    const flag = n >= nextFlag;
    if (flag) nextFlag = n + flagRng.int(FLAGS.every[0], FLAGS.every[1]);
    const pickup = !flag && kind !== 'gate' && n !== QUEST.last && n >= PICKUP.minIndex && pickupRoll < PICKUP.chance;
    prev = { index: n, x, z, r, axis, gap, kind, world, type, royal: false, flag, pickup, pickupAngle, ...visual };
    return prev;
  }

  return {
    seed,
    get(n) {
      // One extra platform is always made so the choice of a trumpeter is final before anyone reads it.
      while (base + list.length <= n + 1) list.push(make(base + list.length));
      if (n < base) throw new Error('platform ' + n + ' was released');
      return list[n - base];
    },
    release(minIndex) {
      while (base < minIndex && list.length > 2) {
        list.shift();
        base += 1;
      }
    },
    get base() {
      return base;
    },
  };
}
