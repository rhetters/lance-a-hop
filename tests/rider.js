import { JUMP, TICK } from '../src/data/config.js';
import { createCourse } from '../src/sim/course.js';
import { chargeForDistance, hopFromCharge } from '../src/sim/jump.js';

const AXIS = Math.SQRT1_2;

// How far it is to the middle of what comes next. On the river, to where that will be when the hop comes down.
function distance(run) {
  const next = run.list[run.cur + 1];
  if (run.id !== 'logs') return Math.hypot(next.x - run.pos.x, next.z - run.pos.z);
  const a = (run.pos.x + run.pos.z) * AXIS;
  const up = next.d - (run.pos.x - run.pos.z) * AXIS;
  let far = up;
  for (let i = 0; i < 12; i++) far = Math.hypot(run.aimAt(hopFromCharge(chargeForDistance(Math.min(JUMP.Dmax, far))).flightTime) - a, up);
  return far;
}

// Plays a course of the Daily as a steady hand would, and stops hopping well from platform `until` on.
export function ride(id, seed, { rest = 0.1, until = Infinity, hear = () => {} } = {}) {
  const run = createCourse(id, seed);
  for (let i = 0; i < 60 * 300 && !run.over; i++) {
    if (run.mode === 'idle' && run.modeTime > rest && (id !== 'logs' || distance(run) < 4)) run.press(TICK * 0.3);
    else if (run.mode === 'charging' && (run.reached >= until || run.holdTime + TICK / 2 >= chargeForDistance(Math.min(JUMP.Dmax, distance(run))) * JUMP.chargeTime / run.quick)) run.release(TICK * 0.2);
    run.step();
    run.drain(hear);
  }
  return run;
}
