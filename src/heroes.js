// The people of Camelot, the buildings that house them, and the Town Hall tiers.
// Pure data, shared by simulation, rendering and UI.

export const MATERIALS = ['wood', 'stone'];

// Heroes differ in looks only. What a run gathers comes from the buildings, so anyone may ride.
export const HEROES = [
  {
    id: 'lance', name: 'Sir Lance-a-Hop', needs: null, cost: 0,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#D9432B', plume: '#D9432B', cape: '#B02A22', grip: [0.19, 0.33, 0.317], arm: [[0.012, 0.375, 0.17], [0.05, 0.325, 0.235], [0.127, 0.325, 0.291]], shoulder: [0.06, 0.37, -0.14], swing: [20, 5] },
  },
  {
    id: 'galahop', name: 'Sir Gala-hop', needs: 'tiltyard', cost: 5,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#2F8A4A', plume: '#2F9A4F',
      grip: [0.245, 0.235, 0.3], arm: [[0.03, 0.355, 0.2], [0.08, 0.27, 0.265], [0.179, 0.249, 0.286]], shoulder: [-0.02, 0.36, -0.17], swing: [20, 0] },
  },
  {
    id: 'percivault', name: 'Sir Perci-vault', needs: 'smithy', cost: 10,
    skin: { body: 'armor', head: 'crest', tool: 'lance', tabard: '#7A4A2A', plume: '#5C636B',
      grip: [-0.05, 0.17, 0.3], arm: [[-0.05, 0.39, 0.2], [-0.05, 0.29, 0.25], [-0.05, 0.218, 0.28]], shoulder: [-0.05, 0.37, -0.22] },
  },
  {
    id: 'bounceivere', name: 'Sir Bounce-ivere', needs: 'stables', cost: 15,
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#2F62B8', plume: '#2F7FD6',
      grip: [0.24, 0.24, 0.335], arm: [[0.02, 0.36, 0.21], [0.06, 0.27, 0.285], [0.168, 0.252, 0.315]], shoulder: [-0.02, 0.34, -0.2], swing: [20, 0] },
  },
  {
    id: 'guinevault', name: 'Guinevault', needs: 'vault', cost: 20,
    skin: { body: 'armor', head: 'circlet', tool: 'lance', tabard: '#1F8F86', plume: '#6E4526', cape: '#CFE3E3',
      grip: [0.265, 0.375, 0.34], arm: [[0.05, 0.415, 0.18], [0.12, 0.395, 0.245], [0.207, 0.383, 0.302]], shoulder: [0, 0.38, -0.15], tail: [-0.14, 0.54, 0] },
  },
  {
    id: 'uther', name: 'Uther Spring-dragon', needs: 'keep', cost: 30,
    skin: { body: 'armor', head: 'crest', tool: 'lance', tabard: '#2E7D3A', plume: '#3FA04B',
      grip: [0.185, 0.275, 0.32], arm: [[0, 0.365, 0.2], [0.055, 0.29, 0.25], [0.133, 0.281, 0.292]], shoulder: [0, 0.36, -0.2] },
  },
  {
    id: 'lady', name: 'Lady of the Leap', needs: 'bower', cost: 40,
    skin: { body: 'gown', head: 'circlet', tool: 'pennon', tabard: '#F4EFE4', plume: '#E5866B',
      grip: [0.185, 0.42, 0.305], arm: [[0.03, 0.43, 0.15], [0.09, 0.4, 0.215], [0.147, 0.412, 0.269]], shoulder: [0.04, 0.42, -0.15], swing: [22, 8] },
  },
  {
    id: 'merlin', name: 'Mini Merlin', needs: 'tower', cost: 50,
    skin: { body: 'robe', head: 'hat', tool: 'staff', tabard: '#3247A8', plume: '#E2B23A',
      grip: [0.17, 0.335, 0.32], arm: [[0.02, 0.4, 0.16], [0.075, 0.36, 0.22], [0.132, 0.345, 0.28]], shoulder: [0, 0.4, -0.16] },
  },
  {
    id: 'arthur', name: 'King Arthur', needs: 'roundTable', cost: 60,
    skin: { body: 'armor', head: 'crown', tool: 'lance', tabard: '#F1ECE2', plume: '#E2B23A', cape: '#A8242A',
      grip: [0.26, 0.305, 0.325], arm: [[0.03, 0.4, 0.2], [0.09, 0.32, 0.265], [0.192, 0.311, 0.301]], shoulder: [0, 0.37, -0.2] },
  },
];

// `needs` names a building that must stand first. `note` says what a working building does.
export const BUILDINGS = [
  { id: 'lumbermill', name: 'Lumbermill', tier: 0, cost: { wood: 12 }, note: 'One more wood each find' },
  { id: 'stoneworks', name: 'Stone Works', tier: 0, cost: { wood: 15 }, note: 'Stone may be found' },
  { id: 'tower', name: 'Mage Tower', tier: 0, cost: { wood: 15, stone: 10 }, needs: 'stoneworks' },
  { id: 'quarry', name: 'Quarry', tier: 1, cost: { wood: 30, stone: 15 }, needs: 'stoneworks', note: 'One more stone each find' },
  { id: 'bower', name: 'Rose Bower', tier: 1, cost: { wood: 20, stone: 15 } },
  { id: 'tiltyard', name: 'Tiltyard', tier: 1, cost: { wood: 30, stone: 10 } },
  { id: 'smithy', name: 'Smithy', tier: 2, cost: { wood: 30, stone: 40 } },
  { id: 'stables', name: 'Stables', tier: 2, cost: { wood: 50, stone: 30 } },
  { id: 'vault', name: "Queen's Vault", tier: 2, cost: { wood: 40, stone: 50 } },
  { id: 'keep', name: 'Pendragon Keep', tier: 3, cost: { wood: 60, stone: 90 } },
  { id: 'roundTable', name: 'Round Table Hall', tier: 4, cost: { wood: 100, stone: 120 } },
  // Paid for by winning the Grail. It has no plot: it lights the Grail over the great hall.
  { id: 'beacon', name: 'Holy Grail Beacon', tier: 0, cost: {}, grail: true, note: 'Shineth over all Camelot' },
];

// Hamlet, Village, Town, City, Kingdom. Each step is a Town Hall upgrade.
export const TIERS = [
  { name: 'Hamlet', cost: null },
  { name: 'Village', cost: { wood: 20 } },
  { name: 'Town', cost: { wood: 45, stone: 30, prestige: 10 } },
  { name: 'City', cost: { wood: 90, stone: 80, prestige: 25 } },
  { name: 'Kingdom', cost: { wood: 160, stone: 150, prestige: 50 } },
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
