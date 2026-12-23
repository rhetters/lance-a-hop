// Pure economy rules over the saved state: banking a run, building, upgrading, recruiting.
import { HEROES, BUILDINGS, TIERS, heroById, buildingById } from '../heroes.js';

const RES = ['wood', 'stone', 'prestige'];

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

export function upgradeTier(save) {
  const next = nextTier(save);
  if (!next) return { ok: false, reason: 'top' };
  if (!canAfford(save, next.cost)) return { ok: false, reason: 'cost', short: shortfall(save, next.cost) };
  pay(save, next.cost);
  save.tier = next.tier;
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
  return (save.prestige || 0) >= h.cost ? 'ready' : 'short';
}

export function recruit(save, id) {
  const h = heroById(id);
  const state = heroState(save, id);
  if (state === 'recruited') return { ok: false, reason: 'recruited' };
  if (state === 'locked') return { ok: false, reason: 'building' };
  if (state === 'short') return { ok: false, reason: 'cost', short: shortfall(save, { prestige: h.cost }) };
  save.prestige -= h.cost;
  save.recruited.push(id);
  return { ok: true };
}

export function choose(save, id) {
  if (!save.recruited.includes(id)) return false;
  save.hero = id;
  return true;
}

// Everything the save could build right now: buildings by id, and the next rank as rank1 to rank4.
export function buildable(save) {
  const next = nextTier(save);
  const out = BUILDINGS.filter((b) => buildingState(save, b.id) === 'ready').map((b) => b.id);
  if (next && canAfford(save, next.cost)) out.push(`rank${next.tier}`);
  return out;
}

// Whether any of it is new since the player last looked. What can no longer be built is forgotten,
// so it is news again when it comes back.
export function buildNews(save) {
  const now = buildable(save);
  save.seen = save.seen.filter((id) => now.includes(id));
  return save.runs > 0 && now.some((id) => !save.seen.includes(id));
}

export function markSeen(save) {
  save.seen = buildable(save);
}

export { HEROES, BUILDINGS, TIERS };
