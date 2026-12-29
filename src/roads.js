// The roads the leaderboard's server hands out. Only a quest on one of them can go on the board, so nobody can look for an
// easy road at leisure, or have ridden before the road was there. A few are kept, for quests without a connection.
import { ROADS } from './data/config.js';
import { askRoads } from './platform/board.js';
import { freshSeed } from './sim/rng.js';

export function createRoads({ store, save }) {
  let asking = false;
  const fresh = (now) => store.roads.filter((t) => now - t.at < ROADS.keep);

  return {
    // Asks for more when there are few left. Says nothing about the player.
    async fill() {
      store.roads = fresh(Date.now());
      if (asking || store.roads.length > ROADS.few) return;
      asking = true;
      const { roads } = await askRoads(ROADS.most - store.roads.length);
      asking = false;
      if (!roads) return;
      store.roads.push(...roads);
      save(store);
    },

    // The one that has waited longest. Without any, the road is the phone's own: its gold and levels count all the same.
    next() {
      store.roads = fresh(Date.now());
      const ticket = store.roads.shift() ?? null;
      this.fill();
      return { ticket, seed: ticket?.seed ?? freshSeed() };
    },
  };
}
