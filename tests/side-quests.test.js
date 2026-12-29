// The side quests open one at a time, whatever the player does and in whatever order.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILDINGS, HEROES } from '../src/data/heroes.js';
import { SIDE_QUESTS } from '../src/data/side-quests.js';
import { mulberry32 } from '../src/sim/rng.js';
import { freshSides, menuNews } from '../src/sim/news.js';
import { build, openSides, recruit, sideNeeds, upgradeTier } from '../src/sim/progress.js';
import { load } from '../src/platform/save.js';

const IDS = Object.keys(SIDE_QUESTS);

function player(saved = {}) {
  globalThis.window = { localStorage: { getItem: () => JSON.stringify(saved), setItem() {} } };
  try {
    return load();
  } finally {
    delete globalThis.window;
  }
}

const rich = (saved) => ({ ...player(saved), gold: 1e6, wood: 1e6, stone: 1e6, prestige: 1e6 });

// Every single thing a player can do that a side quest might wait for.
const played = (save, id) => {
  if (openSides(save).includes(id) && !save.sidesPlayed.includes(id)) save.sidesPlayed.push(id);
};
const STEPS = [
  ...BUILDINGS.map((b) => (save) => build(save, b.id)),
  ...HEROES.map((h) => (save) => recruit(save, h.id)),
  (save) => upgradeTier(save),
  (save) => { save.farthest = Math.min(399, save.farthest + 40); },
  (save) => { save.grail = true; },
  ...IDS.map((id) => (save) => played(save, id)),
];

test('nothing is open at first, and then each opens with its own step of the town', () => {
  const save = rich();
  assert.deepEqual(openSides(save), []);
  for (const id of ['woodworks', 'market']) build(save, id);
  save.farthest = 399;
  assert.deepEqual(openSides(save), [], 'the road opens none');
  upgradeTier(save);
  assert.deepEqual(openSides(save), ['brigade']);
  played(save, 'brigade');
  assert.deepEqual(openSides(save), ['brigade']);
  for (let i = 1; i < IDS.length; i++) {
    for (const b of BUILDINGS) build(save, b.id);
    for (const h of HEROES) recruit(save, h.id);
    assert.deepEqual(openSides(save), IDS.slice(0, i), 'no building opens one');
    upgradeTier(save);
    assert.equal(save.tier, i + 1);
    assert.deepEqual(openSides(save), IDS.slice(0, i + 1));
    played(save, IDS[i]);
  }
  assert.deepEqual(IDS, ['brigade', 'joust', 'village', 'dragon']);
});

test('whoever builds without playing finds the next one as soon as they have played, one after another', () => {
  const save = rich();
  for (let i = 0; i < 9; i++) for (const step of STEPS.slice(0, -IDS.length)) step(save);
  assert.equal(save.tier, 4);
  for (let i = 0; i < IDS.length; i++) {
    assert.deepEqual(openSides(save), IDS.slice(0, i + 1));
    assert.equal(freshSides(save).length, i + 1);
    played(save, IDS[i]);
  }
});

test('in any order of building, travelling and playing no two open at once, none closes, and all open in the end', () => {
  // Saves from before, with every mix of what could have been open to them, and played or not.
  const old = [{}];
  for (const built of [[], ['tiltyard']]) for (const farthest of [0, 90]) for (const tier of [0, 1, 2, 3, 4]) for (const best of [{}, { joustBest: 9 }, { brigadeBest: 9 }, { villageBest: 9 }]) old.push({ runs: 5, built, farthest, tier, ...best });
  for (const [n, saved] of old.entries()) {
    for (let seed = 1; seed <= (n ? 6 : 400); seed++) {
      const { next } = mulberry32(seed * 101 + n);
      const save = rich(saved);
      const was = openSides(player({ ...saved, sidesPlayed: undefined }));
      let open = openSides(save);
      for (const id of was) assert.ok(open.includes(id));
      const act = (step) => {
        step(save);
        const now = openSides(save);
        assert.ok(open.every((id) => now.includes(id)), 'none closes');
        assert.ok(now.length - open.length <= 1, `two at once, save ${n} seed ${seed}`);
        open = now;
      };
      for (let i = 0; i < 150; i++) act(STEPS[Math.floor(next() * STEPS.length)]);
      for (let i = 0; i < 12; i++) for (const step of STEPS) act(step);
      assert.deepEqual(open, IDS, 'nobody is stuck');
    }
  }
});

test('each locked one knows whether it waits for the town or for another to be played', () => {
  const save = rich();
  assert.deepEqual(sideNeeds(save, 'brigade'), { town: false, first: undefined });
  assert.deepEqual(sideNeeds(save, 'joust'), { town: false, first: 'brigade' });
  save.tier = 3;
  assert.deepEqual(sideNeeds(save, 'joust'), { town: true, first: 'brigade' });
  assert.deepEqual(sideNeeds(save, 'village'), { town: true, first: 'joust' });
  played(save, 'brigade');
  assert.deepEqual(sideNeeds(save, 'village'), { town: true, first: 'joust' });
  assert.deepEqual(sideNeeds(save, 'dragon'), { town: false, first: 'village' });
  // One from an old save may have been played before its turn.
  const old = { ...rich({ joustBest: 9 }), tier: 3 };
  assert.deepEqual(sideNeeds(old, 'village'), { town: true, first: 'brigade' });
});

test('a go that paid nothing still counts as played, and each opening shows one on the button', () => {
  const save = { ...rich(), tier: 2 };
  assert.equal(menuNews(save, 0).sides, 1);
  save.sideSeen = openSides(save);
  assert.equal(menuNews(save, 0).sides, 0);
  save.sidesPlayed.push('brigade');
  assert.equal(save.brigadeBest, 0);
  assert.equal(menuNews(save, 0).sides, 1);
});
