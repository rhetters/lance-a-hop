// The rules of the Daily: five short courses for one hero, with the road's own hop, landings and points. Everything
// follows from the seed and from when each hop was made, so the leaderboard can tell a try again.
import { JUMP, LIFECYCLE, TICK } from '../data/config.js';
import { COURSE, COURSES, DAILY } from '../data/dailies.js';
import { AXES } from './generation.js';
import { arcHeight, chargeFromHold, hopFromCharge, resolveLanding } from './jump.js';
import { hash2, mulberry32 } from './rng.js';
import { applyLanding, breakStreak, createScore } from './scoring.js';
import { fallAt, planDrop, planFall, speedOf } from './tumble.js';

const TURN = DAILY.days * 24 * 3600 * 1000;
// How many courses there have been, and so which is open and what it is made from.
export const turnOf = (now) => Math.floor((now - DAILY.first) / TURN);
export const courseOf = (turn) => COURSES[((turn % COURSES.length) + COURSES.length) % COURSES.length];
export const seedOf = (turn) => hash2(0x0da117, turn) >>> 0;
export const closesAt = (turn) => DAILY.first + (turn + 1) * TURN;

const mix = ([a, b], u) => a + (b - a) * u;
// The nearest way round from one log to the next in its lane.
const wrap = (a, every) => a - every * Math.round(a / every);

// Where a spot across the river and up it lies on the ground, and back.
const onGround = (a, d) => ({ x: (a + d) * Math.SQRT1_2, z: (a - d) * Math.SQRT1_2 });
const onRiver = ({ x, z }) => ({ a: (x + z) * Math.SQRT1_2, d: (x - z) * Math.SQRT1_2 });

function layRoad(id, rng) {
  const { r, gap } = COURSE[id];
  const list = [{ index: 0, x: 0, z: 0, r: 1.15, axis: 0 }];
  let same = 0;
  for (let i = 1; i <= DAILY.last; i++) {
    const before = list[i - 1];
    const u = i / DAILY.last;
    const wide = i === DAILY.last ? 1.2 : mix(r, u) * (id === 'targets' ? 1 : rng.range(0.92, 1.08));
    const far = Math.min(JUMP.Dmax - 0.4, wide + before.r + rng.range(gap[0], mix(gap, 0.35 + 0.65 * u)));
    // The tower goes one way round. Elsewhere the way turns, but never more than three the same.
    const axis = id === 'tower' || (same < 3 && rng.chance(0.45)) ? before.axis : 1 - before.axis;
    same = axis === before.axis ? same + 1 : 1;
    list.push({ index: i, x: before.x + AXES[axis].x * far, z: before.z + AXES[axis].z * far, r: wide, axis });
  }
  return list;
}

// Carrots down a track, any way but back: some in a row the same way, then a turn, now near and now far.
function layTrack(rng) {
  const { r, gaps, lane, lean: most, turn, row } = COURSE.race;
  const list = [{ index: 0, x: 0, z: 0, r: 1.15 }];
  let [a, d, lean, left] = [0, 0, 0, 0];
  for (let i = 1; i <= DAILY.last; i++) {
    const wide = i === DAILY.last ? 1.2 : mix(r, i / DAILY.last) * rng.range(0.92, 1.08);
    const far = Math.min(JUMP.Dmax - 0.3, wide + list[i - 1].r + rng.range(...gaps[rng.int(0, gaps.length - 1)]));
    // How much of a hop goes to the side: 0 is straight up the track.
    let to = lean + rng.range(-0.1, 0.1);
    left -= 1;
    const fits = () => Math.abs(to) <= most && Math.abs(a + to * far) <= lane;
    if (left < 0 || !fits()) {
      left = rng.int(...row) - 1;
      for (let n = 0; n < 12; n++) {
        to = rng.range(-most, most);
        if (fits() && Math.abs(to - lean) >= turn) break;
      }
      if (!fits()) to = -a / far;
    }
    lean = to;
    a += to * far;
    d += Math.sqrt(1 - to * to) * far;
    list.push({ index: i, ...onGround(a, d), r: wide });
  }
  return list;
}

// Each lane is a row of logs that drifts one way. The first and the last lie still.
function layRiver(rng) {
  const { gap, pace, every, r } = COURSE.logs;
  let d = 0;
  let way = rng.chance(0.5) ? 1 : -1;
  return Array.from({ length: DAILY.last + 1 }, (_, i) => {
    const u = i / DAILY.last;
    const still = i === 0 || i === DAILY.last;
    if (i) d += rng.range(gap[0], mix(gap, 0.4 + 0.6 * u));
    if (rng.chance(0.8)) way = -way;
    return { index: i, d, r, off: i ? rng.range(0, every) : 0, v: still ? 0 : way * mix(pace, u) * rng.range(0.8, 1.2) };
  });
}

