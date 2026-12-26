// The people of Camelot, the buildings that house them, and the ranks of the town.
// Pure data, shared by simulation, rendering and UI.

// Heroes differ in looks only. What a run gathers comes from the buildings, so anyone may ride.
// `skin` is how the sculpted figure holds itself, in its own measurements: where the fist grips the
// weapon, the shoulder, elbow and wrist of that arm, the other shoulder, how the free arm turns ahead and
// inward to hold a hobby horse, how much higher that horse is held, how far the arm swings, and the
// root of a plait. `color` is for the plain figure that stands in while the sculpt loads.
export const HEROES = [
  {
    id: 'lance', name: 'Sir Lance-a-Hop', needs: null, cost: {},
    skin: { color: '#D9432B', grip: [0.19, 0.33, 0.317], arm: [[0.012, 0.375, 0.17], [0.05, 0.325, 0.235], [0.127, 0.325, 0.291]], shoulder: [0.06, 0.37, -0.14], rein: [0.98, 0.71], swing: [20, 5] },
  },
  {
    id: 'galahop', name: 'Sir Gala-hop', needs: 'tiltyard', cost: { prestige: 1 },
    skin: { color: '#2F8A4A',
      grip: [0.245, 0.235, 0.3], arm: [[0.03, 0.355, 0.2], [0.08, 0.27, 0.265], [0.179, 0.249, 0.286]], shoulder: [-0.02, 0.36, -0.17], rein: [1.17, 0.69], swing: [20, 0] },
  },
  {
    id: 'percivault', name: 'Sir Perci-vault', needs: 'smithy', cost: { prestige: 2 },
    skin: { color: '#7A4A2A',
      grip: [-0.05, 0.17, 0.3], arm: [[-0.05, 0.39, 0.2], [-0.05, 0.29, 0.25], [-0.05, 0.218, 0.28]], shoulder: [-0.05, 0.37, -0.22], rein: [1.02, 0.98] },
  },
  {
    id: 'bounceivere', name: 'Sir Bounce-ivere', needs: 'stables', cost: { prestige: 3 },
    skin: { color: '#2F62B8',
      grip: [0.24, 0.24, 0.335], arm: [[0.02, 0.36, 0.21], [0.06, 0.27, 0.285], [0.168, 0.252, 0.315]], shoulder: [-0.02, 0.34, -0.2], rein: [1.32, 0.9], swing: [20, 0] },
  },
  {
    id: 'guinevault', name: 'Guinevault', needs: 'vault', cost: { prestige: 6 },
    skin: { color: '#1F8F86',
      grip: [0.265, 0.375, 0.34], arm: [[0.05, 0.415, 0.18], [0.12, 0.395, 0.245], [0.207, 0.383, 0.302]], shoulder: [0.07, 0.41, -0.18], rein: [0.5, 1.2], lift: 0.05, swing: [0, 0], tail: [-0.14, 0.54, 0] },
  },
  {
    id: 'uther', name: 'Uther Spring-dragon', needs: 'keep', cost: { prestige: 10 },
    skin: { color: '#2E7D3A',
      grip: [0.185, 0.275, 0.32], arm: [[0, 0.365, 0.2], [0.055, 0.29, 0.25], [0.133, 0.281, 0.292]], shoulder: [0, 0.36, -0.2], rein: [1.08, 1.01] },
  },
  {
    id: 'lady', name: 'Lady of the Leap', needs: 'bower', cost: { prestige: 15 },
    skin: { color: '#F4EFE4',
      grip: [0.185, 0.42, 0.305], arm: [[0.03, 0.43, 0.15], [0.09, 0.4, 0.215], [0.147, 0.412, 0.269]], shoulder: [0.04, 0.42, -0.15], rein: [0, 1.15], swing: [22, 8] },
  },
  {
    id: 'merlin', name: 'Mini Merlin', needs: 'tower', cost: { prestige: 20 },
    skin: { color: '#3247A8',
      grip: [0.17, 0.335, 0.32], arm: [[0.02, 0.4, 0.16], [0.075, 0.36, 0.22], [0.132, 0.345, 0.28]], shoulder: [0, 0.4, -0.16], rein: [0.77, 0.74] },
  },
  {
    id: 'arthur', name: 'King Arthur', needs: 'roundTable', cost: { prestige: 30 },
    skin: { color: '#F1ECE2',
      grip: [0.26, 0.305, 0.325], arm: [[0.03, 0.4, 0.2], [0.09, 0.32, 0.265], [0.192, 0.311, 0.301]], shoulder: [0.12, 0.35, -0.2], rein: [0.8, 1.1] },
  },
];

