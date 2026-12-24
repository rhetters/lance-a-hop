// The people of Camelot, the buildings that house them, and the Town Hall tiers.
// Pure data, shared by simulation, rendering and UI.

// Heroes differ in looks only. What a run gathers comes from the buildings, so anyone may ride.
export const HEROES = [
  {
    id: 'lance', name: 'Sir Lance-a-Hop', needs: null, cost: {},
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#D9432B', plume: '#D9432B', cape: '#B02A22', grip: [0.19, 0.33, 0.317], arm: [[0.012, 0.375, 0.17], [0.05, 0.325, 0.235], [0.127, 0.325, 0.291]], shoulder: [0.06, 0.37, -0.14], swing: [20, 5] },
  },
  {
    id: 'galahop', name: 'Sir Gala-hop', needs: 'tiltyard', cost: { gold: 15 },
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#2F8A4A', plume: '#2F9A4F',
      grip: [0.245, 0.235, 0.3], arm: [[0.03, 0.355, 0.2], [0.08, 0.27, 0.265], [0.179, 0.249, 0.286]], shoulder: [-0.02, 0.36, -0.17], swing: [20, 0] },
  },
  {
    id: 'percivault', name: 'Sir Perci-vault', needs: 'smithy', cost: { gold: 40 },
    skin: { body: 'armor', head: 'crest', tool: 'lance', tabard: '#7A4A2A', plume: '#5C636B',
      grip: [-0.05, 0.17, 0.3], arm: [[-0.05, 0.39, 0.2], [-0.05, 0.29, 0.25], [-0.05, 0.218, 0.28]], shoulder: [-0.05, 0.37, -0.22] },
  },
  {
    id: 'bounceivere', name: 'Sir Bounce-ivere', needs: 'stables', cost: { prestige: 3 },
    skin: { body: 'armor', head: 'bucket', tool: 'lance', tabard: '#2F62B8', plume: '#2F7FD6',
      grip: [0.24, 0.24, 0.335], arm: [[0.02, 0.36, 0.21], [0.06, 0.27, 0.285], [0.168, 0.252, 0.315]], shoulder: [-0.02, 0.34, -0.2], swing: [20, 0] },
  },
  {
    id: 'guinevault', name: 'Guinevault', needs: 'vault', cost: { prestige: 6 },
    skin: { body: 'armor', head: 'circlet', tool: 'lance', tabard: '#1F8F86', plume: '#6E4526', cape: '#CFE3E3',
      grip: [0.265, 0.375, 0.34], arm: [[0.05, 0.415, 0.18], [0.12, 0.395, 0.245], [0.207, 0.383, 0.302]], shoulder: [0, 0.38, -0.15], tail: [-0.14, 0.54, 0] },
  },
  {
    id: 'uther', name: 'Uther Spring-dragon', needs: 'keep', cost: { prestige: 10 },
    skin: { body: 'armor', head: 'crest', tool: 'lance', tabard: '#2E7D3A', plume: '#3FA04B',
      grip: [0.185, 0.275, 0.32], arm: [[0, 0.365, 0.2], [0.055, 0.29, 0.25], [0.133, 0.281, 0.292]], shoulder: [0, 0.36, -0.2] },
  },
  {
    id: 'lady', name: 'Lady of the Leap', needs: 'bower', cost: { prestige: 15 },
    skin: { body: 'gown', head: 'circlet', tool: 'pennon', tabard: '#F4EFE4', plume: '#E5866B',
      grip: [0.185, 0.42, 0.305], arm: [[0.03, 0.43, 0.15], [0.09, 0.4, 0.215], [0.147, 0.412, 0.269]], shoulder: [0.04, 0.42, -0.15], swing: [22, 8] },
  },
  {
    id: 'merlin', name: 'Mini Merlin', needs: 'tower', cost: { prestige: 20 },
    skin: { body: 'robe', head: 'hat', tool: 'staff', tabard: '#3247A8', plume: '#E2B23A',
      grip: [0.17, 0.335, 0.32], arm: [[0.02, 0.4, 0.16], [0.075, 0.36, 0.22], [0.132, 0.345, 0.28]], shoulder: [0, 0.4, -0.16] },
  },
  {
    id: 'arthur', name: 'King Arthur', needs: 'roundTable', cost: { prestige: 30 },
    skin: { body: 'armor', head: 'crown', tool: 'lance', tabard: '#F1ECE2', plume: '#E2B23A', cape: '#A8242A',
      grip: [0.26, 0.305, 0.325], arm: [[0.03, 0.4, 0.2], [0.09, 0.32, 0.265], [0.192, 0.311, 0.301]], shoulder: [0, 0.37, -0.2] },
  },
];

