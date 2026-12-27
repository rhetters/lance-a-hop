// The rules of Expand the Kingdom: who may give, what a gift does, and when a step is full.
import { BUILDINGS, HEROES } from '../data/heroes.js';
import { KINGDOM } from '../data/kingdom.js';

const nothing = () => ({ gold: 0, wood: 0, stone: 0, prestige: 0 });

// `step` is the one being filled, `filled` what all have given to it, and `own` how much of that is the player's.
export const newKingdom = () => ({ step: 0, filled: nothing(), own: nothing() });

// Only for those whose own town has nothing left to spend on.
export function mayGive(save) {
  return save.grail && BUILDINGS.every((b) => save.built.includes(b.id)) && HEROES.every((h) => save.recruited.includes(h.id));
}

// The step being filled, or null if there is none to give to.
export function openStep(kingdom) {
  const step = KINGDOM[kingdom.step];
  return step && !step.reserved ? step : null;
}

// Takes no more than the player has, nor than there is room for. `grew` once that filled the last of the four.
export function giveTo(kingdom, save, res, amount) {
  const step = openStep(kingdom);
  const given = step ? Math.max(0, Math.min(amount, save[res], step.needs[res] - kingdom.filled[res])) : 0;
  if (!given) return { given: 0, grew: false };
  save[res] -= given;
  kingdom.filled[res] += given;
  kingdom.own[res] += given;
  const grew = Object.keys(step.needs).every((r) => kingdom.filled[r] >= step.needs[r]);
  if (grew) Object.assign(kingdom, { step: kingdom.step + 1, filled: nothing(), own: nothing() });
  return { given, grew };
}
