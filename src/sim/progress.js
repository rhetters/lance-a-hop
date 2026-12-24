// Pure economy rules over the saved state: banking a run, building, upgrading, recruiting.
import { HEROES, BUILDINGS, TIERS, STEPS, TRADE, heroById, buildingById, gatherFrom } from '../heroes.js';

const RES = ['gold', 'wood', 'stone', 'prestige'];

export function shortfall(save, cost) {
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

export function bank(save, haul) {
  for (const r of RES) save[r] = (save[r] || 0) + (haul[r] || 0);
  return save;
}

export function nextTier(save) {
  const t = save.tier + 1;
  return t < TIERS.length ? { tier: t, ...TIERS[t] } : null;
}

// Whether the next rank only waits for its price.
export function rankOpen(save) {
  const next = nextTier(save);
  return !!next && (!next.needs || save.built.includes(next.needs));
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

export function buildingState(save, id) {
  const b = buildingById(id);
  if (save.built.includes(id)) return 'built';
  if (b.grail && !save.grail) return 'locked';
  if (save.tier < b.tier || (b.needs && !save.built.includes(b.needs))) return 'locked';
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

// How often a quest goes on from the start of its stage after the whole party has fallen.
export function checkpoints(save) {
  const given = (list) => list.reduce((sum, x) => sum + (x.checkpoints || 0), 0);
  return given(TIERS.slice(0, save.tier + 1)) + given(BUILDINGS.filter((b) => save.built.includes(b.id)));
}

// Fills every free place, in the order people joined, so nobody has to be put in by hand until
// there are more people than places.
export function settleParty(save) {
  const want = [save.hero, ...(save.party || []), ...save.recruited];
  save.party = [...new Set(want)].filter((id) => save.recruited.includes(id)).slice(0, partySize(save));
  save.hero = save.party[0];
  return save.party;
}

// Puts one of the party at its head.
export function lead(save, id) {
  if (!save.party.includes(id)) return false;
  save.party = [id, ...save.party.filter((other) => other !== id)];
  save.hero = id;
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

// The Market sells what the player has already learned to gather.
export function sells(save, res) {
  return save.built.includes('market') && gatherFrom(save.built)[res] > 0;
}

export function tradePrice(goods) {
  return Object.entries(TRADE).reduce((sum, [res, each]) => sum + (goods[res] || 0) * each, 0);
}

export function trade(save, goods) {
  const price = tradePrice(goods);
  if (!price || Object.keys(TRADE).some((res) => goods[res] && !sells(save, res))) return { ok: false, reason: 'goods' };
  if (save.gold < price) return { ok: false, reason: 'cost' };
  save.gold -= price;
  for (const res of Object.keys(TRADE)) save[res] += goods[res] || 0;
  return { ok: true, price };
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
    const price = tradePrice(goods);
    if (price) out.push({ id, goods, price, gold: cost.gold, enough: save.gold >= price + cost.gold });
  }
  return out;
}

export function readyPeople(save) {
  return HEROES.filter((h) => heroState(save, h.id) === 'ready').length;
}

export { HEROES, BUILDINGS, TIERS };
