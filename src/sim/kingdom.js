// The rules of Expand the Kingdom: who may give, what a gift does, and when a step is full. The server goes by the same.
import { BUILDINGS, HEROES } from '../data/heroes.js';
import { EARNED, KINGDOM } from '../data/kingdom.js';

export const RES = ['gold', 'wood', 'stone', 'prestige'];
export const nothing = () => ({ gold: 0, wood: 0, stone: 0, prestige: 0 });
const each = (what) => Object.fromEntries(RES.map((res) => [res, what(res)]));

// `step` is the one being filled, `needs` what each step takes, `filled` what all have given to this one, `own` how much
// of that is the player's, and `may` how much more the server would take from them.
export const newKingdom = () => ({ step: 0, needs: KINGDOM.map((s) => s.needs), filled: nothing(), own: nothing(), may: each(() => Infinity) });

// Only for those whose own town has nothing left to spend on.
export function mayGive(save) {
  return save.grail && BUILDINGS.every((b) => save.built.includes(b.id)) && HEROES.every((h) => save.recruited.includes(h.id));
}

// The step being filled, or null if there is none to give to.
export function openStep({ step, needs }) {
  return KINGDOM[step] && !KINGDOM[step].reserved ? { ...KINGDOM[step], needs: needs[step] } : null;
}

export const isFull = (filled, needs) => RES.every((res) => filled[res] >= needs[res]);

function goOn(kingdom) {
  if (!openStep(kingdom) || !isFull(kingdom.filled, kingdom.needs[kingdom.step])) return false;
  Object.assign(kingdom, { step: kingdom.step + 1, filled: nothing(), own: nothing() });
  return true;
}

// How much of `amount` can be given now.
export function roomFor(kingdom, save, res, amount = Infinity) {
  const step = openStep(kingdom);
  return step ? Math.max(0, Math.min(amount, save[res], step.needs[res] - kingdom.filled[res], kingdom.may[res])) : 0;
}

// `grew` once that filled the last of the four.
export function giveTo(kingdom, save, res, amount) {
  const given = roomFor(kingdom, save, res, amount);
  if (!given) return { given: 0, grew: false };
  save[res] -= given;
  kingdom.filled[res] += given;
  kingdom.own[res] += given;
  kingdom.may[res] -= given;
  return { given, grew: goOn(kingdom) };
}

// How the kingdom stands once the gifts that are still on their way have come in.
export function withGifts(told, gifts) {
  const kingdom = structuredClone(told);
  for (const gift of gifts) {
    for (const res of RES) {
      kingdom.may[res] = Math.max(0, kingdom.may[res] - gift[res]);
      if (gift.step !== kingdom.step) continue;
      kingdom.filled[res] = Math.min(kingdom.needs[kingdom.step][res], kingdom.filled[res] + gift[res]);
      kingdom.own[res] += gift[res];
    }
    goOn(kingdom);
  }
  return kingdom;
}

// The most that someone can have earned, going by the rides the server has told again. It never sees what they own.
export function mostEarned(tally) {
  // A tally from before something was counted does not have it.
  const { runs = 0, farthest = 0, gold = 0, flags = 0 } = tally;
  const goods = runs * farthest * EARNED.each;
  const seen = { gold: runs * gold, wood: goods, stone: goods, prestige: flags };
  return each((res) => Math.round(seen[res] * EARNED.times) + (tally.grails ? EARNED.spare[res] : 0));
}
