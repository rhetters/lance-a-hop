import { JUMP, TICK } from '../src/data/config.js';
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

// Plays a course as a steady hand would, stops hopping well from platform `until` on, and misses some, told by `rnd`.
export function ride(id, seed, { rest = 0.1, until = Infinity, hear = () => {}, miss = 0, rnd = null } = {}) {
  const run = createCourse(id, seed);
  let off = 0;
  for (let i = 0; i < 60 * 300 && !run.over; i++) {
    if (run.mode === 'idle' && run.modeTime > rest && (id !== 'logs' || distance(run) < 4)) {
      run.press(TICK * 0.3);
      off = rnd && rnd() < miss ? 1.6 : 0;
    } else if (run.mode === 'charging' && (run.reached >= until || run.holdTime + TICK / 2 >= chargeForDistance(Math.min(JUMP.Dmax, distance(run) + off)) * JUMP.chargeTime / run.quick)) run.release(TICK * 0.2);
    run.step();
    run.drain(hear);
  }
  return run;
}
