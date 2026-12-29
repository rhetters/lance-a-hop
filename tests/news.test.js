// Whatever is new inside something is told of on every button that leads to it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIDINGS } from '../src/data/notices.js';
import { menuNews, scrollNews, sideMarks } from '../src/sim/news.js';
import { openSides } from '../src/sim/progress.js';
import { deedsDone, recordOf } from '../src/sim/record.js';
import { load } from '../src/platform/save.js';

function player(saved = {}) {
  globalThis.window = { localStorage: { getItem: () => JSON.stringify(saved), setItem() {} } };
  try {
    return load();
  } finally {
    delete globalThis.window;
  }
}

const NOW = Date.UTC(2027, 0, 5);
const read = (store) => ({ ...store, heard: TIDINGS[0].line, sideSeen: openSides(store), deedsSeen: deedsDone(recordOf(store)).map((d) => d.id) });

test('a newcomer finds one on the leaderboard for a name, and it also stands on Hear ye', () => {
  const news = menuNews(player(), NOW);
  assert.equal(news.board, 1);
  assert.equal(news.notice, 2);
  assert.deepEqual([news.level, news.quest, news.people, news.town, news.sides], [0, 0, 0, 0, 0]);
});

test('looking at the leaderboard is not enough, a name is', () => {
  const store = read(player({ boardSeen: true }));
  assert.deepEqual([menuNews(store, NOW).board, menuNews(store, NOW).notice], [1, 1]);
  Object.assign(store, { boardKey: 'k', boardName: [0, 1, 2] });
  assert.deepEqual([menuNews(store, NOW).board, menuNews(store, NOW).notice, menuNews(store, NOW).all], [0, 0, 0]);
});

test('Hear ye shows the sum of its tabs, and each of them stands on its own button', () => {
  const store = player({ farthest: 90, runs: 9, perfects: 60, topStreak: 6 });
  const { tidings, deeds, board } = scrollNews(store);
  assert.ok(deeds > 0);
  const news = menuNews(store, NOW);
  assert.equal(news.notice, tidings + deeds + board);
  assert.equal(news.level, deeds);
  assert.equal(news.board, board);
});

test('whatever leads to the menu tells of all there is on it, each once', () => {
  const store = player({ farthest: 90, runs: 9, gold: 5000, wood: 500, stone: 500, prestige: 50, sideSeen: [], tier: 1, built: ['woodworks', 'market', 'tiltyard'] });
  const { quest, sides, people, town, notice, all } = menuNews(store, NOW, 2);
  assert.ok(sides && people && town && notice);
  assert.equal(all, quest + sides + people + town + notice + 2);
  assert.deepEqual(sideMarks(store, NOW, 2), { scores: notice, menu: all });
});
