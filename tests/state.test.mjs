import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSave, loadSave, persist, build, upgradeHall, hallStatus, recruit, heroStatus, perksFor,
  ensureDecrees, checkDecrees, finishRun, buildingStatus, SAVE_KEY } from '../src/state.js';
import { HEROES, BUILDINGS, TIERS } from '../src/data.js';

const memStore = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
const seq = () => { let i = 0; return () => ((i++ * 0.37) % 1); };

test('save round-trips and tolerates garbage', () => {
  const st = memStore();
  const s = loadSave(st);
  assert.equal(s.decrees.length, 3);
  s.mats.wood = 12; persist(s, st);
  assert.equal(loadSave(st).mats.wood, 12);
  st.setItem(SAVE_KEY, '{not json');
  assert.equal(loadSave(st).mats.wood, 0);
  st.setItem(SAVE_KEY, JSON.stringify({ hero: 'arthur', heroes: { arthur: false } }));
  assert.equal(loadSave(st).hero, 'lance', 'cannot select an unrecruited hero');
});

test('town hall tiers go Hamlet → Village → Town → City → Kingdom', () => {
  assert.deepEqual(TIERS.map((t) => t.name), ['Hamlet', 'Village', 'Town', 'City', 'Kingdom']);
  const s = defaultSave();
  Object.assign(s.mats, { wood: 9999, stone: 9999, gold: 9999 });
  assert.ok(upgradeHall(s) && upgradeHall(s) && upgradeHall(s));
  assert.equal(s.hall, 4);
  assert.equal(hallStatus(s).state, 'locked', 'Kingdom needs Castle Camelot');
  assert.ok(build(s, 'castle'));
  assert.ok(upgradeHall(s));
  assert.equal(s.hall, 5);
  assert.equal(hallStatus(s).state, 'max');
});

test('buildings are gated by tier and cost', () => {
  const s = defaultSave();
  const tower = BUILDINGS.find((b) => b.id === 'mageTower');
  s.mats.wood = 100;
  assert.equal(buildingStatus(s, tower), 'locked');
  assert.equal(build(s, 'mageTower'), false);
  assert.ok(build(s, 'lodge'));
  assert.equal(s.mats.wood, 88);
  assert.equal(build(s, 'lodge'), false, 'no double build');
  upgradeHall(s);
  assert.ok(build(s, 'mageTower'));
  assert.equal(perksFor(s).woodBonus, 1);
});

test('recruiting needs the building and enough prestige', () => {
  const s = defaultSave();
  const merlin = HEROES.find((h) => h.id === 'merlin');
  assert.equal(heroStatus(s, merlin), 'locked');
  s.buildings.mageTower = true;
  assert.equal(heroStatus(s, merlin), 'poor');
  s.prestige = 10;
  assert.ok(recruit(s, 'merlin'));
  assert.equal(s.prestige, 2);
  assert.equal(s.hero, 'merlin');
  assert.equal(heroStatus(s, HEROES.find((h) => h.id === 'galahad')), 'future');
  assert.equal(perksFor(s, 'arthur').archMult, 2);
});

test('decrees pay out once, and their replacements wait for the next quest', () => {
  const s = ensureDecrees(defaultSave(), seq());
  const before = s.prestige;
  const run = { score: 999, hops: 999, maxStreak: 99, perfects: 99, arches: 99, gatheredTotal: 999 };
  const done = checkDecrees(s, run, 1, seq());
  assert.equal(done.length, 3);
  assert.equal(s.prestige, before + done.reduce((a, d) => a + d.reward, 0));
  assert.equal(checkDecrees(s, run, 1, seq()).length, 0, 'fresh decrees do not complete in the same quest');
  finishRun(s, { ...run, score: 50 });
  assert.equal(s.best, 50);
  assert.ok(s.decrees.every((d) => d.fresh === undefined));
  s.buildings.roundTable = true;
  const p0 = s.prestige;
  const d2 = checkDecrees(s, run, 2, seq());
  assert.equal(s.prestige - p0, d2.reduce((a, d) => a + d.reward, 0));
  assert.ok(d2.every((d) => d.reward % 2 === 0), 'Round Table doubles rewards');
});
