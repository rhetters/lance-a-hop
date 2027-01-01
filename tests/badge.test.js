import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBadge } from '../src/badge.js';

const PROOF = { store: 'apple', gift: 'gift_pie', proof: 'a.b.c' };

// `answer` is what the server says. Today's does not know the badge and only gives an error.
function setUp(store, answer = { badge: true }) {
  const sent = [];
  const all = { boardKey: '', boardName: null, giftProof: null, badge: false, ...store };
  const badge = createBadge({
    store: all,
    keepSave() {},
    send: async ({ boardKey, giftProof }) => {
      sent.push([boardKey, giftProof.proof]);
      return typeof answer === 'function' ? answer(all) : answer;
    },
  });
  return { store: all, badge, sent };
}

test('a gift with a name brings the badge', async () => {
  const { store, badge, sent } = setUp({ boardKey: 'k' });
  await badge.keep(PROOF);
  assert.deepEqual(sent, [['k', 'a.b.c']]);
  assert.equal(store.badge, true);
});

test('without a name the proof waits for one', async () => {
  const { store, badge, sent } = setUp({});
  await badge.keep(PROOF);
  assert.equal(sent.length, 0);
  assert.deepEqual(store.giftProof, PROOF);
  store.boardKey = 'k';
  await badge.offer();
  assert.equal(store.badge, true);
});

test('give, change, remove, choose again: the badge comes back', async () => {
  const { store, badge, sent } = setUp({ boardKey: 'k' });
  await badge.keep(PROOF);
  await badge.offer();
  assert.equal(sent.length, 1, 'a changed name needs nothing');
  Object.assign(store, { boardKey: '', badge: false });
  await badge.offer();
  store.boardKey = 'k2';
  await badge.offer();
  assert.deepEqual(sent[1], ['k2', 'a.b.c']);
  assert.equal(store.badge, true);
});

test('a server that does not know the badge changes nothing, and the proof stays', async () => {
  const { store, badge } = setUp({ boardKey: 'k' }, { error: 'away' });
  await badge.keep(PROOF);
  assert.equal(store.badge, false);
  assert.deepEqual(store.giftProof, PROOF);
});

test('an answer for a name that is gone by then is let go', async () => {
  const { store, badge } = setUp({ boardKey: 'k' }, (s) => {
    s.boardKey = '';
    return { badge: true };
  });
  await badge.keep(PROOF);
  assert.equal(store.badge, false);
});

test('a new gift takes the place of the last one, and an old one does not', async () => {
  const { store, badge } = setUp({ giftProof: PROOF });
  await badge.keep({ ...PROOF, proof: 'old' }, true);
  assert.equal(store.giftProof.proof, 'a.b.c');
  await badge.keep({ ...PROOF, proof: 'new' });
  assert.equal(store.giftProof.proof, 'new');
});
