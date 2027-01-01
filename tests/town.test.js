import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGenerator } from '../src/sim/generation.js';
import { createSimulation } from '../src/sim/simulation.js';
import { QUEST, ROYAL, WORLD } from '../src/data/config.js';
import { HEROES, BUILDINGS, TIERS, STEPS, heroById, buildingById, pickupKind, gatherFrom } from '../src/data/heroes.js';
import { build, buildingState, recruit, heroState, upgradeTier, nextTier, buildable, readyPeople, settleParty, lead, swapIn, tradePlaces, leaveParty, joinParty, partySize, worksList, trade, wanting, rankNeeds } from '../src/sim/progress.js';
import { bank, hopTo, distanceToNext } from './helpers.js';

const rich = { gold: 9999, wood: 9999, stone: 9999, prestige: 999 };
const fresh = () => ({ gold: 0, wood: 0, stone: 0, prestige: 0, tier: 0, built: [], recruited: ['lance'], hero: 'lance', party: ['lance'] });

test('royal arches are straight through, never on a gate, and keep their cadence', () => {
  for (const seed of [3, 41, 977, 123457]) {
    const g = createGenerator(seed);
    const arches = [];
    for (let n = 0; n < 440; n++) {
      const p = g.get(n);
      if (!p.royal) continue;
      arches.push(n);
      assert.notEqual(p.kind, 'gate');
      assert.ok(n >= ROYAL.minIndex);
      assert.equal(g.get(n + 1).axis, p.axis, `seed ${seed} arch ${n} must be straight`);
      assert.notEqual(n % WORLD.platformsPerWorld, 0);
      assert.equal(p.pickup, false);
      g.release(n - 4);
    }
    assert.ok(arches.length > 25 && arches.at(-1) < QUEST.last, `seed ${seed}: ${arches.length} arches`);
    for (let i = 1; i < arches.length; i++) assert.ok(arches[i] - arches[i - 1] >= ROYAL.every[0]);
  }
});

test('arches and pickups never change the layout', () => {
  const g = createGenerator(42);
  const xs = [];
  for (let i = 0; i < 300; i++) xs.push(g.get(i).x + g.get(i).z * 1000);
  const h = createGenerator(42);
  for (let i = 0; i < 300; i++) assert.equal(h.get(i).x + h.get(i).z * 1000, xs[i]);
});

test('buildings set what a bundle is worth, and heroes never do', () => {
  assert.deepEqual(gatherFrom([]), { wood: 0, stone: 0 });
  assert.deepEqual(gatherFrom(['woodworks']), { wood: 2, stone: 0 });
  assert.deepEqual(gatherFrom(['woodworks', 'lumbermill']), { wood: 4, stone: 0 });
  assert.deepEqual(gatherFrom(['woodworks', 'stoneworks']), { wood: 2, stone: 2 });
  assert.deepEqual(gatherFrom(['woodworks', 'lumbermill', 'stoneworks', 'quarry']), { wood: 4, stone: 4 });
  for (const h of HEROES) assert.deepEqual(Object.keys(h).sort(), ['cost', 'id', 'name', 'needs', 'skin'], h.id);
});

test('landing on a pickup platform banks its material, landing under an arch pays prestige', () => {
  let sawArch = false;
  for (const built of [[], ['woodworks'], ['woodworks', 'stoneworks'], ['woodworks', 'lumbermill', 'stoneworks', 'quarry']]) {
    const sim = createSimulation(2024);
    sim.setGather(gatherFrom(built));
    let picks = 0;
    for (let i = 0; i < 40; i++) {
      const target = sim.gen.get(sim.cur + 1);
      const ev = hopTo(sim, distanceToNext(sim));
      const land = ev.find((e) => e.type === 'land');
      assert.ok(land && land.kind === 'perfect');
      const pick = ev.find((e) => e.type === 'pickup');
      assert.equal(!!pick, target.pickup && built.length > 0);
      if (pick) {
        picks += 1;
        assert.equal(pick.material, pickupKind(sim.gather, target.index));
        assert.equal(pick.amount, sim.gather[pick.material]);
        assert.ok(pick.amount > 0);
      }
      const arch = ev.find((e) => e.type === 'arch');
      assert.equal(!!arch, target.royal);
      if (arch) {
        sawArch = true;
        assert.equal(arch.amount, ROYAL.prestige + ROYAL.perfectBonus);
      }
    }
    assert.equal(picks > 0 && sim.haul.wood > 0, built.length > 0);
    assert.equal(sim.haul.stone > 0, built.includes('stoneworks'));
  }
  assert.ok(sawArch);
});

test('a building grows on its own plot, after the one it grows from', () => {
  const s = { ...fresh(), ...rich, tier: 2 };
  assert.equal(buildingState(s, 'quarry'), 'locked');
  assert.equal(buildingState(s, 'lumbermill'), 'locked');
  for (const id of ['woodworks', 'stoneworks', 'lumbermill', 'quarry']) assert.equal(build(s, id).ok, true, id);
});

