// The people of Camelot, the buildings that house them, and the Town Hall tiers.
// Pure data, shared by simulation, rendering and UI.

export const MATERIALS = ['wood', 'stone'];

export const HEROES = [
  {
    id: 'lance', name: 'Sir Lance-a-Hop', gathers: ['wood'], haul: 1, archBonus: 0,
    perk: 'Gathers wood', needs: null, cost: 0,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#D9432B', plume: '#B5503F' },
  },
  {
    id: 'merlin', name: 'Mini Merlin', gathers: ['stone'], haul: 1, archBonus: 0,
    perk: 'Gathers stone', needs: 'tower', cost: 5,
    skin: { body: 'robe', head: 'hat', tool: 'staff', tabard: '#2F4A6E', plume: '#E2B23A' },
  },
  {
    id: 'pounce', name: 'Princess Pounce', gathers: ['wood', 'stone'], haul: 1, archBonus: 0,
    perk: 'Gathers both', needs: 'bower', cost: 10,
    skin: { body: 'gown', head: 'circlet', tool: 'pennon', tabard: '#C9566B', plume: '#8A5A2B' },
  },
  {
    id: 'galahop', name: 'Sir Gala-hop', gathers: ['wood'], haul: 2, archBonus: 0,
    perk: 'Twice the wood', needs: 'tiltyard', cost: 15,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#E9E3D3', plume: '#4F7A3A' },
  },
  {
    id: 'percivault', name: 'Sir Perci-vault', gathers: ['stone'], haul: 2, archBonus: 0,
    perk: 'Twice the stone', needs: 'smithy', cost: 20,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#3C7A4E', plume: '#D8892B' },
  },
  {
    id: 'bounceivere', name: 'Sir Bounce-ivere', gathers: ['wood', 'stone'], haul: 2, archBonus: 0,
    perk: 'Twice of both', needs: 'stables', cost: 25,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#3F6FA8', plume: '#E2B23A' },
  },
  {
    id: 'uther', name: 'Uther Spring-dragon', gathers: ['wood', 'stone'], haul: 1, archBonus: 1,
    perk: 'Arches pay more', needs: 'keep', cost: 35,
    skin: { body: 'armor', head: 'crest', tool: 'lance', tabard: '#6E1F24', plume: '#1C1B1D' },
  },
  {
    id: 'arthur', name: 'King Arthur', gathers: ['wood', 'stone'], haul: 2, archBonus: 1,
    perk: 'Twice of all', needs: 'roundTable', cost: 60,
    skin: { body: 'armor', head: 'crown', tool: 'lance', tabard: '#1F3E7A', plume: '#E2B23A' },
  },
];

export const BUILDINGS = [
  { id: 'tower', name: 'Mage Tower', tier: 0, cost: { wood: 15 } },
  { id: 'bower', name: 'Rose Bower', tier: 1, cost: { wood: 20, stone: 15 } },
  { id: 'tiltyard', name: 'Tiltyard', tier: 1, cost: { wood: 30, stone: 10 } },
  { id: 'smithy', name: 'Smithy', tier: 2, cost: { wood: 30, stone: 40 } },
  { id: 'stables', name: 'Stables', tier: 2, cost: { wood: 50, stone: 30 } },
  { id: 'keep', name: 'Pendragon Keep', tier: 3, cost: { wood: 60, stone: 90 } },
  { id: 'roundTable', name: 'Round Table Hall', tier: 4, cost: { wood: 100, stone: 120 } },
];

// Hamlet, Village, Town, City, Kingdom. Each step is a Town Hall upgrade.
export const TIERS = [
  { name: 'Hamlet', cost: null, cottages: 2 },
  { name: 'Village', cost: { wood: 20 }, cottages: 4 },
  { name: 'Town', cost: { wood: 45, stone: 30, prestige: 10 }, cottages: 6 },
  { name: 'City', cost: { wood: 90, stone: 80, prestige: 25 }, cottages: 9 },
  { name: 'Kingdom', cost: { wood: 160, stone: 150, prestige: 50 }, cottages: 12 },
];

export function heroById(id) {
  return HEROES.find((h) => h.id === id) || HEROES[0];
}

export function buildingById(id) {
  return BUILDINGS.find((b) => b.id === id) || null;
}

// Which material a given platform holds depends on who is playing.
export function pickupKind(hero, index) {
  const g = hero.gathers;
  return g.length === 1 ? g[0] : g[index % g.length];
}
