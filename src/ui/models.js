// What each screen is to show, worked out from the save. Nothing here draws or changes anything.
import { TIDINGS } from '../data/notices.js';
import { WORLDS } from '../data/worlds.js';
import { HEROES, TIERS, heroById, buildingById } from '../data/heroes.js';
import { SIDE_QUESTS } from '../data/side-quests.js';
import { growth } from '../sim/levels.js';
import { mayGive } from '../sim/kingdom.js';
import { deedsDone, recordOf, standing } from '../sim/record.js';
import { hasMap } from './map-spots.js';
import { coachStops, wanting, buildingState, heroState, nextTier, rankNeeds, canAfford, buildable, readyPeople, worksList, openSides, newDaily } from '../sim/progress.js';

// What to do about something that is missing, in words.
function toBuild(id) {
  const { name, the = 'a' } = buildingById(id);
  return ['Build', the, name].filter(Boolean).join(' ');
}

// What the player has met so far.
export function purseShown(store) {
  const has = (id) => store.built.includes(id);
  return ['gold', ...['wood', 'stone', 'prestige'].filter((r) => store[r] > 0 || { wood: has('woodworks'), stone: has('stoneworks'), prestige: has('tiltyard') || store.tier > 1 }[r])];
}

// Leads a new player by the hand, to the first two buildings and to the first recruit.
function guide(store) {
  if (buildingState(store, 'woodworks') === 'ready') return { page: 'village', to: 'woodworks' };
  // The Village waits for it.
  if (buildingState(store, 'market') === 'ready') return { page: 'village', to: 'market' };
  if (store.recruited.length === 1 && heroState(store, 'galahop') === 'ready') return { page: 'people', to: 'galahop' };
  return null;
}

export function signs(store) {
  return {
    tier: store.tier,
    tierName: TIERS[store.tier].name,
    toBuild: buildable(store).length + wanting(store).filter((w) => w.enough).length,
    ready: readyPeople(store),
    sides: freshSides(store).length,
    // All that is new on the menu, but for what the two signs tell of themselves.
    awaits: freshSides(store).length + menuNews(store) + (newDaily(store, Date.now()) ? 1 : 0),
    beckon: guide(store)?.page,
  };
}

// The farthest stage the player has reached and can pay the coach to.
export const farthestPaid = (store) => coachStops(store).findLastIndex((s) => s.enough);

// Stages the coach can now take the player to, and could not when the map was last opened.
export const newStops = (store) => (hasMap() ? Math.max(0, farthestPaid(store) - store.coachSeen) : 0);

// How the party has grown since `before`, what each had learned when the quest began.
export function grownModel(store, before) {
  return store.party.map((id) => {
    const then = growth(before[id]);
    const now = growth(store.xp[id]);
    return { id, ...now, gained: store.xp[id] - (before[id] || 0), rose: now.level > then.level };
  });
}

// Side quests that have opened since the player last looked at the list of them.
const freshSides = (store) => openSides(store).filter((id) => !store.sideSeen.includes(id));

export function sidesModel(store) {
  const open = openSides(store);
  const fresh = freshSides(store);
  return Object.entries(SIDE_QUESTS).map(([id, { name, best, building, stage, tier }]) => ({
    id,
    name,
    best: store[best],
    open: open.includes(id),
    fresh: fresh.includes(id),
    wants: building ? toBuild(building) : stage ? `Reach the ${WORLDS[stage].name}` : `Upgrade to a ${TIERS[tier].name}`,
  }));
}

// What is new behind each tab of the Hear ye scroll. The leaderboard asks for a name until there is one.
export const scrollNews = (store) => ({
  tidings: store.heard !== TIDINGS[0].line ? 1 : 0,
  deeds: deedsDone(recordOf(store)).filter((d) => !store.deedsSeen.includes(d.id)).length,
  board: store.boardSeen && store.boardName ? 0 : 1,
});

