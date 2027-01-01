import test from 'node:test';
import assert from 'node:assert/strict';
import { load, loadRides, resetProgress, save, saveRides } from '../src/platform/save.js';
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

test('an older save keeps the side quests that were open to it, played or not, and is not told of them', () => {
  const save = loadFrom({ runs: 4, farthest: 60, villageBest: 40 });
  assert.deepEqual(openSides(save), ['brigade', 'village']);
  assert.deepEqual(save.sideSeen, ['brigade', 'village']);
  assert.deepEqual(openSides(loadFrom({ runs: 4, tier: 1, built: ['tiltyard'], farthest: 10, sideSeen: ['joust'] })), ['brigade', 'joust']);
  assert.deepEqual(openSides(loadFrom({ runs: 9, tier: 3, built: ['tiltyard'], farthest: 90 })), ['brigade', 'joust', 'village']);
  assert.deepEqual(openSides(loadFrom({ ...save, sidesPlayed: ['brigade'], villageBest: 0 })), ['brigade'], 'only a save without the field is an older one');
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

// Written by the game's own save code as it was in git on 2026-12-24 (7b707ee) and in the first build on TestFlight (c03b623).
const FIRST = {"best":1880,"topStreak":9,"farthest":212,"runs":31,"sound":false,"music":true,"soundLevel":1,"musicLevel":0.3,"fullMusic":true,"motion":true,"learned":3,"gold":1450,"onRoad":0,"wood":120,"stone":85,"prestige":40,"tier":3,"built":["woodworks","tiltyard","stoneworks"],"recruited":["lance","galahop","percivault"],"hero":"galahop","party":["galahop","lance"],"grail":false,"justWon":false,"boardKey":"0123456789abcdef0123456789abcdef","boardName":[1,2,3],"unsent":null};
const TESTFLIGHT = {"best":1880,"topStreak":9,"villageBest":105,"joustBest":44,"brigadeBest":0,"dragonBest":0,"dragonSlain":0,"farthest":212,"runs":31,"clean":51,"grails":0,"cleanGrails":0,"loneGrails":0,"perfects":77,"flags":60,"courses":[],"daily":{"turn":-1,"best":0},"shared":{"seed":0,"gold":0,"prestige":0},"dailySeen":-1,"dailyTold":false,"deedsSeen":["x"],"sound":false,"music":true,"soundLevel":1,"musicLevel":0.3,"fullMusic":true,"motion":true,"buzz":true,"tutored":true,"slideTold":false,"twistsTold":["drift"],"gold":1450,"onRoad":0,"road":null,"fare":0,"coachSeen":5,"stageSeen":5,"sideSeen":[],"sidesPlayed":["brigade","village"],"wood":120,"stone":85,"prestige":40,"tier":3,"built":["woodworks","tiltyard","stoneworks"],"recruited":["lance","galahop","percivault"],"hero":"galahop","party":["galahop","lance"],"xp":{"lance":900,"galahop":400},"joustLearned":false,"places":0,"grail":false,"justWon":false,"heard":"y","boardSeen":true,"boardKey":"0123456789abcdef0123456789abcdef","boardName":[1,2,3],"friendsSeen":["a1"],"roads":[],"gifts":[]};

test('a save from an older version opens whole, and again once the new one has written it', () => {
  for (const old of [FIRST, TESTFLIGHT]) {
    const now = loadFrom(old);
    for (const [k, v] of Object.entries(old)) {
      if (['learned', 'unsent', 'joustLearned'].includes(k)) continue;
      // Of each hero now, those without any too.
      if (k === 'xp') for (const id of Object.keys(v)) assert.equal(now.xp[id], v[id]);
      // A free place may be taken by one more.
      else if (k === 'party') assert.deepEqual(now[k].slice(0, v.length), v);
      else assert.deepEqual(now[k], v, k);
    }
    assert.equal(now.tutored, true);
    for (const [k, v] of Object.entries(loadFrom(null))) assert.equal(typeof now[k], typeof v, k);
    assert.deepEqual(loadFrom(now), now);
  }
});

// A phone's storage, as long as `during` runs.
function withStorage(during) {
  const kept = new Map();
  globalThis.window = { localStorage: { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) } };
  try {
    return during();
  } finally {
    delete globalThis.window;
  }
}

test('rides wait over a restart, and those from older rules are dropped and told of once', () => withStorage(() => {
  save(load());
  const mine = { rules: RULES, kind: 'quest', ride: {}, score: 9 };
  saveRides([{ ...mine, rules: RULES - 1 }, mine]);
  assert.deepEqual(loadRides(), { rides: [mine], dropped: 1 });
  assert.deepEqual(loadRides(), { rides: [mine], dropped: 0 });
}));

test('the proof of a gift outlives the name and a new start, and the badge goes with the name', () => {
  const giftProof = { store: 'google', gift: 'gift_pie', proof: 'tok' };
  const named = loadFrom({ boardKey: 'k', boardName: [0, 1, 2], giftProof, badge: true });
  assert.deepEqual([named.giftProof, named.badge], [giftProof, true]);
  resetProgress(named);
  assert.deepEqual([named.giftProof, named.badge], [giftProof, true]);
  const nameless = loadFrom({ giftProof, badge: true });
  assert.deepEqual([nameless.giftProof, nameless.badge], [giftProof, false]);
});

test('a save from before the badge, or with a broken proof, has none', () => {
  assert.deepEqual([loadFrom({ runs: 3 }).giftProof, loadFrom({ runs: 3 }).badge], [null, false]);
  assert.equal(loadFrom({ giftProof: { store: 'apple', proof: 5 } }).giftProof, null);
});

test('a newcomer whose phone asks for less motion begins with less, and a save keeps its own choice', () => {
  const begin = (raw, matches) => {
    globalThis.window = { localStorage: { getItem: () => raw, setItem() {} }, matchMedia: () => ({ matches }) };
    try {
      return load();
    } finally {
      delete globalThis.window;
    }
  };
  assert.equal(begin(null, true).motion, false);
  assert.equal(begin(null, false).motion, true);
  assert.equal(begin(null, true).tutored, false);
  assert.equal(begin('{"motion":true}', true).motion, true);
});
