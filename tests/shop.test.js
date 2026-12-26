import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShop } from '../src/platform/shop.js';

const IDS = ['gift_crust', 'gift_pie', 'gift_feast'];

// A store that does as it is told, and remembers what was asked of it.
function pretend({ fails = null, owned = [], priced = IDS } = {}) {
  const asked = { bought: [], consumed: [] };
  return {
    asked,
    getProducts: async () => ({ products: [...priced].reverse().map((identifier) => ({ identifier, priceString: `${identifier} costs` })) }),
    async purchaseProduct(options) {
      asked.bought.push(options);
      if (fails) throw fails;
      return {};
    },
    getPurchases: async () => ({ purchases: owned }),
    consumePurchase: async ({ purchaseToken }) => void asked.consumed.push(purchaseToken),
  };
}
const shopOf = (store) => createShop(store, IDS, 'inapp');
const failure = (message, code) => Object.assign(new Error(message), { code });

test('the prices are the store\'s own words, from the least to the most', async () => {
  assert.deepEqual(await shopOf(pretend()).prices(), IDS.map((id) => `${id} costs`));
});

test('without all three gifts, or without a store, there are no prices', async () => {
  assert.equal(await shopOf(pretend({ priced: IDS.slice(1) })).prices(), null);
  assert.equal(await shopOf({ getProducts: async () => { throw new Error('no store'); } }).prices(), null);
});

test('a gift is bought once for each time it is given, and can be given again', async () => {
  const store = pretend();
  assert.equal(await shopOf(store).give(1), 'given');
  assert.equal(store.asked.bought.length, 1);
  assert.equal(store.asked.bought[0].productIdentifier, 'gift_pie');
  assert.equal(store.asked.bought[0].isConsumable, true);
});

test('nobody is thanked who changed their mind, on either phone', async () => {
  assert.equal(await shopOf(pretend({ fails: failure('Purchase failed', 'USER_CANCELED') })).give(0), 'kept');
  assert.equal(await shopOf(pretend({ fails: failure('User cancelled') })).give(0), 'kept');
});

test('a slow payment is told apart from one that failed', async () => {
  assert.equal(await shopOf(pretend({ fails: failure('Purchase is pending', 'PURCHASE_PENDING') })).give(0), 'later');
  assert.equal(await shopOf(pretend({ fails: failure('Transaction pending') })).give(0), 'later');
  assert.equal(await shopOf(pretend({ fails: failure('No network', 'NETWORK_ERROR') })).give(0), 'away');
});

test('a gift that was paid but not taken in is taken in, and thanked for', async () => {
  const owned = [{ productIdentifier: 'gift_crust', purchaseState: '1', purchaseToken: 'a' }];
  const store = pretend({ fails: failure('Already owned', 'ITEM_ALREADY_OWNED'), owned });
  assert.equal(await shopOf(store).give(0), 'given');
  assert.deepEqual(store.asked.consumed, ['a']);
});

test('one still waiting to be paid is left alone', async () => {
  const store = pretend({ owned: [{ productIdentifier: 'gift_pie', purchaseState: '2', purchaseToken: 'b' }] });
  assert.deepEqual(await shopOf(store).settle(), []);
  assert.deepEqual(store.asked.consumed, []);
});
