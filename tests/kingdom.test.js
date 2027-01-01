import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EARNED, KINGDOM } from '../src/data/kingdom.js';
import { BUILDINGS, HEROES } from '../src/data/heroes.js';
import { RES, giveTo, mayGive, mostEarned, newKingdom, nothing, openStep, timeLeft, withGifts } from '../src/sim/kingdom.js';
import { emptyTally } from '../src/sim/record.js';
import { handle } from '../server/board.js';
import { localDatabase } from '../server/local.js';
import { idOf } from '../server/riders.js';

const rich = () => ({ gold: 1e8, wood: 1e8, stone: 1e8, prestige: 1e8 });
const NEEDS = KINGDOM[0].needs;

test('only those with the Grail, every building and every person may give', () => {
  const save = { grail: true, built: BUILDINGS.map((b) => b.id), recruited: HEROES.map((h) => h.id) };
  assert.ok(mayGive(save));
  assert.ok(!mayGive({ ...save, grail: false }));
  assert.ok(!mayGive({ ...save, built: save.built.slice(1) }));
  assert.ok(!mayGive({ ...save, recruited: save.recruited.slice(1) }));
});

test('a gift takes no more than the player has, than there is room for, or than the server allows', () => {
  const kingdom = newKingdom();
  kingdom.may.stone = 12;
  const save = { ...rich(), wood: 7 };
  assert.equal(giveTo(kingdom, save, 'wood', 50).given, 7);
  assert.equal(save.wood, 0);
  assert.equal(giveTo(kingdom, save, 'wood', 50).given, 0);
  assert.equal(giveTo(kingdom, save, 'stone', 50).given, 12);
  assert.equal(giveTo(kingdom, save, 'gold', 1e6).given, NEEDS.gold);
  assert.equal(save.gold, 1e8 - NEEDS.gold);
  assert.deepEqual(kingdom.own, kingdom.filled);
});

test('a step is done when all four are full, and after the last there is nothing to give to', () => {
  const kingdom = newKingdom();
  const save = rich();
  for (const [i, step] of KINGDOM.entries()) {
    const grew = RES.map((res) => giveTo(kingdom, save, res, step.needs[res]).grew);
    assert.deepEqual(grew, [false, false, false, true]);
    assert.equal(kingdom.step, i + 1);
    assert.equal(kingdom.filled.gold, 0);
  }
  assert.equal(openStep(kingdom), null);
  assert.deepEqual(giveTo(kingdom, save, 'gold', 100), { given: 0, grew: false });
});

test('gifts on their way are already seen in the bars', () => {
  const told = { ...newKingdom(), may: rich() };
  const seen = withGifts(told, [{ step: 0, ...nothing(), gold: 40 }]);
  assert.deepEqual([seen.filled.gold, seen.own.gold, seen.may.gold], [40, 40, 1e8 - 40]);
  assert.equal(told.filled.gold, 0);
  assert.equal(withGifts(told, [{ step: 0, ...NEEDS }, { step: 1, ...nothing(), wood: 3 }]).filled.wood, 3);
});

const KEYS = ['a', 'b', 'c'].map((c) => c.repeat(32));
const mark = (n) => n.toString(16).padStart(32, '0');

// A server with players who have ridden much, each with this tally.
async function server(more = { runs: 400, farthest: 400, gold: 3000, flags: 9000, grails: 5 }) {
  const db = localDatabase();
  for (const key of KEYS) await db.prepare('INSERT INTO riders (id, name, hero, tally, since) VALUES (?, ?, ?, ?, ?)').bind(await idOf(key), '[0,1,2]', 'lance', JSON.stringify({ ...emptyTally(), ...more }), 0).run();
  const ask = async (path, body) => {
    const res = await handle(new Request(`http://x${path}`, { method: 'POST', body: JSON.stringify(body) }), db);
    return { status: res.status, ...(await res.json()) };
  };
  const give = (key, n, gift, step = 0) => ask('/gift', { key, name: [0, 1, 2], hero: 'lance', mark: mark(n), step, gift: { ...nothing(), ...gift } });
  return { ask, give };
}

test('the server adds up what all give, and tells each their own part', async () => {
  const { ask, give } = await server();
  await give(KEYS[0], 1, { gold: 100, wood: 20 });
  const { took, kingdom } = await give(KEYS[1], 2, { gold: 50 });
  assert.equal(took.gold, 50);
  assert.deepEqual([kingdom.filled.gold, kingdom.filled.wood, kingdom.own.gold, kingdom.own.wood], [150, 20, 50, 0]);
  const looker = await ask('/kingdom', {});
  assert.deepEqual([looker.filled.gold, looker.own.gold, looker.may.gold], [150, 0, 0]);
});

