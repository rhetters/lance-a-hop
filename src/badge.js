// The Contributor badge, between the store and the leaderboard's server. The proof of a gift waits in the save, apart from the
// name, and the server gives the badge for it (docs/badge.md). Without an answer it is asked again the next time the game starts.
import { save } from './platform/save.js';

export function createBadge({ store, send, keepSave = save }) {
  async function ask() {
    const key = store.boardKey;
    if (!store.giftProof || !key) return;
    const { badge } = await send(store);
    // The name may have been removed in the meantime.
    if (badge !== true || store.boardKey !== key) return;
    store.badge = true;
    keepSave(store);
  }

  return {
    // After a name has been chosen, and when the game starts.
    offer: async () => {
      if (!store.badge) await ask();
    },

    // The newest gift takes the place of the one before. An `old` one, found again in the phone's store, only fills an empty place.
    async keep(proof, old = false) {
      if (old && store.giftProof) return;
      store.giftProof = proof;
      keepSave(store);
      await ask();
    },
  };
}
