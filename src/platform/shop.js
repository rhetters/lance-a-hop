// Gifts paid through the phone's own store. `store` is the plugin that talks to it, and `ids` are the gifts as they are
// called there, from the least to the most.
const CHANGED_MIND = /cancel/i;
const NOT_YET = /pending/i;
// What Google calls a payment that has gone through.
const PAID = '1';

export function createShop(store, ids, productType) {
  const shop = {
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
        await store.purchaseProduct({ productIdentifier: ids[i], productType, quantity: 1, isConsumable: true });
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
    // that was paid later, or while the game was closing, is taken in here. Apple has no such thing. Gives which ones there were.
    async settle() {
      const taken = [];
      try {
        const { purchases } = await store.getPurchases({ productType });
        for (const { productIdentifier, purchaseState, purchaseToken } of purchases) {
          if (!ids.includes(productIdentifier) || purchaseState !== PAID || !purchaseToken) continue;
          await store.consumePurchase({ purchaseToken });
          taken.push(productIdentifier);
        }
      } catch { /* next time */ }
      return taken;
    },
  };
  return shop;
}
