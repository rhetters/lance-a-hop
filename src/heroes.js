// The people of Camelot, the buildings that house them, and the Town Hall tiers.
// Pure data, shared by simulation, rendering and UI.

export const MATERIALS = ['wood', 'stone'];

// Heroes differ in looks only. What a run gathers comes from the buildings, so anyone may ride.
export const HEROES = [
  {
    id: 'lance', name: 'Sir Lance-a-Hop', needs: null, cost: 0,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#D9432B', plume: '#D9432B', cape: '#B02A22', grip: [0.19, 0.33, 0.317], arm: [[0.012, 0.375, 0.17], [0.05, 0.325, 0.235], [0.127, 0.325, 0.291]], shoulder: [0.06, 0.37, -0.14] },
  },
  {
    id: 'galahop', name: 'Sir Gala-hop', needs: 'tiltyard', cost: 5,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#2F8A4A', plume: '#2F9A4F' },
  },
  {
    id: 'percivault', name: 'Sir Perci-vault', needs: 'smithy', cost: 10,
    skin: { body: 'armor', head: 'crest', tool: 'lance', tabard: '#7A4A2A', plume: '#5C636B' },
  },
  {
    id: 'bounceivere', name: 'Sir Bounce-ivere', needs: 'stables', cost: 15,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#2F62B8', plume: '#2F7FD6' },
  },
  {
    id: 'guinevault', name: 'Guinevault', needs: 'vault', cost: 20,
    skin: { body: 'armor', head: 'circlet', tool: 'lance', tabard: '#1F8F86', plume: '#6E4526', cape: '#CFE3E3' },
  },
  {
    id: 'uther', name: 'Uther Spring-dragon', needs: 'keep', cost: 30,
    skin: { body: 'armor', head: 'crest', tool: 'lance', tabard: '#2E7D3A', plume: '#3FA04B' },
  },
  {
    id: 'lady', name: 'Lady of the Leap', needs: 'bower', cost: 40,
    skin: { body: 'gown', head: 'circlet', tool: 'pennon', tabard: '#F4EFE4', plume: '#E5866B' },
  },
  {
    id: 'merlin', name: 'Mini Merlin', needs: 'tower', cost: 50,
    skin: { body: 'robe', head: 'hat', tool: 'staff', tabard: '#3247A8', plume: '#E2B23A' },
  },
  {
    id: 'arthur', name: 'King Arthur', needs: 'roundTable', cost: 60,
    skin: { body: 'armor', head: 'crown', tool: 'lance', tabard: '#F1ECE2', plume: '#E2B23A', cape: '#A8242A' },
  },
];

// `needs` names a building that must stand first. `note` says what a working building does.
export const BUILDINGS = [
  { id: 'lumbermill', name: 'Lumbermill', tier: 0, cost: { wood: 12 }, note: 'One more wood each find' },
  { id: 'stoneworks', name: 'Stone Works', tier: 0, cost: { wood: 15 }, note: 'Stone may be found' },
  { id: 'tower', name: 'Mage Tower', tier: 0, cost: { wood: 15 } },
  { id: 'quarry', name: 'Quarry', tier: 1, cost: { wood: 30, stone: 15 }, needs: 'stoneworks', note: 'One more stone each find' },
  { id: 'bower', name: 'Rose Bower', tier: 1, cost: { wood: 20, stone: 15 } },
  { id: 'tiltyard', name: 'Tiltyard', tier: 1, cost: { wood: 30, stone: 10 } },
  { id: 'smithy', name: 'Smithy', tier: 2, cost: { wood: 30, stone: 40 } },
  { id: 'stables', name: 'Stables', tier: 2, cost: { wood: 50, stone: 30 } },
  { id: 'vault', name: "Queen's Vault", tier: 2, cost: { wood: 40, stone: 50 } },
  { id: 'keep', name: 'Pendragon Keep', tier: 3, cost: { wood: 60, stone: 90 } },
  { id: 'roundTable', name: 'Round Table Hall', tier: 4, cost: { wood: 100, stone: 120 } },
];

// Hamlet, Village, Town, City, Kingdom. Each step is a Town Hall upgrade.
export const TIERS = [
  { name: 'Hamlet', cost: null, cottages: 0 },
  { name: 'Village', cost: { wood: 20 }, cottages: 2 },
  { name: 'Town', cost: { wood: 45, stone: 30, prestige: 10 }, cottages: 4 },
  { name: 'City', cost: { wood: 90, stone: 80, prestige: 25 }, cottages: 6 },
  { name: 'Kingdom', cost: { wood: 160, stone: 150, prestige: 50 }, cottages: 8 },
];

export function heroById(id) {
  return HEROES.find((h) => h.id === id) || HEROES[0];
}

export function buildingById(id) {
  return BUILDINGS.find((b) => b.id === id) || null;
}

// How much one bundle is worth, from the buildings that stand.
export function gatherFrom(built) {
  const has = (id) => built.includes(id);
  return {
    wood: has('lumbermill') ? 2 : 1,
    stone: has('stoneworks') ? (has('quarry') ? 2 : 1) : 0,
  };
}

// Every bundle is wood until the Stone Works stands, then wood and stone take turns.
export function pickupKind(gather, index) {
  return gather.stone > 0 && index % 2 === 1 ? 'stone' : 'wood';
}
