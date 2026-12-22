// Pure, deterministic run simulation: platform generation, jump resolution and scoring.
// No DOM or three.js in here so it can be unit tested under plain Node.
import { CFG } from '../config.js';
import { createRng } from './rng.js';
import { WORLDS } from '../data.js';

export const BOX_TYPES = ['crate', 'hay', 'chest', 'stoneblock', 'tower', 'books', 'cart'];
export const CYL_TYPES = ['barrel', 'stump', 'drum', 'well', 'cake', 'mushroom', 'cheese', 'roundtable', 'pillar'];

export const DIRS = { x: { x: 1, z: 0 }, z: { x: 0, z: -1 } };

export function insidePlatform(p, x, z, slack = 0) {
  const dx = x - p.x, dz = z - p.z;
  if (p.kind === 'box') return Math.abs(dx) <= p.half + slack && Math.abs(dz) <= p.half + slack;
  return Math.hypot(dx, dz) <= p.half + slack;
}

export function createRun({ seed = 1, mats = ['wood'], perks = {} } = {}) {
  const rng = createRng(seed);
  const bonus = { wood: perks.woodBonus || 0, stone: perks.stoneBonus || 0, gold: perks.goldBonus || 0 };
  const archBonus = perks.archBonus || 0;
  const archMult = perks.archMult || 1;
  const platforms = [];
  let nextArchAt = rng.int(CFG.gen.archEvery[0], CFG.gen.archEvery[1]);

  const run = {
    seed, platforms,
    index: 0,                 // platform the knight stands on
    pos: { x: 0, z: 0 },      // knight position (x/z)
    score: 0, streak: 0, maxStreak: 0, hops: 0, perfects: 0, arches: 0,
    gathered: { wood: 0, stone: 0, gold: 0 }, gatheredTotal: 0,
    prestige: 0,
    over: false,
  };

  function makePlatform(i, prev) {
    const isArch = i === nextArchAt;
    if (isArch) nextArchAt = i + rng.int(CFG.gen.archEvery[0], CFG.gen.archEvery[1]);
    const half = isArch ? CFG.gen.archHalf : (i === 0 ? 0.9 : rng.range(CFG.gen.minHalf, CFG.gen.maxHalf));
    const kind = isArch ? 'box' : (i === 0 ? 'cyl' : (rng.chance(0.5) ? 'box' : 'cyl'));
    const type = isArch ? 'arch' : i === 0 ? 'pillar' : rng.pick(kind === 'box' ? BOX_TYPES : CYL_TYPES);
    let x = 0, z = 0, inDir = null;
    if (prev) {
      inDir = prev.outDir;
      const d = DIRS[inDir];
      const dist = prev.half + rng.range(CFG.gen.minGap, CFG.gen.maxGap) + half;
      x = prev.x + d.x * dist;
      z = prev.z + d.z * dist;
    }
    // Arches keep a straight passage: thou enterest and leavest through the open archway.
    const outDir = isArch ? inDir : (rng.chance(0.5) ? 'x' : 'z');
    let pickup = null;
    if (!isArch && i >= CFG.gen.safeStart && rng.chance(CFG.gen.pickupChance)) {
      const mat = rng.pick(mats);
      pickup = { mat, amount: 1 + (bonus[mat] || 0) };
    }
    return {
      i, x, z, half, kind, type, inDir, outDir, arch: isArch, pickup,
      world: Math.floor(i / CFG.worldEvery) % WORLDS.length,
      variant: rng.int(0, 1000),
    };
  }

  function ensure(n) {
    while (platforms.length < n) {
      const prev = platforms[platforms.length - 1] || null;
      platforms.push(makePlatform(platforms.length, prev));
    }
  }
  ensure(6);

  run.current = () => platforms[run.index];
  run.next = () => { ensure(run.index + 6); return platforms[run.index + 1]; };

  /** Charge (seconds) that would land exactly on the next platform's centre. */
  run.idealCharge = () => {
    const n = run.next();
    return Math.hypot(n.x - run.pos.x, n.z - run.pos.z) / CFG.charge.speed;
  };

  /** Resolve a jump for the given charge time. Mutates the run and returns the outcome. */
  run.jump = (chargeSeconds) => {
    if (run.over) return null;
    const c = Math.max(0, Math.min(CFG.charge.maxTime, chargeSeconds));
    const dist = c * CFG.charge.speed;
    const cur = run.current();
    const nxt = run.next();
    let dx = nxt.x - run.pos.x, dz = nxt.z - run.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len; dz /= len;
    const from = { ...run.pos };
    const land = { x: run.pos.x + dx * dist, z: run.pos.z + dz * dist };
    const out = { from, land, dist, dir: { x: dx, z: dz }, target: nxt, type: 'fall',
      perfect: false, gain: 0, streak: 0, pickup: null, prestige: 0, worldChanged: false };

    if (insidePlatform(nxt, land.x, land.z, CFG.landing.forgiveness)) {
      const off = Math.hypot(land.x - nxt.x, land.z - nxt.z);
      const perfect = off <= Math.min(CFG.landing.perfectRadius, nxt.half * 0.4);
      out.type = 'land';
      out.perfect = perfect;
      if (perfect) { run.streak += 1; run.perfects += 1; out.gain = Math.min(20, 2 * run.streak); }
      else { run.streak = 0; out.gain = 1; }
      run.maxStreak = Math.max(run.maxStreak, run.streak);
      out.streak = run.streak;
      run.score += out.gain;
      run.hops += 1;
      out.worldChanged = nxt.world !== cur.world;
      if (nxt.pickup && !nxt.pickup.taken) {
        nxt.pickup.taken = true;
        out.pickup = { ...nxt.pickup };
        run.gathered[nxt.pickup.mat] += nxt.pickup.amount;
        run.gatheredTotal += nxt.pickup.amount;
      }
      if (nxt.arch) {
        run.arches += 1;
        out.prestige = (1 + archBonus) * archMult + (perfect ? 1 : 0);
        run.prestige += out.prestige;
      }
      run.index += 1;
      run.pos = land;
      ensure(run.index + 6);
    } else if (insidePlatform(cur, land.x, land.z, 0)) {
      out.type = 'stay';            // a timid hop that never left home: no points, no harm
      run.pos = land;
    } else {
      out.type = 'fall';
      // Which way do we tumble? Useful for the renderer.
      const along = (land.x - from.x) * dx + (land.z - from.z) * dz;
      const toNext = (nxt.x - from.x) * dx + (nxt.z - from.z) * dz;
      out.fallKind = along < toNext ? 'short' : 'long';
      run.over = true;
      run.pos = land;
    }
    return out;
  };

  return run;
}
