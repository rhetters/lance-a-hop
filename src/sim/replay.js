import { createSimulation } from './simulation.js';

// Goes up whenever a change to the rules would make an old run come out differently. The game sends it
// with each run, and the leaderboard turns away runs from other rules. Put both live together.
export const RULES = 1;

// Tells a run again from its seed and how long each hop was held, without the waiting between.
// The leaderboard's server uses this, so a score is always worked out and never taken on trust.
export function replay({ seed, party, checkpoints, holds }) {
  const sim = createSimulation(seed);
  sim.setParty(party);
  sim.setCheckpoints(checkpoints);
  for (const hold of holds) {
    if (!sim.pressStart(-hold)) return null;
    sim.pressEnd();
    sim.suspend();
    sim.events.length = 0;
  }
  return { score: sim.score.total, hops: sim.reached };
}
