// The rules of The Targets: they slide from side to side on tracks near and far, and the hero throws at them until there
// are points enough. It answers to the same words as a course in course.js, so that it is told again and raced like one.
import { TICK } from '../data/config.js';
import { DAILY, RANGE } from '../data/dailies.js';
import { mulberry32 } from './rng.js';
import { createScore } from './scoring.js';

// Out from the hero and back again, for as long as the finger is down.
const reachOf = (hold) => RANGE.far * (1 - Math.abs(1 - ((Math.max(0, hold) / RANGE.reach) % 2)));

// `lane` is where along the line the hero stands. Each throws at targets of their own, so friends are never in the way.
export function createRange(seed, race = false, lane = null) {
  const rng = mulberry32(seed);
  const tracks = RANGE.tracks.map((t, i) => ({ ...t, i, pace: t.pace * rng.range(0.9, 1.1), off: rng.range(0, 4) }));
  const run = {
    id: 'targets',
    seed,
    tracks,
    x: lane === null ? 0 : RANGE.lanes[lane],
    mode: 'idle',
    modeTime: 0,
    ticks: 0,
    // How many throws there have been.
    cur: 0,
    holdTime: 0,
    charge: 0,
    quick: 1,
    score: createScore(),
    // The weapons in the air: where each comes down, and how many ticks it still has of how many.
    thrown: [],
    started: false,
    over: false,
    finished: false,
    left: race ? null : RANGE.time,
    ridden: 0,
    // As in course.js.
    hops: [],
    told: [],
    get reached() {
      return Math.min(RANGE.goal, run.score.total);
    },
    get gold() {
      return run.score.total;
    },
    get streak() {
      return run.score.streak;
    },
  };
  let events = [];
  let from = 0;
  const emit = (type, data) => events.push({ type, ...data });

  function setMode(mode) {
    run.mode = mode;
    run.modeTime = 0;
  }

  // Where the target of a track is, `later` seconds from now: all the way over and all the way back.
  run.at = function at({ pace, r, off }, later = 0) {
    const wide = RANGE.wide - r;
    const gone = (((run.ticks * TICK + later) * pace) / (2 * wide) + off) % 2;
    return -wide + 2 * wide * (1 - Math.abs(1 - gone));
  };

  // How far up the field a throw would go now, or null while the finger is up.
  run.reach = () => (run.mode === 'charging' ? RANGE.stand + reachOf(run.holdTime) : null);

  run.press = function press(lead = 0) {
    if (run.mode !== 'idle' || run.over) return false;
    run.holdTime = -lead;
    from = run.ticks;
    setMode('charging');
    return true;
  };

  function toss() {
    run.hops.push([from, run.ticks, run.holdTime]);
    run.told.push([run.holdTime, run.cur, run.ticks, from]);
    const u = reachOf(run.holdTime) / RANGE.far;
    const long = Math.round((RANGE.flight[0] + RANGE.flight[1] * u) / TICK);
    run.thrown.push({ d: RANGE.stand + u * RANGE.far, long, left: long });
    run.cur += 1;
    run.charge = 0;
    run.started = true;
    setMode('landing');
    emit('throw', { charge: u });
  }

  run.release = function release(lead = 0) {
    if (run.mode !== 'charging') return false;
    run.holdTime += lead;
    toss();
    return true;
  };

  run.cancel = function cancel() {
    if (run.mode !== 'charging') return;
    run.charge = 0;
    setMode('idle');
  };

  run.leap = function leap(hold) {
    if (run.mode !== 'charging' || Math.abs(hold - (run.ticks - from) * TICK) > 0.11) return false;
    run.holdTime = hold;
    toss();
    return true;
  };

  run.tell = function tell([hold]) {
    if (run.mode !== 'charging') return;
    run.holdTime = hold;
    toss();
  };

  run.place = function place(i) {
    run.cur = i;
  };

  run.back = function back(ticks) {
    run.ticks = ticks;
  };

  // A throw comes down on the target whose middle is nearest, if it is on any.
  function strike({ d }) {
    const [best] = tracks
      .map((track) => ({ track, x: run.at(track) }))
      .map((t) => ({ ...t, e: Math.hypot(t.x - run.x, (t.track.d - d) * RANGE.slack) / t.track.r }))
      .filter(({ e }) => e <= 1)
      .sort((a, b) => a.e - b.e);
    const { score } = run;
    if (!best) {
      score.streak = 0;
      return emit('miss', { x: run.x, d });
    }
    const ring = RANGE.rings.findIndex((r) => best.e <= r);
    const points = best.track.worth[ring];
    score.streak = ring ? 0 : score.streak + 1;
    score.topStreak = Math.max(score.topStreak, score.streak);
    score.total += points;
    emit('land', { kind: ring ? 'landed' : 'perfect', points, index: run.reached, track: best.track.i, off: run.x - best.x, x: run.x, d, streak: score.streak });
    if (score.total >= RANGE.goal) finish();
    return undefined;
  }

  function finish() {
    run.finished = true;
    const spare = race ? 0 : Math.floor(run.left);
    const sum = { landed: run.gold, prize: DAILY.prize, spare, whole: RANGE.time, bonus: spare * RANGE.spare };
    if (!race) run.score.total += sum.prize + sum.bonus;
    end('grail', sum);
  }

  function end(mode, sum = null) {
    run.over = true;
    run.charge = 0;
    run.thrown = [];
    setMode(mode);
    emit('over', { gold: run.gold, finished: run.finished, hops: run.reached, sum });
  }

  run.step = function step() {
    run.modeTime += TICK;
    if (run.over) return;
    run.ticks += 1;
    if (run.started) {
      run.ridden += TICK;
      if (run.left !== null) {
        const before = Math.ceil(run.left);
        run.left = Math.max(0, run.left - TICK);
        if (Math.ceil(run.left) < before && before <= 11 && before > 1) emit('toll');
      }
    }
    if (run.mode === 'charging') {
      run.holdTime += TICK;
      run.charge = reachOf(run.holdTime) / RANGE.far;
    }
    if (run.mode === 'landing' && run.modeTime >= RANGE.rearm) setMode('idle');
    for (const t of [...run.thrown]) {
      t.left -= 1;
      if (t.left > 0 || run.over) continue;
      run.thrown.splice(run.thrown.indexOf(t), 1);
      strike(t);
    }
    if (run.left === 0 && !run.over) {
      emit('bell');
      end('results');
    }
  };

  run.drain = function drain(fn) {
    const all = events;
    events = [];
    all.forEach(fn);
  };

  return run;
}
