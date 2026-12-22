import { chargeForDistance } from '../src/sim/jump.js';
import { JUMP } from '../src/config.js';

// Holds for exactly the ticks needed to cover `distance`, rounding to the nearest tick.
export function hopTo(sim, distance) {
  const c = chargeForDistance(distance);
  const ticks = Math.round((c * JUMP.chargeTime) * 60);
  sim.pressStart();
  for (let i = 0; i < ticks; i++) sim.step();
  sim.pressEnd();
  let guard = 0;
  while (sim.mode === 'flying' && guard++ < 200) sim.step();
  const events = [];
  sim.drain((e) => events.push(e));
  while (sim.mode === 'landing') sim.step();
  return events;
}

export function distanceToNext(sim) {
  const next = sim.gen.get(sim.cur + 1);
  return Math.hypot(next.x - sim.pos.x, next.z - sim.pos.z);
}
