import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createReports, describe } from '../src/platform/reports.js';

const broken = (message, stack) => Object.assign(new TypeError(message), { stack });

test('a report says what broke and where, short and without addresses', () => {
  const chrome = broken('x is not a function', 'TypeError: x is not a function\n    at hop (https://a.test/assets/index-1.js:3:14)\n    at go (https://a.test/?debug#friend=SECRET:9:2)');
  assert.deepEqual(describe(chrome), { what: 'TypeError: x is not a function', where: 'at hop (assets/index-1.js:3:14) | at go (:9:2)' });
  assert.equal(describe(broken('x', 'hop@capacitor://localhost/assets/index-1.js:3:14\n@capacitor://localhost/b.js:1:1')).where, 'hop@assets/index-1.js:3:14 | @b.js:1:1');
  assert.equal(describe('bad wss://a.test/race/ABC234 for 0123456789abcdef0123456789abcdef').what, 'bad race for');
  const long = describe(broken('y'.repeat(999), `at ${'z'.repeat(999)}`));
  assert.deepEqual([long.what.length, long.where.length], [200, 300]);
  for (const odd of [undefined, null, 'text', 7, {}]) assert.equal(typeof describe(odd).what, 'string');
});

test('each kind is told once, and only a few in all', async () => {
  const sent = [];
  const report = createReports(async (r) => sent.push(r.what));
  for (const what of ['a', 'a', 'ResizeObserver loop limit exceeded', 'b', 'c', 'd', 'e']) await report(what);
  assert.deepEqual(sent, ['a', 'b', 'c']);
});

test('nothing is sent offline, nor after the server has said that it knows no such thing, and a lost one throws nothing', async () => {
  let sent = 0;
  let online = false;
  const report = createReports(async () => { sent += 1; return false; }, () => online);
  await report('a');
  assert.equal(sent, 0);
  online = true;
  await report('a');
  await report('b');
  assert.equal(sent, 1);
  await createReports(async () => { throw new Error('away'); })('a');
});
