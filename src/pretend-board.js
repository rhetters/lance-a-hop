// A leaderboard to look at on the dev server with ?badge: a player who has given a gift, and others with and without the
// badge. Nothing of it is kept, nor sent to a server.
import { recordOf } from './sim/record.js';
import { newSave } from './platform/save.js';

const OTHERS = [
  [[5, 15, 2], ['arthur'], 5291, 399, false], [[7, 29, 9], ['merlin'], 4556, 399, true], [[6, 31, 55, 45], ['lance', 'galahop', 'percivault'], 1262, 337, true],
  [[0, 6, 13], ['lance'], 1169, 275, false], [[0, 56, 4, 31], ['guinevault', 'merlin'], 558, 118, true], [[2, 16, 22], ['galahop', 'lance'], 529, 244, false],
];

export function pretendBoard(store) {
  Object.assign(store, newSave(), { tutored: true, runs: 12, farthest: 220, best: 900, boardKey: '', boardName: [0, 0, 23], badge: true });
  const row = ([name, party, score, hops, badge]) => ({ name, party, score, hops, badge, record: recordOf({ ...newSave(), farthest: hops, best: score, runs: 30, perfects: 400 }) });
  const own = { ...row([store.boardName, ['lance'], 900, 220, true]), me: true };
  return { top: [...OTHERS.map(row), own].sort((a, b) => b.score - a.score), me: null };
}
