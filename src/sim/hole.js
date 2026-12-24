import { FALL, WORLD } from '../data/config.js';
import { WORLDS, isOpen } from '../data/worlds.js';

// Where the floor has fallen in. The drawing and the falls both work from these same lines, so
// what looks like a hole always is one. A world open from end to end has no floor to break.
export function isHoled(p) {
  return isOpen(p) && WORLDS[p.world].open[0][0] > 0;
}

// The break as line segments, platform to platform, each standing for everything within FALL.chasm.
export function holeLines(gen, lo, hi) {
  const out = [];
  for (let i = Math.max(gen.base, lo); i <= hi; i++) {
    const p = gen.get(i);
    if (!isHoled(p)) continue;
    const q = (i + 1) % WORLD.platformsPerWorld ? gen.get(i + 1) : p;
    const r = isHoled(q) ? q : p;
    out.push({ ax: p.x, az: p.z, bx: r.x, bz: r.z });
  }
  return out;
}

// Whether any of a platform's foot hangs over the hole, whose edge wanders by up to 0.4. The ones
// just before and after the broken stretch often do.
export function overHole(gen, p) {
  return isHoled(p) || holeGap(holeLines(gen, p.index - 3, p.index + 3), p.x, p.z) < p.r + 0.4;
}

// How far a spot is outside the hole. Less than nothing is inside it.
export function holeGap(lines, x, z) {
  let best = Infinity;
  for (const s of lines) {
    const dx = s.bx - s.ax;
    const dz = s.bz - s.az;
    const len = dx * dx + dz * dz;
    const u = len ? Math.min(1, Math.max(0, ((x - s.ax) * dx + (z - s.az) * dz) / len)) : 0;
    best = Math.min(best, Math.hypot(x - s.ax - dx * u, z - s.az - dz * u) - FALL.chasm);
  }
  return best;
}
