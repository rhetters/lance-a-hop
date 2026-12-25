// The rules of The Joust. No screen and no sound. The leaderboard tells it again, so deploy the server after a change.
import { TICK } from '../data/config.js';
import { JOUST } from '../data/side-quests.js';
import { mulberry32 } from './rng.js';

const mix = ([a, b], u) => a + (b - a) * u;

// With `teach`, the first rivals wait for the player to do each thing right.
export function createJoust(seed, teach = false) {
  const rng = mulberry32(seed);
  const run = {
    mode: 'playing',
    gold: 0,
    streak: 0,
    thrown: 0,
    falls: 0,
    // Which rival rides now, counted from 0.
    round: -1,
    // How far up the lists the hero is, and how fast.
    d: 0,
    speed: JOUST.walk,
    rival: null,
    // Seconds the lance has been held, or null.
    held: null,
    down: false,
    // Rivals left to learn on.
    lessons: teach ? JOUST.lesson.rivals : 0,
  };
  let events = [];
  let wait = JOUST.breath;
  let spent = false;
  const emit = (type, data) => events.push({ type, ...data });

  run.drain = (fn) => {
    const all = events;
    events = [];
    all.forEach(fn);
  };

  // 0 to 1: rises as the lance comes down, stays while the arm can bear it, and then gives out.
  run.force = function force() {
    if (run.held === null) return 0;
    const { couch, hold, tire } = JOUST;
    if (run.held < couch) return run.held / couch;
    return Math.max(0, Math.min(1, 1 - (run.held - couch - hold) / tire));
  };

  const gap = () => run.rival.d - run.d;
  const isGreen = () => Math.abs(gap() - JOUST.mark) <= JOUST.perfect && run.force() >= JOUST.least;

  // What to do next while learning: show the press, hold, let go now, or nothing.
  run.how = function how() {
    if (!run.lessons || !run.rival || run.rival.past) return '';
    if (run.held === null) return 'show';
    return isGreen() ? 'now' : 'hold';
  };

  // Whether the two stand still until the player does it.
  const waits = () => !!run.how() && gap() <= (run.held === null ? JOUST.lesson.ask : JOUST.mark + JOUST.perfect / 2);

  run.press = function press() {
    if (run.mode !== 'playing' || !run.rival || spent || run.held !== null || run.down) return false;
    run.held = 0;
    return true;
  };

  run.cancel = function cancel() {
    run.held = null;
  };

  run.release = function release() {
    if (run.held === null) return false;
    // Let go too soon, a learner just lifts the lance and may try again.
    if (run.how() === 'hold') {
      run.held = null;
      return true;
    }
    const force = run.force();
    const off = Math.abs(gap() - JOUST.mark);
    run.held = null;
    spent = true;
    emit('thrust', { force });
    if (off <= JOUST.hit && force >= JOUST.least) win(off <= JOUST.perfect);
    else if (off <= JOUST.graze) graze();
    return true;
  };

  function rest(seconds) {
    run.rival = null;
    wait = seconds;
  }

  function win(perfect) {
    run.streak += 1;
    run.thrown += 1;
    const pay = (JOUST.pay.hit + (perfect ? JOUST.pay.perfect : 0)) * Math.min(JOUST.pay.most, run.streak);
    run.gold += pay;
    emit('hit', { d: run.rival.d, perfect, pay, streak: run.streak });
    rest(JOUST.breath);
    if (run.lessons) {
      run.lessons -= 1;
      if (!run.lessons) emit('learned');
    }
  }

  // Neither falls. They ride past each other.
  function graze() {
    run.streak = 0;
    run.rival.past = true;
    emit('graze', { d: run.rival.d });
  }

  function fall() {
    run.streak = 0;
    run.falls += 1;
    run.held = null;
    run.down = true;
    run.speed = 0;
    run.rival.past = true;
    emit('fall', { d: run.d, falls: run.falls });
    wait = JOUST.rise;
  }

  function send() {
    run.round += 1;
    if (run.round >= JOUST.rivals || run.falls >= JOUST.falls) return finish();
    const { from, odds, at } = JOUST.spur;
    const u = run.round / (JOUST.rivals - 1);
    run.down = false;
    spent = false;
    run.rival = {
      d: run.d + JOUST.start,
      pace: mix(JOUST.pace, u) * rng.range(0.95, 1.05),
      spurAt: run.round >= from && rng.chance(odds) ? rng.range(at[1], at[0]) : 0,
      past: false,
    };
    emit('rival', { round: run.round });
  }

  function finish() {
    run.mode = 'over';
    run.rival = null;
    run.held = null;
    if (run.thrown === JOUST.rivals) run.gold += JOUST.pay.prize;
    emit('over', { thrown: run.thrown, falls: run.falls, gold: run.gold });
  }

  run.step = function step() {
    if (run.mode !== 'playing') return;
    const { rival } = run;
    if (run.held !== null) run.held += TICK;
    // A learner's arm never tires.
    if (run.lessons && run.held !== null) run.held = Math.min(run.held, JOUST.couch);
    if (waits()) return;
    if (rival) {
      if (!rival.past && rival.spurAt && gap() < rival.spurAt) {
        rival.spurAt = 0;
        rival.pace *= JOUST.spur.by;
        emit('spur', {});
      }
      rival.d -= rival.pace * (1 - JOUST.share) * TICK;
    }
    const want = run.down ? 0 : rival ? rival.pace * JOUST.share : JOUST.walk;
    run.speed += (want - run.speed) * Math.min(1, TICK * 6);
    run.d += run.speed * TICK;
    if (rival && !rival.past && gap() <= JOUST.body) fall();
    if (rival?.past) {
      if (run.down) wait -= TICK;
      if (run.down ? wait <= 0 : gap() < -9) {
        if (run.down) wait = 0;
        rest(run.down ? 0 : 0.4);
      }
    } else if (!run.rival) {
      wait -= TICK;
      if (wait <= 0) send();
    }
  };

  return run;
}
