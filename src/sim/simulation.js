import { FALL, GEN, JUMP, LIFECYCLE, RELAY, CONTINUE, TICK, ROYAL, PICKUP, QUEST, TWIST } from '../data/config.js';
import { createGenerator, worldOf } from './generation.js';
import { arcHeight, chargeFromHold, hopFromCharge, resolveLanding } from './jump.js';
import { applyLanding, breakStreak, createScore } from './scoring.js';
import { fallAt, planDrop, planFall, speedOf } from './tumble.js';
import { isOpen } from '../data/worlds.js';
import { holeGap, holeLines, isHoled } from './hole.js';
import { drift, limitOf, sunk, twistAt } from './twists.js';
import { gatherFrom, pickupKind } from '../data/heroes.js';

// The hero is falling or lies fallen.
export const isDown = (sim) => ['falling', 'asking', 'results'].includes(sim.mode);

const emptyHaul = () => ({ wood: 0, stone: 0, prestige: 0 });

// Pure simulation. No DOM, no rendering. Advances in fixed ticks and records events
// that the shell drains after each tick.
export function createSimulation(seed, startIndex = 0) {
  const sim = {
    mode: 'idle',
    time: 0,
    gen: null,
    seed: 0,
    // Where the quest began: 0, or farther along by coach.
    start: 0,
    // Whether the road goes on past the Grail, and the last platform there is.
    endless: false,
    last: QUEST.last,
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
    // How far into a river a spot is, less than nothing on dry land. Nothing where there is no river.
    river: () => null,
    // How far out past the last of the ground a spot is. Less than nothing is still over it.
    sky: () => -Infinity,
    score: createScore(),
    gather: gatherFrom([]),
    haul: emptyHaul(),
    // How many ride out together, and which of them is on the road now.
    party: 1,
    rider: 0,
    // How many of the continues are free, and how many have been used.
    free: 0,
    continued: 0,
    started: false,
    // How long each hop of this run was held, in seconds. The whole run can be told again from these.
    // -1 is a platform that gave way before the hop.
    holds: [],
    // And how many ticks the hero had stood there by then.
    waits: [],
    // Ticks on this platform so far.
    ticks: 0,
    // How many quarters of the time it holds have been told of.
    strain: 0,
    // How many seconds the hero is ahead of the crumbling road, counted on landing.
    grace: TWIST.crumble.most,
    events: [],
  };

  const emit = (type, data) => sim.events.push({ type, ...data });

  function platform(n) {
    return sim.gen.get(n);
  }

  function faceNext() {
    // Nothing lies past the Grail, so the hero turns to the one watching.
    if (sim.cur >= sim.last) {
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

  sim.setParty = function setParty(count) {
    sim.party = count;
  };

  sim.setFree = function setFree(count) {
    sim.free = count;
  };

  const stood = () => sim.ticks * TICK;

  // How many seconds are left before this platform gives way.
  sim.timeLeft = () => limitOf(sim.gen, platform(sim.cur), sim.grace) - stood();

  sim.sunk = () => sunk(platform(sim.cur), stood());

  function sway() {
    if (drift(sim.gen, sim.cur + 1, stood())) faceNext();
  }

  // As if the hero had stood here so long. For telling a quest again.
  sim.waitFor = function waitFor(ticks) {
    sim.ticks = ticks;
    sway();
  };

  // The time on this platform is up. True if it was.
  sim.giveWay = function giveWay() {
    if (sim.timeLeft() > 0) return false;
    sim.holds.push(-1);
    sim.waits.push(sim.ticks);
    sim.holdTime = 0;
    sim.charge = 0;
    const how = twistAt(platform(sim.cur));
    const at = { x: sim.pos.x, z: sim.pos.z };
    const dir = { ...sim.facing };
    emit('gaveWay', { index: sim.cur, how });
    if (how === 'sink') {
      const plan = { kind: 'face', from: at, to: at, face: dir, head: dir, hang: 0, thud: 0.12, top: -sim.sunk(), wet: true };
      sim.fall = { ...plan, start: at, t: 0, down: false, rest: LIFECYCLE.sinkRest };
      sim.pos.y = plan.top;
      sim.prev.y = plan.top;
      startFall(at);
    } else fallAtSpot(at, dir, null, { down: 1, along: 0.8 }, sim.cur);
    return true;
  };

  sim.reset = function reset(newSeed, start = 0, endless = false) {
    sim.seed = newSeed >>> 0;
    sim.gen = createGenerator(sim.seed);
    sim.start = start;
    sim.endless = endless;
    sim.last = endless ? Infinity : QUEST.last;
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
    sim.rider = 0;
    sim.continued = 0;
    sim.started = false;
    sim.holds = [];
    sim.waits = [];
    sim.ticks = 0;
    sim.strain = 0;
    sim.grace = TWIST.crumble.most;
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
    sim.holds.push(sim.holdTime);
    sim.waits.push(sim.ticks);
    const c = chargeFromHold(sim.holdTime);
    const h = hopFromCharge(c);
    sway();
    faceNext();
    Object.assign(sim.hop, {
      sx: sim.pos.x, sz: sim.pos.z, dx: sim.facing.x, dz: sim.facing.z,
      D: h.distance, T: h.flightTime, H: h.apex, t: 0, c, low: -sim.sunk(),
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
    const material = p.pickup ? pickupKind(sim.gather, p.index) : null;
    if (material) {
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
    if (p.flag) {
      sim.haul.prestige += ROYAL.prestige;
      emit('flag', { index: p.index, amount: ROYAL.prestige });
    }
  }

  // In the Heavens there is no ground at all between one platform and the next.
  function overAir() {
    return [sim.cur, sim.cur + 1].every((i) => isOpen(platform(i)) && !isHoled(platform(i)));
  }

  // Lands on one kind of ground and stays off the other. Only a hero wholly over water goes under.
  function planGround(lp, dir, target, columns, hole) {
    const { river, sky } = sim;
    const wet = river(lp.x, lp.z);
    const side = Math.sign(wet);
    const brink = sky(lp.x, lp.z) > -6 ? (x, z) => -sky(x, z) : null;
    const keepOut = wet === null ? hole || brink : (x, z) => river(x, z) * side;
    const plan = planFall(lp, dir, target, columns, sim.solids(), keepOut);
    const along = [0, 0.5, 1].map((u) => river(plan.to.x + plan.head.x * FALL.length * u, plan.to.z + plan.head.z * FALL.length * u));
    return { ...plan, wet: along.every((w) => w !== null && w > 0) };
  }

  // Works out how a hero comes down who is not on a platform. `gone` is one that has just given way.
  function fallAtSpot(lp, dir, target, speed, gone = -1) {
    const columns = [];
    for (let i = Math.max(sim.gen.base, sim.cur - 3); i <= sim.cur + 4; i++) if (i !== gone) columns.push(platform(i));
    const lines = holeLines(sim.gen, sim.cur - 3, sim.cur + 4);
    const hole = lines.length ? (x, z) => holeGap(lines, x, z) : null;
    let plan;
    if (overAir() || sim.sky(lp.x, lp.z) > FALL.rim) plan = planDrop(lp, dir, target, columns, speed);
    else if (hole && hole(lp.x, lp.z) < -FALL.rim) plan = planDrop(lp, dir, target, columns, speed, hole);
    else plan = planGround(lp, dir, target, columns, hole);
    sim.fall = { ...plan, start: lp, t: 0, down: false, rest: plan.wet ? LIFECYCLE.sinkRest : LIFECYCLE.fallRest };
    startFall(lp);
  }

  function startFall(lp) {
    setMode('falling');
    emit('fall', { x: lp.x, z: lp.z, kind: sim.fall.kind, drop: !!sim.fall.drop, hang: sim.fall.hang });
  }

  function land() {
    const h = sim.hop;
    const lp = sim.landingPoint();
    sim.pos.x = lp.x;
    sim.pos.z = lp.z;
    sim.pos.y = 0;
    const candidates = [platform(sim.cur), platform(sim.cur + 1), platform(sim.cur + 2), platform(sim.cur + 3)]
      .filter((p) => p.index <= sim.last);
    const forgiveness = sim.score.rallyLeft > 0 ? JUMP.edgeForgivenessRally : JUMP.edgeForgiveness;
    const res = resolveLanding(lp.x, lp.z, candidates, sim.cur, forgiveness);
    if (res.kind === 'fall') {
      fallAtSpot(lp, { x: h.dx, z: h.dz }, res.platform, speedOf(h));
      return;
    }
    const prevWorld = worldOf(sim.cur);
    const result = applyLanding(sim.score, res.kind);
    // Back on the same one, the time goes on from where it was.
    if (res.platform.index !== sim.cur) {
      const { most, gain } = TWIST.crumble;
      sim.grace = twistAt(platform(sim.cur)) === 'crumble' ? Math.min(most, sim.grace - stood() + gain) : most;
      sim.ticks = 0;
      sim.strain = 0;
    }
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
    const w = worldOf(sim.cur);
    if (w !== prevWorld) emit('world', { world: w, index: sim.cur });
    if (sim.cur === sim.last) {
      const earned = sim.score.total;
      const flawless = sim.rider === 0 && sim.continued === 0;
      sim.score.total = Math.round((earned + QUEST.points) * (flawless ? QUEST.flawless : 1));
      setMode('grail');
      emit('grail', { index: sim.cur, earned, points: QUEST.points, flawless, score: sim.score.total, topStreak: sim.score.topStreak });
    }
  }

  // The next of the party hops in from behind, on to the last platform that was reached. The gold
  // and the haul go on; a streak belongs to whoever made it.
  function relay(rider) {
    const p = platform(sim.cur);
    sim.rider = rider;
    // The platform stands again for whoever comes next.
    sim.ticks = 0;
    sim.strain = 0;
    sim.grace = TWIST.crumble.most;
    sway();
    breakStreak(sim.score);
    sim.score.rallyLeft = 0;
    sim.fall = null;
    sim.holdTime = 0;
    sim.charge = 0;
    sim.pos.x = p.x;
    sim.pos.z = p.z;
    faceNext();
    const { x: dx, z: dz } = sim.facing;
    const { distance: D, time: T, apex: H } = RELAY;
    Object.assign(sim.hop, { sx: p.x - dx * D, sz: p.z - dz * D, dx, dz, D, T, H, t: 0, c: 0.5, low: 0 });
    sim.pos.x = sim.hop.sx;
    sim.pos.y = 0;
    sim.pos.z = sim.hop.sz;
    Object.assign(sim.prev, sim.pos);
    setMode('joining');
    emit('relay', { rider: sim.rider, index: sim.cur });
  }

  function joined() {
    const p = platform(sim.cur);
    sim.pos.x = p.x;
    sim.pos.y = 0;
    sim.pos.z = p.z;
    setMode('landing');
    faceNext();
    emit('joined', { rider: sim.rider, index: sim.cur, x: p.x, z: p.z });
  }

  // What the next continue costs, or null if there are no more or the quest has not earned enough.
  function nextPrice() {
    if (sim.continued >= CONTINUE.prices.length) return null;
    const price = sim.continued < sim.free ? 0 : CONTINUE.prices[sim.continued];
    return sim.score.total >= price ? price : null;
  }

  function endFall() {
    if (sim.rider + 1 < sim.party) return relay(sim.rider + 1);
    const price = nextPrice();
    if (price === null) return results();
    // Waits for the player: goOn or giveUp.
    setMode('asking');
    sim.askAgain();
  }

  sim.askAgain = function askAgain() {
    const price = nextPrice();
    emit('ask', { price, gold: sim.score.total, last: sim.continued + 1 === CONTINUE.prices.length });
  };

  // The whole party rides again from where the last of them fell.
  sim.goOn = function goOn() {
    if (sim.mode !== 'asking') return;
    sim.score.total -= nextPrice();
    sim.continued += 1;
    relay(0);
  };

  // Whoever rides is not there any more, and the next one takes over as after a fall.
  sim.passOver = function passOver() {
    sim.pressCancel();
    endFall();
  };

  sim.giveUp = function giveUp() {
    if (sim.mode === 'asking') results();
  };

  function results() {
    setMode('results');
    emit('results', {
      score: sim.score.total, topStreak: sim.score.topStreak, world: worldOf(sim.reached),
      haul: { ...sim.haul },
    });
  }

  function stand() {
    if (!twistAt(platform(sim.cur)) && !twistAt(platform(Math.min(sim.last, sim.cur + 1)))) return;
    sim.ticks += 1;
    sway();
    const left = sim.timeLeft();
    const quarter = left < Infinity ? Math.floor((4 * stood()) / (stood() + left)) : 0;
    if (quarter > sim.strain && quarter < 4) {
      sim.strain = quarter;
      emit('strain', { how: twistAt(platform(sim.cur)), quarter });
    }
    sim.giveWay();
  }

  sim.step = function step() {
    sim.prev.x = sim.pos.x;
    sim.prev.y = sim.pos.y;
    sim.prev.z = sim.pos.z;
    sim.time += TICK;
    sim.modeTime += TICK;
    switch (sim.mode) {
      case 'idle':
        stand();
        break;
      case 'charging':
        sim.holdTime += TICK;
        sim.charge = chargeFromHold(sim.holdTime);
        stand();
        break;
      case 'joining':
      case 'flying': {
        const h = sim.hop;
        h.t += TICK;
        const s = Math.min(1, h.t / h.T);
        sim.pos.x = h.sx + h.dx * h.D * s;
        sim.pos.z = h.sz + h.dz * h.D * s;
        // Out of the mud and up, and back down to where it was if the hop goes nowhere.
        sim.pos.y = arcHeight(s, h.H) + h.low * (1 - s);
        if (s >= 1) (sim.mode === 'joining' ? joined : land)();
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
          else emit('splash', { x: sim.pos.x, z: sim.pos.z, hx: f.head.x, hz: f.head.z, kind: f.kind, wet: !!f.wet, world: worldOf(sim.cur) });
        }
        if (f.t >= f.thud + f.rest) endFall();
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
    if (sim.mode === 'falling') {
      sim.fall.t = sim.fall.thud + sim.fall.rest;
      sim.fall.down = true;
      fallAt(sim.fall, sim.fall.t, sim.pos);
      endFall();
    }
    if (sim.mode === 'joining') joined();
    if (sim.mode === 'landing') setMode('idle');
    Object.assign(sim.prev, sim.pos);
  };

  sim.drain = function drain(fn) {
    for (let i = 0; i < sim.events.length; i++) fn(sim.events[i]);
    sim.events.length = 0;
  };

  sim.reset(seed, startIndex);
  return sim;
}
