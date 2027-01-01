import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createShop } from '../src/platform/shop.js';

const IDS = ['gift_crust', 'gift_pie', 'gift_feast'];

// A store that does as it is told, and remembers what was asked of it.
function pretend({ fails = null, owned = [], priced = IDS, paid = {} } = {}) {
  const asked = { bought: [], consumed: [] };
  return {
    asked,
    getProducts: async () => ({ products: [...priced].reverse().map((identifier) => ({ identifier, priceString: `${identifier} costs` })) }),
    async purchaseProduct(options) {
      asked.bought.push(options);
      if (fails) throw fails;
      return paid;
    },
    getPurchases: async () => ({ purchases: owned }),
    addListener: (event, fn) => void (asked.hears = fn),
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

// A shop that writes down the proofs it hands on.
function heard(options) {
  const store = pretend(options);
  const shop = shopOf(store);
  const proofs = [];
  shop.listen((proof, old) => proofs.push(old ? [proof, 'old'] : proof));
  return { store, shop, proofs };
}

test('the proof of a gift is handed on, from either store', async () => {
  const apple = heard({ paid: { productIdentifier: 'gift_pie', transactionId: '7', jwsRepresentation: 'a.b.c' } });
  await apple.shop.give(1);
  assert.deepEqual(apple.proofs, [{ store: 'apple', gift: 'gift_pie', proof: 'a.b.c' }]);
  const google = heard({ paid: { productIdentifier: 'gift_crust', purchaseState: '1', purchaseToken: 'tok' } });
  await google.shop.give(0);
  assert.deepEqual(google.proofs, [{ store: 'google', gift: 'gift_crust', proof: 'tok' }]);
});

test('a gift paid later brings its proof too, and one not yet paid brings none', async () => {
  const late = heard({ owned: [{ productIdentifier: 'gift_pie', purchaseState: '1', purchaseToken: 'late' }] });
  await late.shop.settle();
  late.store.asked.hears({ productIdentifier: 'gift_feast', jwsRepresentation: 'x.y.z' });
  late.store.asked.hears({ productIdentifier: 'gift_feast', purchaseState: '2', purchaseToken: 'waits' });
  late.store.asked.hears({ productIdentifier: 'something_else', jwsRepresentation: 'q' });
  assert.deepEqual(late.proofs.map((p) => p.proof), ['late', 'x.y.z']);
});

test('of the old gifts Apple still knows, the newest that was not paid back is handed on as an old one', async () => {
  const gift = (purchaseDate, jwsRepresentation, more) => ({ productIdentifier: 'gift_crust', purchaseDate, jwsRepresentation, ...more });
  const { shop, proofs } = heard({ owned: [gift('2027-01-02', 'a'), gift('2027-03-01', 'b'), gift('2027-04-01', 'c', { revocationDate: '2027-04-02' })] });
  assert.deepEqual(await shop.settle(), []);
  assert.deepEqual(proofs, [[{ store: 'apple', gift: 'gift_crust', proof: 'b' }, 'old']]);
});
