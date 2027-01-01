// A player's record: the plain counts that deeds and the player's own level are worked out from. The phone keeps one
// in the save, and the leaderboard's server keeps its own, out of the quests it has told again.
import { DEEDS, RANK } from '../data/deeds.js';
import { BUILDINGS, HEROES } from '../data/heroes.js';
import { growth } from './levels.js';

const ADDED = ['grails', 'cleanGrails', 'loneGrails', 'perfects', 'flags', 'runs', 'spaceGold', 'spaceHops'];
const MOST = ['farthest', 'clean', 'streak', 'gold', 'village', 'joust', 'brigade', 'dragon', 'slain', 'tier', 'endless', 'moon'];

// What the server knows of someone who has not sent anything yet.
export const emptyTally = () => ({ ...Object.fromEntries([...ADDED, ...MOST].map((k) => [k, 0])), courses: [], xp: {} });

// Adds what came of one quest.
export function addTo(tally, got) {
  // A tally from before something was counted does not have it.
  for (const k of ADDED) tally[k] = (tally[k] || 0) + (got[k] || 0);
  for (const k of MOST) tally[k] = Math.max(tally[k] || 0, got[k] || 0);
  for (const [id, xp] of Object.entries(got.xp || {})) tally.xp[id] = (tally.xp[id] || 0) + xp;
  if (got.course && !tally.courses.includes(got.course)) tally.courses.push(got.course);
  return tally;
}

function withLevels({ xp, courses, ...counts }, ids) {
  const levels = ids.map((id) => growth(xp[id]).level);
  return { ...counts, courses: courses.length, topLevel: Math.max(1, ...levels), levels: levels.reduce((sum, n) => sum + n - 1, 0) };
}

// How far the town must have come for this hero to live in it.
const townOf = (id) => BUILDINGS.find((b) => b.id === HEROES.find((h) => h.id === id)?.needs)?.tier || 0;

// The server never sees Camelot, but it does see who has ridden, how many together and with which free continues.
export function recordOfTally(tally) {
  const ridden = Object.keys(tally.xp);
  return { ...withLevels(tally, ridden), tier: Math.max(tally.tier || 0, ...ridden.map(townOf)), people: ridden.length };
}

// The player's own, with what only their phone knows.
export function recordOf(save) {
  const { farthest, clean, grails, cleanGrails, loneGrails, perfects, flags, runs, courses, xp, tier, recruited } = save;
  return {
    ...withLevels({
      farthest, clean, grails, cleanGrails, loneGrails, perfects, flags, runs, courses, xp, streak: save.topStreak, gold: save.best,
      village: save.villageBest, joust: save.joustBest, brigade: save.brigadeBest, dragon: save.dragonBest, slain: save.dragonSlain,
    }, recruited),
    tier, people: recruited.length,
  };
}

export const deedsDone = (record) => DEEDS.filter((d) => record[d.count] >= d.goal);

// The player's own level, how far it is to the next, from 0 to 1, and the same in points: `left` of `need`.
// At the highest there is no next, and `u` is 1.
export const standing = (record) => levelAt(deedsDone(record).reduce((sum, d) => sum + d.points, 0) + record.levels * RANK.hero);

export function levelAt(points) {
  let level = 1;
  let left = points;
  let need = RANK.first;
  while (left >= need && level < RANK.most) {
    left -= need;
    need += RANK.more;
    level += 1;
  }
  return { level, u: level === RANK.most ? 1 : left / need, left, need, points };
}
