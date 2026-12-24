import { JUMP } from '../data/config.js';

export function chargeFromHold(holdTime, cfg = JUMP) {
  if (!(holdTime > 0)) return 0;
  return Math.min(1, holdTime / cfg.chargeTime);
}

export function hopFromCharge(c, cfg = JUMP) {
  return {
    distance: cfg.Dmin + (cfg.Dmax - cfg.Dmin) * c,
    flightTime: cfg.flightBase + cfg.flightPerCharge * c,
    apex: cfg.apexBase + cfg.apexPerCharge * c,
  };
}

export function chargeForDistance(d, cfg = JUMP) {
  return Math.max(0, Math.min(1, (d - cfg.Dmin) / (cfg.Dmax - cfg.Dmin)));
}

export function arcHeight(s, apex) {
  return 4 * apex * s * (1 - s);
}

// Resolves a landing point against candidate platforms (current first).
// Returns { kind: 'perfect' | 'landed' | 'same' | 'fall', platform, e }.
export function resolveLanding(px, pz, candidates, currentIndex, forgiveness, cfg = JUMP) {
  let best = null;
  let bestD = Infinity;
  for (const p of candidates) {
    const d = Math.hypot(px - p.x, pz - p.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return { kind: 'fall', platform: null, e: Infinity };
  const e = bestD / best.r;
  if (e > 1 + forgiveness) return { kind: 'fall', platform: best, e };
  if (best.index === currentIndex) return { kind: 'same', platform: best, e };
  if (e <= cfg.perfectRadius) return { kind: 'perfect', platform: best, e };
  return { kind: 'landed', platform: best, e };
}
