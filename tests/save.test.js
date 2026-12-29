import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD } from '../src/data/config.js';
import { load, resetProgress } from '../src/platform/save.js';
import { openSides } from '../src/sim/progress.js';
import { RULES } from '../src/sim/replay.js';

function loadFrom(saved) {
  globalThis.window = { localStorage: { getItem: () => (saved ? JSON.stringify(saved) : null), setItem() {} } };
  try {
    return load();
  } finally {
    delete globalThis.window;
  }
}

test('music is on from the first run', () => {
  assert.equal(loadFrom(null).music, true);
});

test('music is on for a save from before the player chose', () => {
  assert.equal(loadFrom({ music: null, runs: 0 }).music, true);
});

test('music a player turned off stays off, through a reset too', () => {
  const data = loadFrom({ music: false, runs: 3 });
  assert.equal(data.music, false);
  assert.equal(resetProgress(data).music, false);
});

test('an older save keeps what it built, and what a building grew from', () => {
  const data = loadFrom({ introSeen: true, wood: 9, tier: 2, built: ['lumbermill', 'stoneworks', 'quarry'], recruited: ['lance', 'merlin', 'arthur', 'lady'], hero: 'merlin' });
  assert.ok(data.built.includes('woodworks'));
  assert.deepEqual(data.party, ['merlin', 'lance', 'arthur']);
  assert.equal(data.hero, 'merlin');
  assert.equal(data.gold, 0);
  assert.equal(data.tutored, true);
});

test('gold from a run cut short is kept', () => {
  const data = loadFrom({ gold: 10, onRoad: 32 });
  assert.equal(data.gold, 42);
  assert.equal(data.onRoad, 0);
});

test('a quest cut short waits with its gold, and one from other rules only pays', () => {
  const road = { rules: RULES, seed: 5, start: 0, party: 1, free: 0, holds: [0.4], waits: [0], crew: [[0, ['lance']]] };
  const kept = loadFrom({ gold: 10, onRoad: 32, road });
  assert.deepEqual([kept.gold, kept.onRoad, kept.road], [10, 32, road]);
  for (const bad of [{ ...road, rules: RULES - 1 }, { ...road, waits: [] }, { ...road, holds: 'x' }, { ...road, crew: undefined }, 7]) {
    const paid = loadFrom({ gold: 10, onRoad: 32, road: bad });
    assert.deepEqual([paid.gold, paid.onRoad, paid.road], [42, 0, null]);
  }
});

test('music starts at full, and a save still at the old level moves up once', () => {
  assert.equal(loadFrom(null).musicLevel, 1);
  const moved = loadFrom({ musicLevel: 0.6, runs: 3 });
  assert.equal(moved.musicLevel, 1);
  assert.equal(loadFrom({ musicLevel: 0.3, runs: 3 }).musicLevel, 0.3);
  // Chosen by the player afterwards, it stays.
  assert.equal(loadFrom({ ...moved, musicLevel: 0.6 }).musicLevel, 0.6);
});

test('only a stage opened from now on is news on the map', () => {
  assert.equal(loadFrom({ farthest: 85 }).stageSeen, 2, 'an older save knows its stages');
  assert.equal(loadFrom({ farthest: 85, stageSeen: 1 }).stageSeen, 1);
  assert.equal(loadFrom(null).stageSeen, 0);
});

test('side quests open one by one, and one already played is never locked', () => {
  const save = { ...loadFrom({}), runs: 1 };
  assert.deepEqual(openSides(save), []);
  save.built = ['tiltyard'];
  assert.deepEqual(openSides(save), ['joust']);
  save.farthest = WORLD.platformsPerWorld;
  assert.deepEqual(openSides(save), ['joust', 'brigade']);
  save.tier = 2;
  assert.deepEqual(openSides(save), ['joust', 'brigade']);
  save.tier = 3;
  assert.deepEqual(openSides(save), ['joust', 'brigade', 'village']);
  assert.deepEqual(openSides({ ...loadFrom({}), joustBest: 12 }), ['joust']);
});

test('an older save is not told of side quests it already had', () => {
  assert.deepEqual(loadFrom({ runs: 4, farthest: 60, villageBest: 40 }).sideSeen, ['brigade', 'village']);
  assert.deepEqual(loadFrom({ runs: 4, farthest: 60, sideSeen: ['joust'] }).sideSeen, ['joust']);
});

test('what heroes have learned is kept, and older saves start from nothing', () => {
  assert.equal(loadFrom({ xp: { merlin: 40 } }).xp.merlin, 40);
  assert.equal(loadFrom({ runs: 9 }).xp.lance, 0);
});

test('only newcomers are shown how to play, once', () => {
  assert.equal(loadFrom(null).tutored, false);
  // A newcomer who has only turned the music off.
  assert.equal(loadFrom({ ...loadFrom(null), music: false }).tutored, false);
  assert.equal(loadFrom({ tutored: true }).tutored, true);
  // Every save from before, whatever it holds.
  for (const old of [{ runs: 4 }, { learned: 2, middleLearned: 0 }, { introSeen: true }, { music: false }]) {
    const data = loadFrom(old);
    assert.equal(data.tutored, true);
    assert.ok(!('learned' in data) && !('middleLearned' in data));
  }
  assert.equal(resetProgress(loadFrom({ runs: 4 })).tutored, true);
});

test('a finger that slides is told so once, and never those who have played before', () => {
  assert.equal(loadFrom(null).slideTold, false);
  assert.equal(loadFrom({ runs: 3 }).slideTold, true);
  assert.equal(loadFrom({ runs: 3, slideTold: false }).slideTold, false);
});

test('whoever has won gold at The Joust is not taught it again', () => {
  assert.equal(loadFrom(null).joustLearned, false);
  assert.equal(loadFrom({ joustBest: 20 }).joustLearned, true);
});

test('a save from before there were friends has none seen, and a broken list is let go', () => {
  assert.deepEqual(loadFrom({ gold: 5 }).friendsSeen, []);
  assert.deepEqual(loadFrom({ friendsSeen: 'x' }).friendsSeen, []);
  assert.deepEqual(loadFrom({ friendsSeen: ['a'] }).friendsSeen, ['a']);
});

test('gifts the server has not counted yet wait in the save, and broken ones are let go', () => {
  assert.deepEqual(loadFrom({ gold: 5 }).gifts, []);
  const gift = { mark: 'a'.repeat(32), step: 0, sent: true, gold: 5, wood: 0, stone: 0, prestige: 0 };
  assert.deepEqual(loadFrom({ gifts: [gift, null, { ...gift, gold: -1 }] }).gifts, [gift]);
});