test('a gift sent twice counts once and gets the same answer', async () => {
  const { give } = await server();
  const first = await give(KEYS[0], 1, { gold: 100 });
  const again = await give(KEYS[0], 1, { gold: 100 });
  assert.deepEqual(again, first);
  assert.equal((await give(KEYS[1], 1, { gold: 5 })).kingdom.filled.gold, 105, 'marks of two players do not mix');
});

test('many at once never overfill a bar, and nothing is lost', async () => {
  const { ask, give } = await server();
  const gifts = await Promise.all([...Array(30).keys()].map((n) => give(KEYS[n % 3], n, { gold: 30_000 })));
  assert.equal(gifts.reduce((sum, g) => sum + g.took.gold, 0), NEEDS.gold);
  assert.equal((await ask('/kingdom', {})).filled.gold, NEEDS.gold);
});

test('a full step opens the next, late gifts come back, and after the last nothing is taken', async () => {
  const { give } = await server({ runs: 40_000, farthest: 400, gold: 9000, flags: 900_000, grails: 5 });
  const { kingdom } = await give(KEYS[0], 1, NEEDS);
  assert.deepEqual([kingdom.step, kingdom.filled.gold, kingdom.own.gold], [1, 0, 0]);
  const late = await give(KEYS[1], 2, { gold: 10 });
  assert.deepEqual([late.took.gold, late.kingdom.step, late.kingdom.filled.gold], [0, 1, 0]);
  for (const step of [1, 2]) assert.equal((await give(KEYS[0], 2 + step, KINGDOM[step].needs, step)).kingdom.step, step + 1);
  assert.equal((await give(KEYS[0], 5, { gold: 10 }, 3)).status, 400);
});

test('nobody gives more than they can have earned', async () => {
  const { ask, give } = await server({ runs: 2, farthest: 50, gold: 100, flags: 4 });
  const most = mostEarned({ ...emptyTally(), runs: 2, farthest: 50, gold: 100, flags: 4 });
  assert.equal(most.gold, 200 * EARNED.times);
  assert.deepEqual((await give(KEYS[0], 1, { gold: 9999, prestige: 9999 })).took, { ...nothing(), gold: most.gold, prestige: most.prestige });
  assert.equal((await give(KEYS[0], 2, { gold: 9999 })).took.gold, 0);
  assert.equal((await ask('/kingdom', { key: KEYS[0] })).may.gold, 0);
  assert.equal((await give('d'.repeat(32), 1, { gold: 9999 })).took.gold, 0, 'a new name brings nothing');
});

test('nonsense is refused, and leaving keeps the total but not whose it was', async () => {
  const { ask, give } = await server();
  const fine = { key: KEYS[0], name: [0, 1, 2], hero: 'lance', mark: mark(1), step: 0, gift: { ...nothing(), gold: 5 } };
  for (const bad of [{ key: 'x' }, { mark: 'x' }, { step: 1 }, { step: -1 }, { step: '0' }, { step: 9 }, { gift: null }, { gift: nothing() }, { gift: { ...nothing(), gold: -5 } }, { gift: { ...nothing(), gold: 1.5 } }, { gift: { gold: 5 } }]) {
    assert.equal((await ask('/gift', { ...fine, ...bad })).status, 400, JSON.stringify(bad));
  }
  await give(KEYS[0], 1, { gold: 70 });
  await ask('/leave', { key: KEYS[0] });
  const { filled, own } = await ask('/kingdom', { key: KEYS[0] });
  assert.deepEqual([filled.gold, own.gold], [70, 0]);
});

test('the countdown of the first step ends with February 2027', () => {
  assert.equal(new Date(KINGDOM[0].until).toISOString(), '2027-03-01T00:00:00.000Z');
});

test('a countdown is told in words, until it has run out', () => {
  const at = (days, hours, minutes) => timeLeft(((days * 24 + hours) * 60 + minutes) * 60_000, 0);
  assert.deepEqual([at(12, 3, 5), at(1, 1, 0), at(2, 0, 9), at(0, 5, 59), at(0, 0, 1), at(0, 0, 0), timeLeft(null, 0)], ['12 days 3 hours', '1 day 1 hour', '2 days', '5 hours', '1 minute', '', '']);
  assert.equal(timeLeft(90_000_000, 0, false), '1 day');
});
