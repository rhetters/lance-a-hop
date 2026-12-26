import { JUMP, TICK } from '../src/data/config.js';
import { RANGE } from '../src/data/dailies.js';
import { createCourse } from '../src/sim/course.js';
import { chargeForDistance, hopFromCharge } from '../src/sim/jump.js';

const AXIS = Math.SQRT1_2;

// How far it is to the middle of what comes next. On the river, to where that will be when the hop comes down.
export function distance(run) {
  if (run.sim) {
    const { x, z } = run.sim.gen.get(run.sim.cur + 1);
    return Math.hypot(x - run.pos.x, z - run.pos.z);
  }
  const next = run.list[run.cur + 1];
  if (run.id !== 'logs') return Math.hypot(next.x - run.pos.x, next.z - run.pos.z);
  const a = (run.pos.x + run.pos.z) * AXIS;
  const up = next.d - (run.pos.x - run.pos.z) * AXIS;
  let far = up;
  for (let i = 0; i < 12; i++) far = Math.hypot(run.aimAt(hopFromCharge(chargeForDistance(Math.min(JUMP.Dmax, far))).flightTime) - a, up);
  return far;
}

// Whether to let go now, for a hand that is `off` the mark. At The Targets it aims at the second track.
export function lets(run, off = 0) {
  if (run.id !== 'targets') return run.holdTime + TICK / 2 >= chargeForDistance(Math.min(JUMP.Dmax, distance(run) + off)) * JUMP.chargeTime / run.quick;
  return run.holdTime + TICK / 2 >= ((run.tracks[1].d - RANGE.stand + off * 2) / RANGE.far) * RANGE.reach;
}

export function ready(run) {
  if (run.id === 'logs') return distance(run) < 4;
  if (run.id !== 'targets') return true;
  const u = (run.tracks[1].d - RANGE.stand) / RANGE.far;
  return Math.abs(run.at(run.tracks[1], u * RANGE.reach + RANGE.flight[0] + RANGE.flight[1] * u) - run.x) < 0.3;
}

// Plays a course as a steady hand would, stops hopping well from platform `until` on, and misses some, told by `rnd`.
export function ride(id, seed, { rest = 0.1, until = Infinity, hear = () => {}, miss = 0, rnd = null } = {}) {
  const run = createCourse(id, seed);
  let off = 0;
  for (let i = 0; i < 60 * 300 && !run.over; i++) {
    if (run.mode === 'idle' && run.modeTime > rest && ready(run)) {
      run.press(TICK * 0.3);
      off = rnd && rnd() < miss ? 1.6 : 0;
    } else if (run.mode === 'charging' && (run.reached >= until || lets(run, off))) run.release(TICK * 0.2);
    run.step();
    run.drain(hear);
  }
  return run;
}
