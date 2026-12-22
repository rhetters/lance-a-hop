import { GEN, JUMP, LIFECYCLE, SCENE, TICK, ROYAL, PICKUP } from '../config.js';
import { createGenerator, worldOf } from './generation.js';
import { chargeFromHold, hopFromCharge, resolveLanding } from './jump.js';
import { applyLanding, createScore } from './scoring.js';
import { HEROES, pickupKind } from '../heroes.js';

const FALL_GRAVITY = 26;

const emptyHaul = () => ({ wood: 0, stone: 0, prestige: 0 });

// Pure simulation. No DOM, no rendering. Advances in fixed ticks and records events
// that the shell drains after each tick.
export function createSimulation(seed, startIndex = 0) {
  const sim = {
    mode: 'idle',
    time: 0,
    gen: null,
    seed: 0,
    cur: 0,
    reached: 0,
    pos: { x: 0, y: 0, z: 0 },
    prev: { x: 0, y: 0, z: 0 },
    facing: { x: 1, z: 0 },
    holdTime: 0,
    charge: 0,
    hop: { sx: 0, sz: 0, dx: 1, dz: 0, D: 0, T: 0, H: 0, t: 0, c: 0 },
    modeTime: 0,
    fall: { vx: 0, vy: 0, vz: 0, splashed: false },
    score: createScore(),
    hero: HEROES[0],
    haul: emptyHaul(),
    started: false,
    events: [],
  };

  const emit = (type, data) => sim.events.push({ type, ...data });

  function platform(n) {
    return sim.gen.get(n);
  }

  function faceNext() {
    const next = platform(sim.cur + 1);
    const dx = next.x - sim.pos.x;
    const dz = next.z - sim.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    sim.facing.x = dx / len;
    sim.facing.z = dz / len;
  }

  function setMode(m) {
    sim.mode = m;
    sim.modeTime = 0;
  }

  sim.setHero = function setHero(hero) {
    sim.hero = hero || HEROES[0];
  };

  sim.reset = function reset(newSeed, start = 0) {
    sim.seed = newSeed >>> 0;
    sim.gen = createGenerator(sim.seed);
    sim.cur = start;
    sim.reached = start;
    const p = platform(start);
    sim.pos.x = p.x;
    sim.pos.y = 0;
    sim.pos.z = p.z;
    Object.assign(sim.prev, sim.pos);
    sim.score = createScore();
    sim.haul = emptyHaul();
    sim.started = false;
    sim.holdTime = 0;
    sim.charge = 0;
    sim.events.length = 0;
    setMode('idle');
    faceNext();
    emit('reset', { index: start });
  };

  // `lead` is simulation time that has elapsed since the last tick when the press
  // happened, so hold time is not quantised to whole ticks.
  sim.pressStart = function pressStart(lead = 0) {
    if (sim.mode !== 'idle') return false;
    sim.holdTime = -lead;
    sim.charge = 0;
    setMode('charging');
    emit('chargeStart');
    return true;
  };

  sim.pressCancel = function pressCancel() {
    if (sim.mode !== 'charging') return;
    sim.holdTime = 0;
    sim.charge = 0;
    setMode('idle');
    emit('chargeCancel');
  };

  sim.pressEnd = function pressEnd(lead = 0) {
    if (sim.mode !== 'charging') return false;
    sim.holdTime += lead;
    const c = chargeFromHold(sim.holdTime);
    const h = hopFromCharge(c);
    faceNext();
    Object.assign(sim.hop, {
      sx: sim.pos.x, sz: sim.pos.z, dx: sim.facing.x, dz: sim.facing.z,
      D: h.distance, T: h.flightTime, H: h.apex, t: 0, c,
    });
    setMode('flying');
    if (!sim.started) {
      sim.started = true;
      emit('runStart');
    }
    emit('release', { charge: c, distance: h.distance, from: sim.cur });
    return true;
  };

  sim.landingPoint = function landingPoint() {
    const h = sim.hop;
    return { x: h.sx + h.dx * h.D, z: h.sz + h.dz * h.D };
  };

  function collect(p, kind) {
    if (kind !== 'perfect' && kind !== 'landed') return;
    if (p.pickup) {
      const material = pickupKind(sim.hero, p.index);
      const amount = sim.hero.haul || 1;
      sim.haul[material] += amount;
      const off = p.r * PICKUP.rimOffset;
      emit('pickup', {
        index: p.index, material, amount,
        x: p.x + Math.cos(p.pickupAngle) * off, z: p.z - Math.sin(p.pickupAngle) * off,
      });
    }
    if (p.royal) {
      const amount = ROYAL.prestige + (kind === 'perfect' ? ROYAL.perfectBonus : 0) + (sim.hero.archBonus || 0);
      sim.haul.prestige += amount;
      emit('arch', { index: p.index, amount, perfect: kind === 'perfect' });
    }
  }

  function land() {
    const h = sim.hop;
    const lp = sim.landingPoint();
    sim.pos.x = lp.x;
    sim.pos.z = lp.z;
    sim.pos.y = 0;
    const candidates = [platform(sim.cur), platform(sim.cur + 1), platform(sim.cur + 2), platform(sim.cur + 3)];
    const forgiveness = sim.score.rallyLeft > 0 ? JUMP.edgeForgivenessRally : JUMP.edgeForgiveness;
    const res = resolveLanding(lp.x, lp.z, candidates, sim.cur, forgiveness);
    if (res.kind === 'fall') {
      const speed = h.D / h.T;
      sim.fall.vx = h.dx * speed * 0.55;
      sim.fall.vz = h.dz * speed * 0.55;
      sim.fall.vy = (-4 * h.H) / h.T * 0.5;
      sim.fall.splashed = false;
      setMode('falling');
      emit('fall', { x: lp.x, z: lp.z, near: res.platform ? res.platform.index : -1 });
      return;
    }
    const prevWorld = worldOf(sim.cur);
    const result = applyLanding(sim.score, res.kind);
    sim.cur = res.platform.index;
    if (sim.cur > sim.reached) sim.reached = sim.cur;
    setMode('landing');
    faceNext();
    sim.gen.release(sim.cur - GEN.behind);
    emit('land', {
      kind: res.kind, points: result.points, index: sim.cur, e: res.e,
      x: lp.x, z: lp.z, streak: sim.score.streak, rally: sim.score.rallyLeft > 0,
    });
    collect(res.platform, res.kind);
    if (result.rallyStarted) emit('rallyStart');
    if (result.rallyEnded) emit('rallyEnd');
    const w = worldOf(sim.cur);
    if (w !== prevWorld) emit('world', { world: w, index: sim.cur });
  }

  function pushOutOfColumns() {
    for (let i = Math.max(sim.gen.base, sim.cur - 1); i <= sim.cur + 3; i++) {
      const p = platform(i);
      const dx = sim.pos.x - p.x;
      const dz = sim.pos.z - p.z;
      const d = Math.hypot(dx, dz);
      const min = p.r + 0.28;
      if (d < min && sim.pos.y < 0.2) {
        const k = d > 1e-6 ? min / d : 1;
        sim.pos.x = p.x + (d > 1e-6 ? dx * k : min);
        sim.pos.z = p.z + (d > 1e-6 ? dz * k : 0);
      }
    }
  }

  function results() {
    setMode('results');
    emit('results', {
      score: sim.score.total, topStreak: sim.score.topStreak, world: worldOf(sim.reached),
      haul: { ...sim.haul },
    });
  }

  sim.step = function step() {
    sim.prev.x = sim.pos.x;
    sim.prev.y = sim.pos.y;
    sim.prev.z = sim.pos.z;
    sim.time += TICK;
    sim.modeTime += TICK;
    switch (sim.mode) {
      case 'charging':
        sim.holdTime += TICK;
        sim.charge = chargeFromHold(sim.holdTime);
        break;
      case 'flying': {
        const h = sim.hop;
        h.t += TICK;
        const s = Math.min(1, h.t / h.T);
        sim.pos.x = h.sx + h.dx * h.D * s;
        sim.pos.z = h.sz + h.dz * h.D * s;
        sim.pos.y = 4 * h.H * s * (1 - s);
        if (s >= 1) land();
        break;
      }
      case 'landing':
        if (sim.modeTime >= JUMP.landingLockout) setMode('idle');
        break;
      case 'falling': {
        const f = sim.fall;
        if (!f.splashed) {
          f.vy -= FALL_GRAVITY * TICK;
          sim.pos.x += f.vx * TICK;
          sim.pos.z += f.vz * TICK;
          sim.pos.y += f.vy * TICK;
          pushOutOfColumns();
          if (sim.pos.y <= SCENE.hazardY) {
            sim.pos.y = SCENE.hazardY;
            f.splashed = true;
            emit('splash', { x: sim.pos.x, z: sim.pos.z, world: worldOf(sim.reached) });
          }
        }
        if (sim.modeTime >= LIFECYCLE.fallDuration) results();
        break;
      }
      default:
        break;
    }
  };

  // Called when the app is backgrounded. Leaves the run in a safe resting state.
  sim.suspend = function suspend() {
    if (sim.mode === 'charging') sim.pressCancel();
    if (sim.mode === 'flying') {
      sim.hop.t = sim.hop.T;
      land();
    }
    if (sim.mode === 'landing') setMode('idle');
    if (sim.mode === 'falling') results();
    Object.assign(sim.prev, sim.pos);
  };

  sim.drain = function drain(fn) {
    for (let i = 0; i < sim.events.length; i++) fn(sim.events[i]);
    sim.events.length = 0;
  };

  sim.reset(seed, startIndex);
  return sim;
}
