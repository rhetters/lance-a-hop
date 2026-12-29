// Pure economy rules over the saved state: building, trading, upgrading, recruiting.
import { DAILY } from '../data/dailies.js';
import { turnOf } from './course.js';
import { partyLevel } from './levels.js';
import { recordOf, standing } from './record.js';
import { HEROES, BUILDINGS, FARES, TIERS, STEPS, TRADE, heroById, buildingById } from '../data/heroes.js';
import { SIDE_QUESTS } from '../data/side-quests.js';
import { worldOf } from './generation.js';

const RES = ['gold', 'wood', 'stone', 'prestige'];

function shortfall(save, cost) {
  const out = [];
  if (!cost) return out;
  for (const r of RES) {
    const need = (cost[r] || 0) - (save[r] || 0);
    if (need > 0) out.push({ res: r, need });
  }
  return out;
}

export function canAfford(save, cost) {
  return shortfall(save, cost).length === 0;
}

function pay(save, cost) {
  for (const r of RES) save[r] = (save[r] || 0) - (cost[r] || 0);
}

export function nextTier(save) {
  const t = save.tier + 1;
  return t < TIERS.length ? { tier: t, ...TIERS[t] } : null;
}

// The first building the next rank still waits for. It needs all that come before it in STEPS.
export function rankNeeds(save) {
  return STEPS.slice(0, STEPS.indexOf(`rank${save.tier + 1}`)).find((id) => !id.startsWith('rank') && !save.built.includes(id));
}

// Whether the next rank only waits for its price.
export function rankOpen(save) {
  return !!nextTier(save) && !rankNeeds(save);
}

export function upgradeTier(save) {
  const next = nextTier(save);
  if (!next) return { ok: false, reason: 'top' };
  if (!rankOpen(save)) return { ok: false, reason: 'building' };
  if (!canAfford(save, next.cost)) return { ok: false, reason: 'cost', short: shortfall(save, next.cost) };
  pay(save, next.cost);
  save.tier = next.tier;
  settleParty(save);
  return { ok: true, tier: next.tier };
}

// Whether all have been recruited but whoever lives in this building.
const hasEveryoneElse = (save, id) => HEROES.every((h) => h.needs === id || save.recruited.includes(h.id));

export function buildingState(save, id) {
  const b = buildingById(id);
  if (save.built.includes(id)) return 'built';
  if (b.grail && !save.grail) return 'locked';
  if (save.tier < b.tier || (b.needs && !save.built.includes(b.needs))) return 'locked';
  if (b.everyone && !hasEveryoneElse(save, id)) return 'locked';
  return canAfford(save, b.cost) ? 'ready' : 'short';
}

export function build(save, id) {
  const b = buildingById(id);
  const state = buildingState(save, id);
  if (state === 'built') return { ok: false, reason: 'built' };
  if (state === 'locked') return { ok: false, reason: 'tier' };
  if (state === 'short') return { ok: false, reason: 'cost', short: shortfall(save, b.cost) };
  pay(save, b.cost);
  save.built.push(id);
  return { ok: true };
}

export function heroState(save, id) {
  const h = heroById(id);
  if (save.recruited.includes(id)) return 'recruited';
  if (h.needs && !save.built.includes(h.needs)) return 'locked';
  return canAfford(save, h.cost) ? 'ready' : 'short';
}

export function recruit(save, id) {
  const h = heroById(id);
  const state = heroState(save, id);
  if (state === 'recruited') return { ok: false, reason: 'recruited' };
  if (state === 'locked') return { ok: false, reason: 'building' };
  if (state === 'short') return { ok: false, reason: 'cost', short: shortfall(save, h.cost) };
  pay(save, h.cost);
  save.recruited.push(id);
  settleParty(save);
  return { ok: true };
}

// The party: who rides, in the order they ride. The first is the hero on the menu.
export function partySize(save) {
  return TIERS[save.tier].party;
}

// How many of a quest's continues cost nothing.
export function freeContinues(save) {
  const given = (list) => list.reduce((sum, x) => sum + (x.free || 0), 0);
  return given(TIERS.slice(0, save.tier + 1)) + given(BUILDINGS.filter((b) => save.built.includes(b.id)));
}

// Fills every free place, in the order people joined, so nobody has to be put in by hand until
// there are more people than places. A party the player has made smaller stays as small as they left it.
export function settleParty(save) {
  const want = [save.hero, ...(save.party || []), ...save.recruited];
  save.party = [...new Set(want)].filter((id) => save.recruited.includes(id)).slice(0, Math.min(partySize(save), save.places || Infinity));
  save.hero = save.party[0];
  return save.party;
}

// Someone always rides.
export function leaveParty(save, id) {
  if (save.party.length < 2 || !save.party.includes(id)) return false;
  save.party = save.party.filter((other) => other !== id);
  save.hero = save.party[0];
  save.places = save.party.length;
  return true;
}

export function joinParty(save, id) {
  const open = partySize(save);
  if (save.party.length >= open || !save.recruited.includes(id) || save.party.includes(id)) return false;
  save.party.push(id);
  save.places = save.party.length < open ? save.party.length : 0;
  return true;
}

// Puts one of the party at its head.
export function lead(save, id) {
  if (!save.party.includes(id)) return false;
  save.party = [id, ...save.party.filter((other) => other !== id)];
  save.hero = id;
  return true;
}