// `needs` names a building that must stand first. `from` names the building this one grows out of,
// on the same plot. `note` says what it brings.
export const BUILDINGS = [
  { id: 'woodworks', name: 'Woodworks', tier: 0, cost: { gold: 15 }, note: 'Wood appeareth on thy quests' },
  { id: 'market', name: 'Market', tier: 0, cost: { gold: 10 }, needs: 'woodworks', note: 'Gold buyeth what thy works lack' },
  { id: 'tiltyard', name: 'Tiltyard', tier: 1, cost: { wood: 4, gold: 15 } },
  { id: 'stoneworks', name: 'Stone Works', tier: 1, cost: { wood: 8, gold: 30 }, needs: 'woodworks', note: 'Stone appeareth on thy quests' },
  { id: 'lumbermill', name: 'Lumbermill', tier: 1, cost: { wood: 14, gold: 50 }, needs: 'woodworks', from: 'woodworks', note: 'Twice the wood' },
  { id: 'smithy', name: 'Smithy', tier: 2, cost: { wood: 12, stone: 6, gold: 50 } },
  { id: 'quarry', name: 'Quarry', tier: 2, cost: { wood: 24, stone: 14, gold: 90 }, needs: 'stoneworks', from: 'stoneworks', note: 'Twice the stone' },
  { id: 'stables', name: 'Stables', tier: 2, cost: { wood: 34, stone: 20, gold: 120 } },
  { id: 'vault', name: "Queen's Vault", tier: 3, cost: { wood: 44, stone: 40, gold: 220 } },
  { id: 'keep', name: 'Pendragon Keep', tier: 3, cost: { wood: 56, stone: 60, gold: 300 } },
  { id: 'bower', name: 'Rose Bower', tier: 3, cost: { wood: 70, stone: 50, gold: 380 } },
  { id: 'tower', name: 'Mage Tower', tier: 4, cost: { wood: 80, stone: 90, gold: 600 } },
  { id: 'roundTable', name: 'Round Table Hall', tier: 4, cost: { wood: 110, stone: 120, gold: 900 }, note: 'A second checkpoint, and King Arthur', checkpoints: 1 },
  // Paid for by winning the Grail. It has no plot: it lights the Grail over the great hall.
  { id: 'beacon', name: 'Holy Grail Beacon', tier: 0, cost: {}, grail: true, note: 'Shineth over all Camelot' },
];

// What one piece costs at the Market, in gold. A little dear, so that gathering is still worth it, but
// a great quest's gold can go straight into the town.
export const TRADE = { wood: 2, stone: 3 };

// Hamlet, Village, Town, City, Kingdom. Each step is a Town Hall upgrade. `party` is how many may
// ride out together. `checkpoints`, here and on a building, is how often a quest may go on from the
// start of a stage once everyone has fallen.
export const TIERS = [
  { name: 'Hamlet', cost: null, party: 1 },
  { name: 'Village', cost: { wood: 2, gold: 15 }, party: 2, needs: 'woodworks', note: 'a party of two' },
  { name: 'Town', cost: { wood: 12, stone: 4, gold: 45 }, party: 3, needs: 'stoneworks', note: 'a party of three' },
  { name: 'City', cost: { wood: 44, stone: 34, gold: 180 }, party: 3, note: 'room for nobler works' },
  { name: 'Kingdom', cost: { wood: 80, stone: 80, gold: 500 }, party: 3, note: 'a checkpoint on each quest', checkpoints: 1 },
];

// The order things are offered in, each affordable a little after the one before. `rank1` to
// `rank4` are the Town Hall's own steps.
export const STEPS = [
  'woodworks', 'market', 'rank1', 'tiltyard', 'stoneworks', 'rank2', 'smithy', 'lumbermill', 'quarry', 'stables',
  'rank3', 'vault', 'keep', 'bower', 'rank4', 'tower', 'roundTable', 'beacon',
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
    wood: has('woodworks') ? (has('lumbermill') ? 4 : 2) : 0,
    stone: has('stoneworks') ? (has('quarry') ? 4 : 2) : 0,
  };
}

// No bundles until the Woodworks stands. Then every one is wood until the Stone Works does, and
// after that wood and stone take turns.
export function pickupKind(gather, index) {
  if (gather.stone > 0 && (index % 2 === 1 || !gather.wood)) return 'stone';
  return gather.wood > 0 ? 'wood' : null;
}