// Buys each step in the order the list gives them, with exactly what it costs.
test('every step can be bought in order, and never asks for something not yet found', () => {
  const s = fresh();
  for (const id of STEPS) {
    const rank = id.startsWith('rank');
    const cost = rank ? nextTier(s).cost : buildingById(id).cost;
    const gather = gatherFrom(s.built);
    for (const res of ['wood', 'stone']) assert.ok(!cost[res] || gather[res] > 0, `${id} asks for ${res} too soon`);
    bank(s, cost);
    if (id === 'beacon') s.grail = true;
    if (id === 'roundTable') s.recruited = HEROES.map((h) => h.id).filter((h) => h !== 'arthur');
    assert.equal(worksList(s).ahead[0], id);
    assert.equal((rank ? upgradeTier(s) : build(s, id)).ok, true, id);
  }
  assert.deepEqual(worksList(s).ahead, []);
  assert.deepEqual([s.gold, s.wood, s.stone], [0, 0, 0]);
});

test('the first building takes only gold, and little of it', () => {
  assert.equal(STEPS[0], 'woodworks');
  assert.deepEqual(Object.keys(buildingById('woodworks').cost), ['gold']);
});

test('results carry the haul', () => {
  const sim = createSimulation(5);
  hopTo(sim, distanceToNext(sim) + 1.6);
  let res = null;
  for (let i = 0; i < 120 && !res; i++) {
    sim.step();
    sim.drain((e) => { if (e.type === 'results') res = e; });
  }
  assert.ok(res && res.haul && 'wood' in res.haul && 'prestige' in res.haul);
});

test('tiers run Hamlet, Village, Town, City, Kingdom', () => {
  assert.deepEqual(TIERS.map((t) => t.name), ['Hamlet', 'Village', 'Town', 'City', 'Kingdom']);
  const s = fresh();
  assert.equal(upgradeTier(s).ok, false);
  bank(s, rich);
  assert.equal(upgradeTier(s).reason, 'building');
  // Every building listed before a rank has to stand first.
  for (const id of STEPS.filter((x) => x !== 'beacon' && x !== 'tower' && x !== 'roundTable')) {
    if (id.startsWith('rank')) assert.equal(upgradeTier(s).tier, Number(id.slice(4)));
    else {
      assert.equal(rankNeeds(s), id);
      assert.equal(upgradeTier(s).reason, 'building', id);
      s.built.push(id);
    }
  }
  assert.equal(nextTier(s), null);
  assert.equal(upgradeTier(s).reason, 'top');
});

test('buildings need their tier and their cost, and are built once', () => {
  const s = fresh();
  assert.equal(buildingState(s, 'woodworks'), 'short');
  assert.equal(buildingState(s, 'tiltyard'), 'locked');
  bank(s, buildingById('woodworks').cost);
  assert.equal(build(s, 'woodworks').ok, true);
  assert.equal(s.gold, 0);
  assert.equal(build(s, 'woodworks').reason, 'built');
  assert.equal(build(s, 'tiltyard').reason, 'tier');
});

test('the Round Table Hall waits for everyone but Arthur, but stays where it already stands', () => {
  const others = HEROES.map((h) => h.id).filter((id) => id !== 'arthur');
  const s = { ...fresh(), tier: 4, recruited: others.slice(0, -1) };
  bank(s, buildingById('roundTable').cost);
  assert.equal(buildingState(s, 'roundTable'), 'locked');
  assert.equal(heroState(s, 'arthur'), 'locked');
  s.recruited = others;
  assert.equal(build(s, 'roundTable').ok, true);
  assert.notEqual(heroState(s, 'arthur'), 'locked');
  assert.equal(buildingState({ ...fresh(), built: ['roundTable'] }, 'roundTable'), 'built');
});

test('recruiting needs the building and the price, and fills the party while there is room', () => {
  const s = { ...fresh(), tier: 1 };
  assert.equal(heroState(s, 'galahop'), 'locked');
  s.built.push('tiltyard', 'smithy', 'stables');
  assert.equal(heroState(s, 'galahop'), 'short');
  bank(s, rich);
  assert.equal(readyPeople(s), 3);
  assert.equal(recruit(s, 'galahop').ok, true);
  assert.equal(s.prestige, rich.prestige - heroById('galahop').cost.prestige);
  assert.equal(s.gold, rich.gold, 'people are never paid for in gold');
  assert.deepEqual(s.party, ['lance', 'galahop']);
  recruit(s, 'percivault');
  assert.deepEqual(s.party, ['lance', 'galahop'], 'two places in a Village');
  s.tier = 2;
  settleParty(s);
  assert.deepEqual(s.party, ['lance', 'galahop', 'percivault'], 'the Town opens a third');
  recruit(s, 'bounceivere');
  assert.equal(s.party.length, 3);
  assert.equal(swapIn(s, 'bounceivere', 'lance'), true);
  assert.deepEqual(s.party, ['bounceivere', 'galahop', 'percivault']);
  assert.equal(s.hero, 'bounceivere');
  assert.equal(swapIn(s, 'merlin', 'galahop'), false, 'not recruited');
  assert.equal(lead(s, 'percivault'), true);
  assert.deepEqual(s.party, ['percivault', 'bounceivere', 'galahop']);
  assert.equal(lead(s, 'lance'), false, 'not in the party');
  const [first, second, ...others] = s.party;
  assert.equal(tradePlaces(s, 0, 1), true);
  assert.deepEqual([s.party, s.hero], [[second, first, ...others], second]);
  assert.equal(tradePlaces(s, 0, 7), false, 'nobody there');
  assert.equal(tradePlaces(s, 1, 0), true);
});

