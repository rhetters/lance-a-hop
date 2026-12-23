import { FALL, GEN, JUMP, LIFECYCLE, TICK, ROYAL, PICKUP, QUEST } from '../config.js';
import { createGenerator, worldOf } from './generation.js';
import { chargeFromHold, hopFromCharge, resolveLanding } from './jump.js';
import { applyLanding, createScore } from './scoring.js';
import { fallAt, planDrop, planFall, speedOf } from './tumble.js';
import { isOpen } from '../worlds.js';
import { holeGap, holeLines, isHoled } from './hole.js';
import { gatherFrom, pickupKind } from '../heroes.js';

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
    fall: null,
    // Things standing about that a fallen hero should not lie in. The renderer fills this in.
    solids: () => [],
    score: createScore(),
    gather: gatherFrom([]),
    haul: emptyHaul(),
    started: false,
    events: [],
  };

  const emit = (type, data) => sim.events.push({ type, ...data });

  function platform(n) {
    return sim.gen.get(n);
  }

  function faceNext() {
    // Nothing lies past the Grail, so the hero turns to the one watching.
    if (sim.cur >= QUEST.last) {
      sim.facing.x = -Math.SQRT1_2;
      sim.facing.z = Math.SQRT1_2;
      return;
    }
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

  sim.setGather = function setGather(gather) {
    sim.gather = gather;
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
    sim.fall = null;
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
      const material = pickupKind(sim.gather, p.index);
      const amount = sim.gather[material];
      sim.haul[material] += amount;
      const off = p.r * PICKUP.rimOffset;
      emit('pickup', {
        index: p.index, material, amount,
        x: p.x + Math.cos(p.pickupAngle) * off, z: p.z - Math.sin(p.pickupAngle) * off,
      });
    }
    if (p.royal) {
      const amount = ROYAL.prestige + (kind === 'perfect' ? ROYAL.perfectBonus : 0);
      sim.haul.prestige += amount;
      emit('arch', { index: p.index, amount, perfect: kind === 'perfect' });
    }
  }

  // In the Heavens there is no ground at all between one platform and the next.
  function overAir() {
    return [sim.cur, sim.cur + 1].every((i) => isOpen(platform(i)) && !isHoled(platform(i)));
  }

  function land() {
    const h = sim.hop;
    const lp = sim.landingPoint();
    sim.pos.x = lp.x;
    sim.pos.z = lp.z;
    sim.pos.y = 0;
    const candidates = [platform(sim.cur), platform(sim.cur + 1), platform(sim.cur + 2), platform(sim.cur + 3)]
      .filter((p) => p.index <= QUEST.last);
    const forgiveness = sim.score.rallyLeft > 0 ? JUMP.edgeForgivenessRally : JUMP.edgeForgiveness;
    const res = resolveLanding(lp.x, lp.z, candidates, sim.cur, forgiveness);
    if (res.kind === 'fall') {
      const columns = [];
      for (let i = Math.max(sim.gen.base, sim.cur - 3); i <= sim.cur + 4; i++) columns.push(platform(i));
      const dir = { x: h.dx, z: h.dz };
      const speed = speedOf(h);
      const lines = holeLines(sim.gen, sim.cur - 3, sim.cur + 4);
      const hole = lines.length ? (x, z) => holeGap(lines, x, z) : null;
      let plan;
      if (overAir()) plan = planDrop(lp, dir, res.platform, columns, speed);
      else if (hole && hole(lp.x, lp.z) < -FALL.rim) plan = planDrop(lp, dir, res.platform, columns, speed, hole);
      else plan = planFall(lp, dir, res.platform, columns, sim.solids(), speed, hole);
      sim.fall = { ...plan, start: lp, t: 0, down: false };
      setMode('falling');
      emit('fall', { x: lp.x, z: lp.z, kind: sim.fall.kind, drop: !!sim.fall.drop, hang: sim.fall.hang });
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
    if (sim.cur === QUEST.last) {
      sim.score.total += QUEST.points;
      setMode('grail');
      emit('grail', { index: sim.cur, points: QUEST.points, score: sim.score.total, topStreak: sim.score.topStreak });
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
        f.t += TICK;
        fallAt(f, f.t, sim.pos);
        if (!f.down && f.t >= f.thud) {
          f.down = true;
          if (f.drop) emit('gone');
          else emit('splash', { x: sim.pos.x, z: sim.pos.z, hx: f.head.x, hz: f.head.z, kind: f.kind, world: worldOf(sim.reached) });
        }
        if (f.t >= f.thud + LIFECYCLE.fallRest) results();
        break;
      }
      case 'grail':
        if (sim.modeTime >= QUEST.vigil) {
          setMode('done');
          emit('questEnd');
        }
        break;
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
    if (sim.mode === 'falling') {
      sim.fall.t = sim.fall.thud + LIFECYCLE.fallRest;
      sim.fall.down = true;
      fallAt(sim.fall, sim.fall.t, sim.pos);
      results();
    }
    Object.assign(sim.prev, sim.pos);
  };

  sim.drain = function drain(fn) {
    for (let i = 0; i < sim.events.length; i++) fn(sim.events[i]);
    sim.events.length = 0;
  };

  sim.reset(seed, startIndex);
  return sim;
}
