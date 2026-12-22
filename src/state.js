// Save data + economy rules (buildings, town hall tiers, recruiting, decrees).
// Pure functions over a plain save object so they can be tested in Node.
import { BUILDINGS, HEROES, TIERS, DECREE_KINDS } from './data.js';

export const SAVE_KEY = 'lance-a-hop.save.v2';
export const MATS = ['wood', 'stone', 'gold'];

export function defaultSettings() {
  return { sfx: 0.8, music: 0.45, haptics: true, reducedMotion: false, quality: 'fancy', hints: true };
}

export function defaultSave() {
  return {
    v: 2,
    mats: { wood: 0, stone: 0, gold: 0 },
    prestige: 0,
    best: 0,
    hall: 1,
    buildings: {},
    heroes: { lance: true },
    hero: 'lance',
    decrees: [],
    decreeCount: 0,
    stats: { runs: 0, hops: 0, perfects: 0, arches: 0 },
    settings: defaultSettings(),
  };
}

export function loadSave(storage) {
  const base = defaultSave();
  try {
    const raw = storage && storage.getItem(SAVE_KEY);
    if (!raw) return ensureDecrees(base);
    const s = JSON.parse(raw);
    const merged = {
      ...base, ...s,
      mats: { ...base.mats, ...(s.mats || {}) },
      heroes: { ...base.heroes, ...(s.heroes || {}) },
      buildings: { ...(s.buildings || {}) },
      stats: { ...base.stats, ...(s.stats || {}) },
      settings: { ...base.settings, ...(s.settings || {}) },
      decrees: Array.isArray(s.decrees) ? s.decrees : [],
    };
    if (!HEROES.find((h) => h.id === merged.hero && merged.heroes[h.id])) merged.hero = 'lance';
    return ensureDecrees(merged);
  } catch {
    return ensureDecrees(base);
  }
}

export function persist(save, storage) {
  try { storage && storage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* storage full or private mode */ }
}

// ---------- costs ----------
export function canAfford(save, cost) {
  if (!cost) return true;
  return Object.entries(cost).every(([k, v]) => (k === 'prestige' ? save.prestige : save.mats[k] || 0) >= v);
}
function pay(save, cost) {
  for (const [k, v] of Object.entries(cost || {})) {
    if (k === 'prestige') save.prestige -= v; else save.mats[k] -= v;
  }
}

// ---------- settlement ----------
export const tierOf = (save) => TIERS[Math.max(0, Math.min(TIERS.length - 1, save.hall - 1))];
export const settlementName = (save) => tierOf(save).name;

export function hallStatus(save) {
  const next = TIERS[save.hall];
  if (!next) return { state: 'max', next: null };
  if (next.requires && !save.buildings[next.requires]) {
    const b = BUILDINGS.find((x) => x.id === next.requires);
    return { state: 'locked', next, reason: `Requireth ${b.name}` };
  }
  return { state: canAfford(save, next.cost) ? 'ready' : 'poor', next };
}

export function upgradeHall(save) {
  const st = hallStatus(save);
  if (st.state !== 'ready') return false;
  pay(save, st.next.cost);
  save.hall += 1;
  return true;
}

export function buildingStatus(save, b) {
  if (save.buildings[b.id]) return 'built';
  if (save.hall < b.tier) return 'locked';
  return canAfford(save, b.cost) ? 'ready' : 'poor';
}

export function build(save, id) {
  const b = BUILDINGS.find((x) => x.id === id);
  if (!b || buildingStatus(save, b) !== 'ready') return false;
  pay(save, b.cost);
  save.buildings[id] = true;
  return true;
}

// ---------- people ----------
export function heroStatus(save, h) {
  if (h.future) return 'future';
  if (save.heroes[h.id]) return 'owned';
  const r = h.requires || {};
  if (r.building && !save.buildings[r.building]) return 'locked';
  if (r.tier && save.hall < r.tier) return 'locked';
  return save.prestige >= h.prestige ? 'ready' : 'poor';
}

export function recruit(save, id) {
  const h = HEROES.find((x) => x.id === id);
  if (!h || heroStatus(save, h) !== 'ready') return false;
  save.prestige -= h.prestige;
  save.heroes[id] = true;
  save.hero = id;
  return true;
}

export function perksFor(save, heroId = save.hero) {
  const b = save.buildings;
  return {
    woodBonus: b.lodge ? 1 : 0,
    stoneBonus: b.quarry ? 1 : 0,
    goldBonus: b.market ? 1 : 0,
    archBonus: b.heraldGate ? 1 : 0,
    archMult: heroId === 'arthur' ? 2 : 1,
    decreeMult: b.roundTable ? 2 : 1,
  };
}

// ---------- royal decrees ----------
export function makeDecree(save, exclude = [], rnd = Math.random) {
  const pool = DECREE_KINDS.filter((k) => !exclude.includes(k.kind));
  const k = pool[Math.floor(rnd() * pool.length)] || DECREE_KINDS[0];
  const level = Math.min(k.targets.length - 1, Math.floor(save.decreeCount / 3));
  return { kind: k.kind, target: k.targets[level], reward: 2 + level, level };
}

export function ensureDecrees(save, rnd = Math.random) {
  while (save.decrees.length < 3) {
    save.decrees.push(makeDecree(save, save.decrees.map((d) => d.kind), rnd));
  }
  return save;
}

export function decreeText(d) {
  return DECREE_KINDS.find((k) => k.kind === d.kind).text(d.target);
}

export function decreeValue(d, run) {
  switch (d.kind) {
    case 'score': return run.score;
    case 'hops': return run.hops;
    case 'streak': return run.maxStreak;
    case 'perfects': return run.perfects;
    case 'arches': return run.arches;
    case 'gathered': return run.gatheredTotal;
    default: return 0;
  }
}

/** Check decrees against live run stats. Completed decrees pay out and are replaced
 *  by fresh ones that only begin counting from the next quest. */
export function checkDecrees(save, run, runId, rnd = Math.random) {
  const done = [];
  const mult = perksFor(save).decreeMult;
  save.decrees = save.decrees.map((d) => {
    if (d.fresh === runId) return d;
    if (decreeValue(d, run) >= d.target) {
      const reward = d.reward * mult;
      save.prestige += reward;
      save.decreeCount += 1;
      done.push({ ...d, reward });
      const others = save.decrees.map((x) => x.kind);
      return { ...makeDecree(save, others, rnd), fresh: runId };
    }
    return d;
  });
  return done;
}

export function finishRun(save, run) {
  const newBest = run.score > save.best;
  if (newBest) save.best = run.score;
  save.stats.runs += 1;
  save.stats.hops += run.hops;
  save.stats.perfects += run.perfects;
  save.stats.arches += run.arches;
  save.decrees = save.decrees.map(({ fresh, ...d }) => d);
  return { newBest };
}