test('a party made smaller stays so until the player adds someone', () => {
  const s = { ...fresh(), ...rich, tier: 1, built: ['tiltyard', 'smithy'], recruited: ['lance', 'galahop'], party: ['lance', 'galahop'] };
  assert.equal(leaveParty(s, 'lance'), true);
  assert.deepEqual([s.party, s.hero], [['galahop'], 'galahop']);
  assert.equal(leaveParty(s, 'galahop'), false, 'someone always rides');
  recruit(s, 'percivault');
  s.tier = 2;
  settleParty(s);
  assert.deepEqual(s.party, ['galahop']);
  assert.equal(joinParty(s, 'percivault'), true);
  settleParty(s);
  assert.deepEqual(s.party, ['galahop', 'percivault']);
  assert.equal(joinParty(s, 'lance'), true);
  assert.equal(s.places, 0, 'full again, so new places fill by themselves');
  assert.equal(joinParty(s, 'merlin'), false);
});

test('the party grows with the first two ranks and stops at three', () => {
  assert.deepEqual(TIERS.map((t, tier) => partySize({ tier })), [1, 2, 3, 3, 3]);
});

test('every hero but the first needs a real building, and King Arthur comes last', () => {
  const ids = new Set(BUILDINGS.map((b) => b.id));
  for (const h of HEROES.slice(1)) assert.ok(ids.has(h.needs), h.id);
  const arthur = heroById('arthur');
  assert.equal(BUILDINGS.find((b) => b.id === arthur.needs).tier, TIERS.length - 1);
});

test('the count is of everything that can be built and paid for, the next rank included', () => {
  const save = fresh();
  assert.deepEqual(buildable(save), []);
  save.gold = 15;
  assert.deepEqual(buildable(save), ['woodworks']);
  build(save, 'woodworks');
  bank(save, TIERS[1].cost);
  assert.deepEqual(buildable(save), ['market']);
  bank(save, buildingById('market').cost);
  build(save, 'market');
  assert.deepEqual(buildable(save), ['rank1']);
});

test('the Beacon waits for the Grail and then costs nothing', () => {
  assert.equal(BUILDINGS.at(-1).id, 'beacon');
  const save = fresh();
  assert.equal(buildingState({ ...save, ...rich, tier: 4 }, 'beacon'), 'locked');
  save.grail = true;
  assert.deepEqual(buildable(save), ['beacon']);
  assert.equal(build(save, 'beacon').ok, true);
  assert.deepEqual(buildable(save), []);
});

test('the Market sells a work just what it lacks, and then it can be built', () => {
  const s = { ...fresh(), tier: 2, gold: 400, wood: 3, built: ['woodworks', 'stoneworks', 'tiltyard'] };
  assert.equal(trade(s, 'smithy').ok, false, 'not before the Market stands');
  s.built.push('market');
  assert.equal(trade(s, 'vault').reason, 'goods', 'not for a work that is not open yet');
  assert.deepEqual(trade(s, 'smithy'), { ok: true, goods: { wood: 9, stone: 6 }, price: 36 });
  assert.deepEqual([s.gold, s.wood, s.stone], [364, 12, 6]);
  assert.equal(trade(s, 'smithy').reason, 'goods', 'nothing more is wanted');
  assert.equal(build(s, 'smithy').ok, true);
});

test('there is no trade without gold left over for the work itself', () => {
  const s = { ...fresh(), tier: 2, gold: 91, built: ['woodworks', 'stoneworks', 'market'] };
  assert.equal(trade(s, 'smithy').reason, 'cost');
  assert.equal(s.gold, 91);
  s.gold = 92;
  assert.equal(trade(s, 'smithy').ok, true);
  assert.equal(build(s, 'smithy').ok, true);
  assert.equal(s.gold, 0);
});

// A first run that ends with the Grail must be worth it: the gold goes a long way at once.
test('the gold of a Grail won on the first run builds the town up to a City', () => {
  const s = { ...fresh(), gold: 1000 + QUEST.last };
  for (const id of STEPS) {
    const rank = id.startsWith('rank');
    const want = wanting(s).find((w) => w.id === id);
    if (want && !trade(s, id).ok) break;
    if (!(rank ? upgradeTier(s) : build(s, id)).ok) break;
  }
  assert.ok(s.tier >= 3, `a ${TIERS[s.tier].name}`);
  assert.ok(s.tier < 4, 'but the Kingdom still takes more quests');
});
