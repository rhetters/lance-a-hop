// Quests to send to the leaderboard's server, and a server to send them to. For its tests.
import { createSimulation } from '../src/sim/simulation.js';
import { RULES } from '../src/sim/replay.js';
import { chargeForDistance } from '../src/sim/jump.js';
import { mulberry32 } from '../src/sim/rng.js';
import { JUMP, TICK } from '../src/data/config.js';
import { handle } from '../server/board.js';
import { roadOf } from '../server/roads.js';
import { localDatabase } from '../server/local.js';

// Plays a run tick by tick as the game does, with holds that fall between ticks.
export const HEROES = ['lance', 'uther', 'merlin'];
export function play(seed, party, free, hops, miss = 0.05, start = 0) {
  const rnd = mulberry32(seed + 99).next;
  const sim = createSimulation(seed, start);
  sim.setParty(party);
  sim.setFree(free);
  const over = () => ['results', 'grail'].includes(sim.mode);
  for (let i = 0; i < hops && !over(); i++) {
    while (sim.mode !== 'idle' && !over()) {
      sim.step();
      sim.goOn();
    }
    if (over()) break;
    const next = sim.gen.get(sim.cur + 1);
    const far = Math.hypot(next.x - sim.pos.x, next.z - sim.pos.z) + (rnd() - 0.5) * (rnd() < miss ? 4 : 0.5);
    const hold = chargeForDistance(far) * JUMP.chargeTime;
    sim.pressStart(rnd() * TICK);
    while (sim.holdTime + TICK < hold) sim.step();
    sim.pressEnd(rnd() * TICK);
  }
  while (!over() && sim.mode !== 'idle') {
    sim.step();
    sim.giveUp();
  }
  return { score: sim.score.total, hops: sim.reached, run: { seed, start, free, holds: sim.holds, waits: sim.waits, crew: [[0, HEROES.slice(0, party)]] } };
}

export const KEYS = ['a', 'b', 'c'].map((c) => c.repeat(32));
export const NOW = Date.UTC(2026, 11, 24);
export const DAY = 24 * 3600 * 1000;

// `outside` is as in `handle`. A body that is a text already is sent as it is.
export function server(outside) {
  const db = localDatabase();
  // Every quest is on a road the server handed out the day before, unless it says otherwise.
  const ask = async (path, body, now = NOW, headers = {}) => {
    if (path === '/ride' && body.kind === 'quest' && Number.isInteger(body.ride?.seed) && body.ride.ticket === undefined) {
      const { at, sign } = await roadOf(db, body.ride.seed, now - DAY);
      body = { ...body, ride: { ...body.ride, ticket: { at, sign } } };
    }
    const res = await handle(new Request(`http://x${path}`, { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }), db, now, outside);
    return { status: res.status, ...(await res.json()) };
  };
  return Object.assign(ask, { db });
}
export const ride = (key, played, more) => ({ key, name: [0, 1, 2], rules: RULES, kind: 'quest', ride: played.run, ...more });