// Among friends, with `race`, a fall only costs time on every course, and no bell rings.
export function createCourse(id, seed, race = false) {
  const rng = mulberry32(seed);
  const river = id === 'logs';
  const list = river ? layRiver(rng) : id === 'race' ? layTrack(rng) : layRoad(id, rng);
  const { quicker, most, stumble, wall } = COURSE[id];
  const again = race || COURSE[id].again;
  const run = {
    id,
    seed,
    list,
    mode: 'idle',
    ticks: 0,
    cur: 0,
    reached: 0,
    pos: { x: 0, y: 0, z: 0 },
    prev: { x: 0, y: 0, z: 0 },
    facing: { x: 1, z: 0 },
    hop: { sx: 0, sz: 0, dx: 1, dz: 0, D: 0, T: 1, H: 0, t: 0 },
    modeTime: 0,
    holdTime: 0,
    charge: 0,
    fall: null,
    score: createScore(),
    started: false,
    over: false,
    finished: false,
    // Seconds until the bell, where there is one.
    left: id === 'bell' && !race ? COURSE.bell.time : null,
    // Seconds since the first hop.
    ridden: 0,
    // Whether the lanterns are lit, for how long they have been, and for how much longer.
    lit: { on: true, since: 9, left: COURSE.lantern.on[0] },
    // Whether the hero has just stumbled.
    tripped: false,
    // How much faster than on the road the hero braces.
    quick: 1,
    // Every hop: the ticks on which the finger came down and went up, and how long that was.
    hops: [],
    // The same for the friends in a race: how long it was held, from which platform, and when the finger went up and came down.
    told: [],
    get gold() {
      return run.score.total;
    },
    get streak() {
      return run.score.streak;
    },
  };
  let events = [];
  // The tick on which the finger came down, and which log of the next lane the hero has made up their mind for.
  let from = 0;
  let chosen = null;
  const emit = (type, data) => events.push({ type, ...data });

  function setMode(mode) {
    run.mode = mode;
    run.modeTime = 0;
  }

  // Where the log of a lane is that lies nearest to a spot across the river, `later` seconds from now.
  function logAt(i, a, later = 0) {
    const lane = list[i];
    // The banks go all the way along.
    if (!lane.v) return a;
    return a + wrap(lane.off + lane.v * (run.ticks * TICK + later) - a, COURSE.logs.every);
  }
  run.logAt = logAt;

  // Of the logs in the next lane, the one that will be nearest by the time a hop is likely to come down.
  function choose() {
    const lane = list[run.cur + 1];
    const { brace, land: down } = COURSE.logs.ahead;
    const { a } = onRiver(run.pos);
    return Math.round((a + list[run.cur].v * brace - lane.off - lane.v * (run.ticks * TICK + down)) / COURSE.logs.every);
  }

  // Where the log the hero makes for will be, `later` seconds from now. From when the finger is down it stays the same one.
  run.aimAt = function aimAt(later) {
    const lane = list[run.cur + 1];
    if (!lane.v) return onRiver(run.pos).a;
    return lane.off + lane.v * (run.ticks * TICK + later) + (chosen ?? choose()) * COURSE.logs.every;
  };

  // On the river the hero looks to where the next log will be by the time a hop comes down.
  function faceNext() {
    if (run.cur >= DAILY.last) return;
    let to = list[run.cur + 1];
    if (river) {
      to = onGround(run.aimAt(hopFromCharge(run.charge).flightTime), to.d);
    }
    const dx = to.x - run.pos.x;
    const dz = to.z - run.pos.z;
    const len = Math.hypot(dx, dz) || 1;
    run.facing.x = dx / len;
    run.facing.z = dz / len;
  }

  // Whoever stands on a log goes where it goes.
  function float() {
    if (!river) return;
    const step = list[run.cur].v * TICK * Math.SQRT1_2;
    run.pos.x += step;
    run.pos.z += step;
    faceNext();
  }

  function hop() {
    run.hops.push([from, run.ticks, run.holdTime]);
    run.told.push([run.holdTime, run.cur, run.ticks, from]);
    run.charge = chargeFromHold(run.holdTime * run.quick);
    const { distance, flightTime: T, apex: H } = hopFromCharge(run.charge);
    faceNext();
    let D = distance;
    if (wall) {
      // The horse pulls up before the fence.
      const { a } = onRiver(run.pos);
      const side = (run.facing.x + run.facing.z) * Math.SQRT1_2;
      if (Math.abs(a + side * D) > wall) D = Math.max(0, (Math.sign(side) * wall - a) / side);
    }
    Object.assign(run.hop, { sx: run.pos.x, sz: run.pos.z, dx: run.facing.x, dz: run.facing.z, D, T, H, t: 0 });
    chosen = null;
    run.started = true;
    setMode('flying');
    emit('release', { charge: run.charge });
  }

  // `lead` is the time since the last tick, so that a hold is not rounded to whole ones.
  run.press = function press(lead = 0) {
    if (run.mode !== 'idle' || run.over) return false;
    run.holdTime = -lead;
    run.charge = 0;
    from = run.ticks;
    if (river) chosen = choose();
    setMode('charging');
    return true;
  };

  run.release = function release(lead = 0) {
    if (run.mode !== 'charging') return false;
    run.holdTime += lead;
    hop();
    return true;
  };

  run.cancel = function cancel() {
    if (run.mode !== 'charging') return;
    run.charge = 0;
    chosen = null;
    setMode('idle');
  };

  // Lets go of a hop that is told again. False if it cannot have been held for that long.
  run.leap = function leap(hold) {
    if (run.mode !== 'charging' || Math.abs(hold - (run.ticks - from) * TICK) > 0.11) return false;
    run.holdTime = hold;
    hop();
    return true;
  };

  // A hop that a friend's phone tells of. It comes a little later than it was made, but goes just as far.
  run.tell = function tell([hold]) {
    if (run.mode !== 'charging') return;
    run.holdTime = hold;
    hop();
  };

  // Puts a friend's hero where their own phone says they are.
  run.place = function place(i) {
    run.cur = i;
    run.reached = Math.max(run.reached, i);
    stand();
    faceNext();
  };

  // The river as it was on an earlier tick, with the hero on the same spot of the same log.
  run.back = function back(ticks) {
    const step = river ? list[run.cur].v * (ticks - run.ticks) * TICK * Math.SQRT1_2 : 0;
    run.ticks = ticks;
    for (const at of [run.pos, run.prev]) {
      at.x += step;
      at.z += step;
    }
  };

  // In the middle of the platform, or of the log of that lane that is nearest.
  function stand() {
    const { x, z } = river ? onGround(logAt(run.cur, onRiver(run.pos).a), list[run.cur].d) : list[run.cur];
    Object.assign(run.pos, { x, y: 0, z });
    Object.assign(run.prev, run.pos);
  }

  function resolve(at) {
    const forgiveness = run.score.rallyLeft > 0 ? JUMP.edgeForgivenessRally : JUMP.edgeForgiveness;
    const near = list.slice(run.cur, run.cur + 3);
    if (!river) return resolveLanding(at.x, at.z, near, run.cur, forgiveness);
    const { long, middle, perfect } = COURSE.logs;
    const { a, d } = onRiver(at);
    for (const lane of near) {
      // The bank goes on behind its edge.
      const e = lane.index === DAILY.last && d > lane.d ? 0 : Math.abs(d - lane.d) / lane.r;
      const along = Math.abs(logAt(lane.index, a) - a);
      if (e > 1 + forgiveness || along > long + forgiveness) continue;
      if (lane.index === run.cur) return { kind: 'same', platform: lane };
      return { kind: e <= perfect && along <= middle ? 'perfect' : 'landed', platform: lane };
    }
    return { kind: 'fall', platform: null };
  }

  function land() {
    const { sx, sz, dx, dz, D } = run.hop;
    const at = { x: sx + dx * D, z: sz + dz * D };
    Object.assign(run.pos, at, { y: 0 });
    run.charge = 0;
    const { kind, platform } = resolve(at);
    if (kind === 'fall') return stumble ? trip() : tumble(at, platform);
    const { points, rallyStarted } = applyLanding(run.score, kind, true);
    run.cur = platform.index;
    run.reached = Math.max(run.reached, run.cur);
    setMode('landing');
    faceNext();
    emit('land', { kind, points, index: run.cur, ...at, streak: run.score.streak });
    // Any other landing takes all of it away again.
    if (quicker) run.quick = kind === 'perfect' ? Math.min(most, run.quick + quicker) : 1;
    if (rallyStarted) emit('rallyStart');
    if (run.cur >= DAILY.last) finish();
    return undefined;
  }

  // Beside the carrot, on the grass. Whoever went too far has left it behind, and goes for the next.
  function trip() {
    while (run.cur < DAILY.last) {
      if (onRiver(run.pos).d <= onRiver(list[run.cur + 1]).d) break;
      run.cur += 1;
    }
    run.reached = Math.max(run.reached, run.cur);
    breakStreak(run.score);
    run.score.rallyLeft = 0;
    run.quick = 1;
    run.tripped = true;
    setMode('landing');
    faceNext();
    emit('trip', { x: run.pos.x, z: run.pos.z, index: run.cur });
    // Past the last one is in, too.
    if (run.cur >= DAILY.last) finish();
  }

  function finish() {
    run.finished = true;
    const { time: whole = 0, spare: each = 0 } = COURSE[id];
    const spare = Math.max(0, Math.floor(whole - run.ridden));
    const sum = { landed: run.gold, prize: DAILY.prize, spare, whole, bonus: spare * each };
    run.score.total += sum.prize + sum.bonus;
    end('grail', sum);
  }

  function tumble(at, platform) {
    const dir = { x: run.hop.dx, z: run.hop.dz };
    const near = river ? [] : list.slice(Math.max(0, run.cur - 3), run.cur + 5);
    const plan = id === 'tower' ? planDrop(at, dir, platform, [], speedOf(run.hop)) : planFall(at, dir, platform, near);
    run.fall = { ...plan, wet: river, start: at, t: 0, down: false, rest: river ? LIFECYCLE.sinkRest : LIFECYCLE.fallRest };
    breakStreak(run.score);
    run.score.rallyLeft = 0;
    run.quick = 1;
    setMode('falling');
    emit('fall', { kind: plan.kind, drop: !!plan.drop, hang: plan.hang });
  }

  // `sum` is what the score is made of, for whoever got to the end.
  function end(mode, sum = null) {
    run.over = true;
    run.charge = 0;
    setMode(mode);
    emit('over', { gold: run.gold, finished: run.finished, hops: run.reached, sum });
  }

  // Back up where the hero fell from.
  function rise() {
    run.fall = null;
    stand();
    setMode('landing');
    faceNext();
    emit('rise', { x: run.pos.x, z: run.pos.z });
  }

  function falling() {
    const f = run.fall;
    f.t += TICK;
    fallAt(f, f.t, run.pos);
    if (!f.down && f.t >= f.thud) {
      f.down = true;
      if (!f.drop) emit('splash', { x: run.pos.x, z: run.pos.z, hx: f.head.x, hz: f.head.z, kind: f.kind, wet: f.wet });
    }
    // The way down the tower is long enough to look at.
    if (f.t < f.thud + (f.drop ? 0 : f.rest)) return;
    if (again) rise();
    else end('results');
  }

  function burn() {
    const { lit } = run;
    if (id !== 'lantern' || !run.started) return;
    lit.since += TICK;
    lit.left -= TICK;
    if (lit.left > 0) return;
    const u = run.cur / DAILY.last;
    lit.on = !lit.on;
    lit.since = 0;
    lit.left = mix(COURSE.lantern[lit.on ? 'on' : 'off'], u);
    emit('lamps', { on: lit.on });
  }

  run.step = function step() {
    if (run.over) {
      run.modeTime += TICK;
      return;
    }
    Object.assign(run.prev, run.pos);
    run.ticks += 1;
    run.modeTime += TICK;
    if (run.started) run.ridden += TICK;
    burn();
    if (run.left !== null && run.started) {
      const before = Math.ceil(run.left);
      run.left = Math.max(0, run.left - TICK);
      if (Math.ceil(run.left) < before && before <= 11 && before > 1) emit('toll');
      if (!run.left) {
        emit('bell');
        end('results');
        return;
      }
    }
    if (run.mode === 'charging') {
      run.holdTime += TICK;
      run.charge = chargeFromHold(run.holdTime * run.quick);
    }
    if (run.mode === 'flying') {
      const h = run.hop;
      h.t += TICK;
      const s = Math.min(1, h.t / h.T);
      Object.assign(run.pos, { x: h.sx + h.dx * h.D * s, y: arcHeight(s, h.H), z: h.sz + h.dz * h.D * s });
      if (s >= 1) land();
    } else if (run.mode === 'falling') falling();
    else {
      float();
      if (run.mode === 'landing' && run.modeTime >= (run.tripped ? stumble : JUMP.landingLockout)) {
        run.tripped = false;
        setMode('idle');
      }
    }
  };

  run.drain = function drain(fn) {
    const all = events;
    events = [];
    all.forEach(fn);
  };

  faceNext();
  return run;
}

