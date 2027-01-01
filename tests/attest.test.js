import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createProver, withProof } from '../src/platform/attest.js';

// A phone, its memory and a server that all do as they should, unless told otherwise.
function world({ phone = {}, answers = {}, kept = '', patience = 1000 } = {}) {
  const log = [];
  const sent = [];
  const memory = { value: kept, get: async () => memory.value, set: async (v) => { memory.value = v; } };
  let n = 0;
  const does = {
    supported: async () => ({ yes: true }),
    make: async () => ({ id: `key${++n}` }),
    attest: async ({ challenge }) => ({ attestation: `vouched ${challenge}` }),
    sign: async ({ text }) => ({ assertion: `signed ${text}` }),
    ...phone,
  };
  const logged = Object.fromEntries(Object.entries(does).map(([k, f]) => [k, (x) => { log.push(k); return f(x); }]));
  const replies = { '/challenge': { challenge: 'c' }, '/attest': { ok: true }, ...answers };
  const ask = async (path, body) => { log.push(path); sent.push(body); return replies[path]; };
  return { log, sent, memory, replies, prover: createProver({ phone: logged, memory, ask, patience }) };
}
const failing = (code) => async () => { throw Object.assign(new Error('no'), { code }); };

test('the first ride makes a key and has it vouched for, and the next ones only sign', async () => {
  const { log, sent, prover, memory } = world();
  assert.deepEqual(await prover.prove('a', 'me'), { id: 'key1', assertion: 'signed a' });
  assert.deepEqual(log, ['supported', '/challenge', 'make', 'attest', '/attest', 'sign']);
  assert.deepEqual(sent[1], { key: 'me', id: 'key1', challenge: 'c', attestation: 'vouched c' });
  await prover.prove('b', 'me');
  assert.deepEqual(log.slice(6), ['sign']);
  const later = world({ kept: memory.value });
  await later.prover.prove('c', 'me');
  assert.deepEqual(later.log, ['sign']);
});

test('without support, or with a server that knows nothing of it, no key is made and it is not asked again', async () => {
  const old = world({ phone: { supported: async () => ({ yes: false }) } });
  const today = world({ answers: { '/challenge': { error: 'away', missing: true } } });
  for (const { prover, log } of [old, today]) {
    assert.equal(await prover.prove('a', 'me'), null);
    const before = log.length;
    assert.equal(await prover.prove('b', 'me'), null);
    assert.equal(log.length, before);
    assert.ok(!log.includes('make'));
  }
});

test('without a connection it is tried again with the next ride', async () => {
  const { prover, replies } = world({ answers: { '/challenge': { error: 'away' } } });
  assert.equal(await prover.prove('a', 'me'), null);
  replies['/challenge'] = { challenge: 'c' };
  assert.ok(await prover.prove('a', 'me'));
});

test('a key is kept when Apple is busy, and given up when it is no good', async () => {
  const busy = world({ phone: { attest: failing('busy') } });
  assert.equal(await busy.prover.prove('a', 'me'), null);
  assert.equal(JSON.parse(busy.memory.value).id, 'key1');
  for (const phone of [{ attest: failing('failed') }, { sign: failing('gone') }]) {
    const { prover, memory, log } = world({ phone });
    assert.equal(await prover.prove('a', 'me'), null);
    assert.equal(memory.value, '');
    await prover.prove('b', 'me');
    assert.equal(log.filter((l) => l === 'make').length, 1);
  }
});

test('another player gets another key, and so does one whose key the server has lost', async () => {
  const kept = JSON.stringify({ id: 'old', rider: 'me', known: true });
  const other = world({ kept });
  assert.equal((await other.prover.prove('a', 'you')).id, 'key1');
  const lost = world({ kept });
  await lost.prover.forget();
  assert.equal((await lost.prover.prove('a', 'me')).id, 'key1');
});

test('a phone that never answers does not hold up the ride', async () => {
  const { prover } = world({ phone: { sign: () => new Promise(() => {}) }, patience: 20 });
  assert.equal(await prover.prove('a', 'me'), null);
  assert.equal(await prover.prove('b', 'me'), null);
});

test('what is signed can be cut out of what is sent, letter for letter', () => {
  const text = JSON.stringify({ key: 'k', ride: { holds: [0.1, 1e-7], odd: ',"proof":' } });
  const sent = withProof(text, { id: 'a+/=', assertion: 'b' });
  assert.deepEqual(JSON.parse(sent), { ...JSON.parse(text), proof: { id: 'a+/=', assertion: 'b' } });
  assert.equal(`${sent.slice(0, sent.lastIndexOf(',"proof":'))}}`, text);
  assert.equal(withProof(text, null), text);
});
