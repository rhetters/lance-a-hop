import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGenerator } from '../src/sim/generation.js';
import { createSimulation } from '../src/sim/simulation.js';
import { ROYAL, WORLD } from '../src/config.js';
import { HEROES, BUILDINGS, TIERS, heroById, pickupKind, gatherFrom } from '../src/heroes.js';
import { bank, build, buildingState, recruit, heroState, upgradeTier, nextTier, choose, buildNews, markSeen } from '../src/sim/progress.js';
import { hopTo, distanceToNext } from './helpers.js';

const fresh = () => ({ wood: 0, stone: 0, prestige: 0, tier: 0, built: [], recruited: ['lance'], hero: 'lance' });

test('royal arches are straight through, never on a gate, and keep their cadence', () => {
  for (const seed of [3, 41, 977, 123457]) {
    const g = createGenerator(seed);
    const arches = [];
    for (let n = 0; n < 3000; n++) {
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
    assert.ok(arches.length > 100, `seed ${seed}: ${arches.length} arches`);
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
  assert.deepEqual(gatherFrom([]), { wood: 1, stone: 0 });
  assert.deepEqual(gatherFrom(['lumbermill']), { wood: 2, stone: 0 });
  assert.deepEqual(gatherFrom(['stoneworks']), { wood: 1, stone: 1 });
  assert.deepEqual(gatherFrom(['lumbermill', 'stoneworks', 'quarry']), { wood: 2, stone: 2 });
  assert.deepEqual(gatherFrom(['quarry']), { wood: 1, stone: 0 });
  for (const h of HEROES) assert.deepEqual(Object.keys(h).sort(), ['cost', 'id', 'name', 'needs', 'skin'], h.id);
});

test('landing on a pickup platform banks its material, landing under an arch pays prestige', () => {
  let sawArch = false;
  for (const built of [[], ['lumbermill'], ['stoneworks'], ['lumbermill', 'stoneworks', 'quarry']]) {
    const sim = createSimulation(2024);
    sim.setGather(gatherFrom(built));
    let picks = 0;
    for (let i = 0; i < 40; i++) {
      const target = sim.gen.get(sim.cur + 1);
      const ev = hopTo(sim, distanceToNext(sim));
      const land = ev.find((e) => e.type === 'land');
      assert.ok(land && land.kind === 'perfect');
      const pick = ev.find((e) => e.type === 'pickup');
      assert.equal(!!pick, target.pickup);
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
    assert.ok(picks > 0 && sim.haul.wood > 0);
    assert.equal(sim.haul.stone > 0, built.includes('stoneworks'));
  }
  assert.ok(sawArch);
});

test('the quarry waits for the Stone Works', () => {
  const s = fresh();
  bank(s, { wood: 200, stone: 200 });
  upgradeTier(s);
  assert.equal(buildingState(s, 'quarry'), 'locked');
  assert.equal(build(s, 'stoneworks').ok, true);
  assert.equal(build(s, 'quarry').ok, true);
});

test('stone never blocks the road: everything before the first stone costs only wood', () => {
  const s = fresh();
  bank(s, { wood: 47 });
  for (const id of ['lumbermill', 'stoneworks']) assert.equal(build(s, id).ok, true);
  assert.equal(upgradeTier(s).ok, true);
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
  bank(s, { wood: 500, stone: 500, prestige: 500 });
  for (let t = 1; t < TIERS.length; t++) assert.equal(upgradeTier(s).tier, t);
  assert.equal(nextTier(s), null);
  assert.equal(upgradeTier(s).reason, 'top');
});

test('buildings need their tier and their cost, and are built once', () => {
  const s = fresh();
  assert.equal(buildingState(s, 'tower'), 'short');
  assert.equal(buildingState(s, 'bower'), 'locked');
  bank(s, { wood: 15 });
  assert.equal(build(s, 'tower').ok, true);
  assert.equal(s.wood, 0);
  assert.equal(build(s, 'tower').reason, 'built');
  assert.equal(build(s, 'bower').reason, 'tier');
});

test('recruiting needs the building and enough prestige, and only recruits can ride', () => {
  const s = fresh();
  assert.equal(heroState(s, 'merlin'), 'locked');
  assert.equal(choose(s, 'merlin'), false);
  bank(s, { wood: 15, prestige: 49 });
  build(s, 'tower');
  assert.equal(heroState(s, 'merlin'), 'short');
  bank(s, { prestige: 1 });
  assert.equal(recruit(s, 'merlin').ok, true);
  assert.equal(s.prestige, 0);
  assert.equal(choose(s, 'merlin'), true);
  assert.equal(s.hero, 'merlin');
});

test('every hero but the first needs a real building, and King Arthur comes last', () => {
  const ids = new Set(BUILDINGS.map((b) => b.id));
  for (const h of HEROES.slice(1)) assert.ok(ids.has(h.needs), h.id);
  const arthur = heroById('arthur');
  assert.equal(BUILDINGS.find((b) => b.id === arthur.needs).tier, TIERS.length - 1);
});

test('the village calls once for each thing that becomes buildable', () => {
  const save = { ...fresh(), runs: 0, seen: [], grail: false };
  assert.equal(buildNews({ ...save, wood: 999 }), false, 'never before the first quest');
  save.runs = 1;
  assert.equal(buildNews(save), false);
  save.wood = 12;
  assert.equal(buildNews(save), true);
  markSeen(save);
  assert.equal(buildNews(save), false);
  save.wood = 15;
  assert.equal(buildNews(save), true, 'the Stone Works and the Mage Tower are new');
  markSeen(save);
  save.wood = 0;
  assert.equal(buildNews(save), false);
  save.wood = 12;
  assert.equal(buildNews(save), true, 'news again once it can be paid for again');
});

test('the Beacon waits for the Grail and then costs nothing', () => {
  assert.equal(BUILDINGS.at(-1).id, 'beacon');
  const save = { ...fresh(), runs: 1, seen: [], grail: false };
  assert.equal(buildingState({ ...save, wood: 999, stone: 999, prestige: 999, tier: 4 }, 'beacon'), 'locked');
  save.grail = true;
  assert.equal(buildNews(save), true);
  assert.equal(build(save, 'beacon').ok, true);
  assert.equal(buildNews(save), false);
});
