// How heroes grow: every good landing teaches whoever made it. They make the coach cheaper, and never change the hop itself.
import { GROWTH } from '../data/heroes.js';

// The level for so much learning, and how far it is to the next, from 0 to 1.
export function growth(xp = 0) {
  let level = 1;
  let left = xp;
  let need = GROWTH.first;
  while (left >= need && level < GROWTH.most) {
    left -= need;
    need += GROWTH.more;
    level += 1;
  }
  return { level, u: level === GROWTH.most ? 1 : left / need };
}

// The levels of all who ride, added up.
export const partyLevel = (save) => save.party.reduce((sum, id) => sum + growth(save.xp[id]).level, 0);

// Says whether that was enough for a new level.
export function learn(save, id, perfect) {
  const before = growth(save.xp[id]).level;
  save.xp[id] = (save.xp[id] || 0) + (perfect ? GROWTH.perfect : GROWTH.landing);
  return growth(save.xp[id]).level > before;
}
