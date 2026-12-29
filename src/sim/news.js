// What is new to the player, and which buttons tell of it. A red count inside something also stands on every button that
// leads there, so all of them are added up here and nowhere else.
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

// On the buttons of the menu. `social` is how many friends, races and invitations wait. The leaderboard and the
// achievements have a button of their own besides the scroll, and count only once in `all`, which is for whatever
// leads to the menu itself.
export function menuNews(store, now, social = 0) {
  const { tidings, deeds, board } = scrollNews(store);
  const quest = newDaily(store, now) ? 1 : 0;
  const sides = freshSides(store).length;
  const people = readyPeople(store);
  const town = buildable(store).length + wanting(store).filter((w) => w.enough).length;
  const notice = sum(tidings, deeds, board);
  return { quest, sides, people, town, social, board, level: deeds, notice, all: sum(quest, sides, people, town, social, notice) };
}

// On the two buttons that lead away from the panel of a side quest.
export function sideMarks(store, now, social) {
  const { notice, all } = menuNews(store, now, social);
  return { scores: notice, menu: all };
}
