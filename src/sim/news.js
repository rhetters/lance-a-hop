// What is new to the player, and which buttons tell of it. A button counts what it opens on: Hear ye the tidings, the
// board the leaderboard, the player's level the achievements. Only what leads to the menu itself adds all of them up.
import { TIDINGS } from '../data/notices.js';
import { buildable, newDaily, openSides, readyPeople, wanting } from './progress.js';
import { deedsDone, recordOf } from './record.js';

const sum = (...counts) => counts.reduce((a, b) => a + b, 0);

// Side quests that have opened since the player last looked at the list of them.
export const freshSides = (store) => openSides(store).filter((id) => !store.sideSeen.includes(id));

// Behind each tab of the Hear ye scroll. The leaderboard asks for a name until there is one.
export const scrollNews = (store) => ({
  tidings: store.heard !== TIDINGS[0].line ? 1 : 0,
  deeds: deedsDone(recordOf(store)).filter((d) => !store.deedsSeen.includes(d.id)).length,
  board: store.boardSeen && store.boardName ? 0 : 1,
});

// On the buttons of the menu. `social` is how many friends, races and invitations wait.
export function menuNews(store, now, social = 0) {
  const { tidings, deeds, board } = scrollNews(store);
  const quest = newDaily(store, now) ? 1 : 0;
  const sides = freshSides(store).length;
  const people = readyPeople(store);
  const town = buildable(store).length + wanting(store).filter((w) => w.enough).length;
  return { quest, sides, people, town, social, board, level: deeds, notice: tidings, all: sum(quest, sides, people, town, social, board, deeds, tidings) };
}

// On the two buttons that lead away from the panel of a side quest.
export function sideMarks(store, now, social) {
  const { board, all } = menuNews(store, now, social);
  return { scores: board, menu: all };
}

// How a place on the leaderboard is told: as a number near the top, and as a share of all further down.
export const placed = ({ rank, top }) => (rank ? `number ${rank}` : top ? `in the top ${top}%` : 'on the board');
