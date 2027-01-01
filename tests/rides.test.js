import test from 'node:test';
import assert from 'node:assert/strict';
import { createPost } from '../src/rides.js';

const post = (rides, answerOf) => {
  const tried = [];
  const told = [];
  const store = { boardKey: 'k' };
  const send = createPost({
    store, rides, keep() {}, told: (a) => told.push(a),
    send: async (_, ride) => (tried.push(ride), answerOf(ride)),
  });
  return { send, tried, told, store };
};
const ok = { score: 1 };
const away = { error: 'away' };
const broke = { error: 'away', broke: true };

test('without a connection every ride waits, in its order', async () => {
  const rides = ['a', 'b'];
  const { send, tried } = post(rides, () => away);
  await send();
  assert.deepEqual([rides, tried], [['a', 'b'], ['a']]);
});

test('a ride that the server breaks on waits behind the others and holds none of them up', async () => {
  const rides = ['long', 'a', 'b'];
  const { send, tried, told } = post(rides, (r) => (r === 'long' ? broke : ok));
  await send();
  assert.deepEqual([rides, tried, told.length], [['long'], ['long', 'a', 'b'], 2]);
});

test('a server that breaks on everything is asked twice, not for every ride', async () => {
  const rides = ['a', 'b', 'c'];
  const { send, tried } = post(rides, () => broke);
  await send();
  assert.deepEqual([rides.length, tried], [3, ['a', 'b']]);
});

test('a refused ride is let go, and two calls at once send each ride once', async () => {
  const rides = ['a', 'b'];
  const { send, tried } = post(rides, (r) => (r === 'a' ? { error: 'refused', why: 'twice' } : ok));
  await Promise.all([send(), send()]);
  assert.deepEqual([rides, tried], [[], ['a', 'b']]);
});
