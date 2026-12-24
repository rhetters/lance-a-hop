import { createSimulation } from './simulation.js';

// Goes up whenever a change to the rules would make an old run come out differently. The game sends it
// with each run, and the leaderboard turns away runs from other rules. Put both live together.
export const RULES = 2;

// Tells a run again from its seed and how long each hop was held, without the waiting between.
// The leaderboard's server uses this, so a score is always worked out and never taken on trust.
export function replay({ seed, party, free, holds }) {
  const sim = createSimulation(seed);
  sim.setParty(party);
  sim.setFree(free);
  for (const hold of holds) {
    // There is another hop, so the player chose to ride on.
    if (sim.mode === 'asking') {
      sim.goOn();
      sim.suspend();
    }
    if (!sim.pressStart(-hold)) return null;
    sim.pressEnd();
    sim.suspend();
    sim.events.length = 0;
  }
  return { score: sim.score.total, hops: sim.reached };
}
