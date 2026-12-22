import { GEN, JUMP, WORLD } from '../config.js';
import { WORLDS } from '../worlds.js';
import { mulberry32, hash2 } from './rng.js';

export const AXES = [
  { x: 1, z: 0 },
  { x: 0, z: -1 },
];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function worldOf(index) {
  return Math.floor(index / WORLD.platformsPerWorld) % WORLD.count;
}

export function createGenerator(seed) {
  const rng = mulberry32(seed);
  const list = [];
  let base = 0;

  let x = 0;
  let z = 0;
  let prev = null;
  let lastAxis = 1;
  let sameRun = 0;
  let nextBreather = rng.int(GEN.breatherEvery[0], GEN.breatherEvery[1]);
  let nextLong = rng.int(GEN.longSpanEvery[0], GEN.longSpanEvery[1]);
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
    const count = WORLDS[world].types.length;
    let t = Math.floor(h.next() * count);
    if (t === lastType && typeRun >= 2) t = (t + 1 + Math.floor(h.next() * (count - 1))) % count;
    typeRun = t === lastType ? typeRun + 1 : 1;
    lastType = t;
    return t;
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

    if (n === 0) {
      prev = { index: 0, x: 0, z: 0, r: GEN.softEntryRadius, axis: -1, gap: 0, kind: 'start', world, type: 0, ...visual };
      return prev;
    }

    const axis = pickAxis(n);
    let kind = 'normal';
    if (n % WORLD.platformsPerWorld === 0) kind = 'gate';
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
    if (kind !== 'long' && nextLong <= n) nextLong = n + 2;

    sameRun = axis === lastAxis ? sameRun + 1 : 1;
    lastAxis = axis;
    lastKind = kind;
    x += AXES[axis].x * gap;
    z += AXES[axis].z * gap;
    const type = kind === 'gate' ? 0 : pickType(n, world);
    prev = { index: n, x, z, r, axis, gap, kind, world, type, ...visual };
    return prev;
  }

  return {
    seed,
    get(n) {
      while (base + list.length <= n) list.push(make(base + list.length));
      if (n < base) throw new Error('platform ' + n + ' was released');
      return list[n - base];
    },
    release(minIndex) {
      while (base < minIndex && list.length > 1) {
        list.shift();
        base += 1;
      }
    },
    get base() {
      return base;
    },
  };
}
