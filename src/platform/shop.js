// Gifts paid through the phone's own store. `store` is the plugin that talks to it, and `ids` are the gifts as they are
// called there, from the least to the most.
const CHANGED_MIND = /cancel/i;
const NOT_YET = /pending/i;
// What Google calls a payment that has gone through.
const PAID = '1';

// What the store hands out to show that a gift was paid, for the leaderboard's server to check: Apple's signed slip, or
// Google's token. Null if there is none.
export function proofOf({ productIdentifier: gift, jwsRepresentation, purchaseToken, purchaseState, revocationDate } = {}) {
  if (jwsRepresentation) return revocationDate ? null : { store: 'apple', gift, proof: jwsRepresentation };
  return purchaseToken && purchaseState === PAID ? { store: 'google', gift, proof: purchaseToken } : null;
}

export function createShop(store, ids, productType) {
  let onProof = () => {};
  const tell = (paid, old) => {
    const proof = ids.includes(paid?.productIdentifier) && proofOf(paid);
    if (proof) onProof(proof, old);
  };

  const shop = {
    // `fn` gets the proof of every gift from here on, also of one that is paid later. With `true` beside it, it is an old one.
    listen(fn) {
      onProof = fn;
      store.addListener('transactionUpdated', (paid) => tell(paid));
    },

    // What each costs, as the store words it in the player's own money, or null if it cannot be reached.
    async prices() {
      try {
        const { products } = await store.getProducts({ productIdentifiers: ids, productType });
        const all = ids.map((id) => products.find((p) => p.identifier === id)?.priceString);
        return all.every(Boolean) ? all : null;
      } catch {
        return null;
      }
    },

    // 'given' once paid, 'kept' if the player thought better of it, 'later' if the payment takes a while, as with cash,
    // and 'away' if it did not work.
    async give(i) {
      try {
        const paid = await store.purchaseProduct({ productIdentifier: ids[i], productType, quantity: 1, isConsumable: true });
        tell(paid);
        return 'given';
      } catch (e) {
        const why = `${e?.code} ${e?.message}`;
        if (CHANGED_MIND.test(why)) return 'kept';
        if (NOT_YET.test(why)) return 'later';
        // It may have been paid all the same, or an earlier one stands in the way.
        return (await shop.settle()).includes(ids[i]) ? 'given' : 'away';
      }
    },

    // Google gives the money back after three days, and lets nobody give the same again, until a gift is taken in. One
    // that was paid later, or while the game was closing, is taken in here. Gives which ones there were. Apple has no such thing, but
    // it may still know of old gifts, which brings the badge back on a new phone (docs/badge.md).
    async settle() {
      const taken = [];
      try {
        const { purchases } = await store.getPurchases({ productType });
        const [last] = purchases.filter((p) => ids.includes(p.productIdentifier) && p.jwsRepresentation && !p.revocationDate).sort((a, b) => (a.purchaseDate < b.purchaseDate ? 1 : -1));
        if (last) tell(last, true);
        for (const paid of purchases) {
          const { productIdentifier, purchaseState, purchaseToken } = paid;
          if (!ids.includes(productIdentifier) || purchaseState !== PAID || !purchaseToken) continue;
          await store.consumePurchase({ purchaseToken });
          taken.push(productIdentifier);
          tell(paid);
        }
      } catch { /* next time */ }
      return taken;
    },
  };
  return shop;
}