function menuNews(store) {
  const { tidings, deeds } = scrollNews(store);
  return tidings + deeds;
}

// The red counts on the two buttons that lead away from a side quest: the sum of those behind them.
export function sideMarks(store) {
  const { deeds, board } = scrollNews(store);
  const { toBuild, ready, awaits } = signs(store);
  return { scores: deeds + board, menu: toBuild + ready + awaits };
}

export function menuModel(store) {
  const hour = new Date().getHours();
  return {
    party: store.party,
    signs: signs(store),
    daily: newDaily(store, Date.now()),
    heroName: heroById(store.hero).name,
    best: store.best,
    grail: store.grail,
    justWon: store.justWon,
    level: standing(recordOf(store)).level,
    levels: store.party.map((id) => growth(store.xp[id]).level),
    news: menuNews(store),
    kingdom: mayGive(store),
    // The glow is kept for the Beacon.
    calls: buildingState(store, 'beacon') === 'ready',
    evening: hour >= 17 || hour < 5,
  };
}

export function peopleModel(store) {
  return {
    have: store,
    beckon: guide(store)?.to,
    // Fewer than could ride, by the player's own choice.
    small: store.places > 0,
    slots: [0, 1, 2].map((i) => {
      const opens = TIERS.find((t) => t.party > i);
      return { id: store.party[i], level: growth(store.xp[store.party[i]]).level, wants: TIERS[store.tier].party > i ? '' : opens.name };
    }),
    rows: HEROES.map((h) => ({
      id: h.id,
      name: h.name,
      cost: h.cost,
      wants: h.needs ? toBuild(h.needs) : '',
      state: heroState(store, h.id),
      place: store.party.indexOf(h.id),
      ...growth(store.xp[h.id]),
    })),
  };
}

export function villageModel(store) {
  const next = nextTier(store);
  const { ahead, done } = worksList(store);
  const needs = rankNeeds(store);
  const homeOf = (id) => `Home of ${HEROES.find((h) => h.needs === id)?.name}`;
  // What the Market asks for all that a work lacks, where there is gold enough for both.
  const deals = new Map(wanting(store).filter((w) => w.enough).map((w) => [w.id, w.price]));
  // Whatever grows is called by what it is to become, which is what the player pays for.
  const hall = next
    ? { name: next.name, cost: next.cost, grows: true, note: next.note, wants: needs && toBuild(needs), state: needs ? 'locked' : canAfford(store, next.cost) ? 'ready' : deals.has(`rank${next.tier}`) ? 'trade' : 'short', deal: deals.get(`rank${next.tier}`) }
    : { name: TIERS[store.tier].name, state: 'built', note: TIERS[store.tier].note };
  const line = (id) => {
    if (id.startsWith('rank')) return { id: 'townHall', stands: 'townHall', ...hall };
    const b = buildingById(id);
    const state = deals.has(id) ? 'trade' : buildingState(store, id);
    return {
      id,
      cost: b.cost,
      state,
      deal: deals.get(id),
      stands: state === 'built' ? id : b.from,
      grows: !!b.from,
      name: b.name,
      note: b.note || homeOf(id),
      // Everyone's homes take a Kingdom, so asking for them all says it whole at any rank.
      wants: b.everyone ? 'Recruit all other people' : store.tier < b.tier ? `Upgrade to a ${TIERS[b.tier].name}` : b.needs ? toBuild(b.needs) : b.grail ? 'Find the Holy Grail' : '',
    };
  };
  // What can be worked towards now comes before what is locked.
  const lines = ahead.map(line);
  const isLocked = (w) => w.state === 'locked';
  return {
    heroId: store.hero,
    tier: store.tier,
    tierName: TIERS[store.tier].name,
    have: store,
    built: store.built,
    beckon: guide(store)?.to,
    works: [...lines.filter((w) => !isLocked(w)), ...lines.filter(isLocked), ...(next ? [] : [{ id: 'townHall', ...hall }]), ...done.map(line)],
  };
}