// What a hero learns from a landing, and how much the first level takes. Each level after takes `more` than
// the one before. Levels make the coach cheaper and change nothing about the hop, so the leaderboard stays fair.
// With `most` at 30, a full party of three takes 90 hundredths off the coach, so it is never free.
export const GROWTH = { landing: 1, perfect: 2, first: 6, more: 4, most: 30 };

// `needs` names a building that must stand first. `from` names the building this one grows out of,
// on the same plot. `everyone` waits until all the people are recruited but the one whose home it is. `note` says what it brings. `the` is what to say
// before the name where "a" sounds wrong.
export const BUILDINGS = [
  { id: 'woodworks', name: 'Woodworks', the: 'the', tier: 0, cost: { gold: 15 }, note: 'Find wood on your quests' },
  { id: 'market', name: 'Market', tier: 0, cost: { gold: 10 }, needs: 'woodworks', note: 'Buy wood and stone with gold' },
  { id: 'tiltyard', name: 'Tiltyard', tier: 1, cost: { wood: 4, gold: 15 } },
  { id: 'stoneworks', name: 'Stone Works', the: 'the', tier: 1, cost: { wood: 8, gold: 30 }, needs: 'woodworks', note: 'Find stone on your quests' },
  { id: 'lumbermill', name: 'Lumbermill', tier: 1, cost: { wood: 14, gold: 50 }, needs: 'woodworks', from: 'woodworks', note: 'Twice the wood' },
  { id: 'smithy', name: 'Smithy', tier: 2, cost: { wood: 12, stone: 6, gold: 50 } },
  { id: 'quarry', name: 'Quarry', tier: 2, cost: { wood: 24, stone: 14, gold: 90 }, needs: 'stoneworks', from: 'stoneworks', note: 'Twice the stone' },
  { id: 'stables', name: 'Stables', the: 'the', tier: 2, cost: { wood: 34, stone: 20, gold: 120 } },
  { id: 'vault', name: "Queen's Vault", the: 'the', tier: 3, cost: { wood: 44, stone: 40, gold: 220 } },
  { id: 'keep', name: 'Pendragon Keep', the: '', tier: 3, cost: { wood: 56, stone: 60, gold: 300 } },
  { id: 'bower', name: 'Rose Bower', the: 'the', tier: 3, cost: { wood: 70, stone: 50, gold: 380 } },
  { id: 'tower', name: 'Mage Tower', tier: 4, cost: { wood: 80, stone: 90, gold: 600 } },
  { id: 'roundTable', name: 'Round Table Hall', the: 'the', tier: 4, cost: { wood: 110, stone: 120, gold: 900 }, everyone: true, note: 'A second free continue, and King Arthur', free: 1 },
  // Paid for by winning the Grail. It has no plot: it lights the Grail over the great hall.
  { id: 'beacon', name: 'Holy Grail Beacon', tier: 0, cost: {}, grail: true, note: 'Shines over all Camelot' },
];

// What one piece costs at the Market, in gold. A little dear, so that gathering is still worth it, but
// a great quest's gold can go straight into the town.
export const TRADE = { wood: 2, stone: 3 };

// What the coach asks, in gold from the purse, to begin a quest at each stage instead of the first. Only
// to stages the player has once reached. Each level in the party takes a hundredth off. A quest begun by coach does not count on the leaderboard.
export const FARES = [0, 100, 300, 600, 1000, 1500, 2200, 3000, 4000, 5500];

// Hamlet, Village, Town, City, Kingdom. Each step is an upgrade of the great hall. `party` is how many may
// ride out together. `free`, here and on a building, is how many of a quest's continues
// cost nothing.
export const TIERS = [
  { name: 'Hamlet', cost: null, party: 1 },
  { name: 'Village', cost: { wood: 2, gold: 15 }, party: 2, note: 'A party of two' },
  { name: 'Town', cost: { wood: 12, stone: 4, gold: 45 }, party: 3, note: 'A party of three' },
  { name: 'City', cost: { wood: 44, stone: 34, gold: 180 }, party: 3, note: 'Opens grander buildings' },
  { name: 'Kingdom', cost: { wood: 80, stone: 80, gold: 500 }, party: 3, note: 'A free continue on each quest', free: 1 },
];

// The order things are offered in, each affordable a little after the one before. `rank1` to
// `rank4` are the town's own steps, and each needs everything before it.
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