// Two of the party ride in each other's places.
export function tradePlaces(save, a, b) {
  const { party } = save;
  if (a === b || !party[a] || !party[b]) return false;
  [party[a], party[b]] = [party[b], party[a]];
  save.hero = party[0];
  return true;
}

// `id` rides in the place of `out`.
export function swapIn(save, id, out) {
  const at = save.party.indexOf(out);
  if (at < 0 || !save.recruited.includes(id) || save.party.includes(id)) return false;
  save.party[at] = id;
  save.hero = save.party[0];
  return true;
}

// The works in the order to show them: what is still to do first, then all that stands. A building
// that can grow has one line, for what it grows into.
export function worksList(save) {
  const has = (id) => save.built.includes(id);
  const ahead = [];
  const done = [];
  for (const id of STEPS) {
    if (id.startsWith('rank')) {
      if (id === `rank${save.tier + 1}`) ahead.push(id);
      continue;
    }
    const b = buildingById(id);
    const grows = BUILDINGS.some((c) => c.from === id);
    if (has(id)) {
      if (!grows) done.push(id);
    } else if (!b.from || has(b.from)) ahead.push(id);
  }
  return { ahead, done };
}

// Everything the save could build right now: buildings by id, and the next rank as rank1 to rank4.
export function buildable(save) {
  const next = nextTier(save);
  const out = BUILDINGS.filter((b) => buildingState(save, b.id) === 'ready').map((b) => b.id);
  if (rankOpen(save) && canAfford(save, next.cost)) out.push(`rank${next.tier}`);
  return out;
}

// Works that are open but want for wood or stone, which the Market has: what is missing, what that
// costs, and whether there is gold for both the goods and the work.
export function wanting(save) {
  const out = [];
  if (!save.built.includes('market')) return out;
  for (const id of worksList(save).ahead) {
    const rank = id.startsWith('rank');
    if (rank ? !rankOpen(save) : buildingState(save, id) !== 'short') continue;
    const cost = rank ? nextTier(save).cost : buildingById(id).cost;
    const goods = {};
    for (const { res, need } of shortfall(save, cost)) if (TRADE[res]) goods[res] = need;
    const price = Object.keys(goods).reduce((sum, res) => sum + goods[res] * TRADE[res], 0);
    if (price) out.push({ id, goods, price, enough: save.gold >= price + cost.gold });
  }
  return out;
}

// Buys all that one work wants for. Only with gold enough for the work as well, so that it can be
// built straight after.
export function trade(save, id) {
  const want = wanting(save).find((w) => w.id === id);
  if (!want) return { ok: false, reason: 'goods' };
  if (!want.enough) return { ok: false, reason: 'cost' };
  save.gold -= want.price;
  for (const res of Object.keys(want.goods)) save[res] += want.goods[res];
  return { ok: true, goods: want.goods, price: want.price };
}

export function readyPeople(save) {
  return HEROES.filter((h) => heroState(save, h.id) === 'ready').length;
}

// The farthest stage the player has ever set foot in.
export function farthestStage(save) {
  return save.grail ? FARES.length - 1 : worldOf(save.farthest);
}

// Whether a side quest has been played, if only for a moment.
const sidePlayed = (save, id) => save[SIDE_QUESTS[id].best] > 0 || save.sidesPlayed.includes(id);

// Whether the town has what a side quest asks for, and the first of those before it that has not been played.
export function sideNeeds(save, id) {
  const { building, tier = 0 } = SIDE_QUESTS[id];
  const ids = Object.keys(SIDE_QUESTS);
  return { town: save.tier >= tier && (!building || save.built.includes(building)), first: ids.slice(0, ids.indexOf(id)).find((other) => !sidePlayed(save, other)) };
}

// The side quests that can be played. As each waits for all before it to have been played, two never open at once. One that
// has been played is never locked again.
export function openSides(save) {
  return Object.keys(SIDE_QUESTS).filter((id) => {
    const { town, first } = sideNeeds(save, id);
    return sidePlayed(save, id) || (town && !first);
  });
}

// How much the coach takes off, in hundredths: one for every level in the party. GROWTH.most keeps it to 90.
export const coachOff = partyLevel;

// Every stage the coach goes to, what it costs (`full` before the party's levels are counted), and whether
// the purse holds enough. The first is free and always open.
export function coachStops(save) {
  const off = coachOff(save);
  return FARES.slice(0, farthestStage(save) + 1).map((full) => {
    const fare = Math.round((full * (100 - off)) / 100);
    return { full, fare, enough: save.gold >= fare };
  });
}

// The fare is kept apart until the first hop, so that it can be given back.
export function payFare(save, stage) {
  const stop = coachStops(save)[stage];
  if (!stop?.enough) return { ok: false };
  save.gold -= stop.fare;
  save.fare = stop.fare;
  return { ok: true };
}

export function returnFare(save) {
  save.gold += save.fare;
  save.fare = 0;
}

// The Daily opens at a level of the player's own. Whoever has ridden one keeps it, for those from before that. Once it is
// open, each new course is told of until it is looked at.
export const dailyOpen = (store) => store.daily.turn >= 0 || standing(recordOf(store)).level >= DAILY.level;
export const newDaily = (store, now) => dailyOpen(store) && store.dailySeen !== turnOf(now);
