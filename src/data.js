// Game content: worlds, heroes, buildings, settlement tiers, decrees and Elizabethan flavour text.

export const WORLDS = [
  { id: 'greens',   name: 'the Greens of Camelot',        sky: ['#bfe8ff', '#fdf3d8'], tint: '#9fd68a', accent: '#ff8fb1', particle: 'petal',   light: 1.0 },
  { id: 'avalon',   name: 'the Lake of Avalon',           sky: ['#a8e6e2', '#e8f7f1'], tint: '#7cc9c0', accent: '#b9a4ff', particle: 'mote',    light: 0.95 },
  { id: 'brocel',   name: 'the Forest of Broceliande',    sky: ['#cfe8b8', '#f4f1d0'], tint: '#6fae62', accent: '#ffcf5a', particle: 'leaf',    light: 0.95 },
  { id: 'tintagel', name: 'the Cliffs of Tintagel',       sky: ['#9fd0f2', '#fff4e0'], tint: '#e7d29b', accent: '#4fa3d9', particle: 'spray',   light: 1.0 },
  { id: 'tor',      name: 'Glastonbury Tor',              sky: ['#ffd9a8', '#fff2dc'], tint: '#d9a25f', accent: '#c4552f', particle: 'leaf',    light: 1.0 },
  { id: 'lyonesse', name: 'the Sunset Sands of Lyonesse', sky: ['#ffb7a1', '#ffe8c9'], tint: '#f0b37a', accent: '#ff6f91', particle: 'petal',   light: 0.95 },
  { id: 'caerleon', name: 'the Snows of Caerleon',        sky: ['#d9ecff', '#ffffff'], tint: '#dfe9f5', accent: '#6f8fd8', particle: 'snow',    light: 1.05 },
  { id: 'corbenic', name: 'Corbenic, the Grail Keep',     sky: ['#d1b8ff', '#ffe3f4'], tint: '#b49ad8', accent: '#ffd76a', particle: 'sparkle', light: 0.9 },
  { id: 'perilous', name: 'the Chapel Perilous',          sky: ['#8c8fb5', '#d8c8d8'], tint: '#8d87a8', accent: '#ff9a5a', particle: 'ember',   light: 0.8 },
  { id: 'moonlit',  name: 'Avalon by Moonlight',          sky: ['#3d4a8a', '#8a7fc0'], tint: '#5f6aa8', accent: '#fff1a8', particle: 'firefly', light: 0.75 },
];

export const MATERIALS = {
  wood:     { id: 'wood',     name: 'Wood',     plural: 'logs of Wood' },
  stone:    { id: 'stone',    name: 'Stone',    plural: 'blocks of Stone' },
  gold:     { id: 'gold',     name: 'Gold',     plural: 'crowns of Gold' },
  prestige: { id: 'prestige', name: 'Prestige', plural: 'Prestige' },
};

// look = parameters for the procedural character builder (src/render/hero.js)
export const HEROES = [
  {
    id: 'lance', name: 'Sir Lance-a-Hop', title: 'Knight of the Bouncing Lance',
    mats: ['wood'], prestige: 0, requires: null, reqText: '',
    bio: 'A knight of most springy valour. He seeketh Wood, that Camelot may rise.',
    look: { body: 'armor', head: 'helmet', weapon: 'lance', offhand: 'shield',
      main: '#cfd8e3', trim: '#3f6fd1', cape: '#3f6fd1', plume: '#ff5d6c', skin: '#ffd9b8', pennant: '#3f6fd1', shield: '#3f6fd1', emblem: '#ffd34d' },
  },
  {
    id: 'merlin', name: 'Mini Merlin', title: 'Wee Wizard of the Standing Stones',
    mats: ['stone'], prestige: 8, requires: { building: 'mageTower' }, reqText: 'Build a Mage Tower',
    bio: 'Legend sayeth he raised the great stones of Salisbury. Mostly by hopping upon them.',
    look: { body: 'robe', head: 'wizard', weapon: 'staff', offhand: 'book', beard: true,
      main: '#5b5fd6', trim: '#ffd34d', cape: '#3c3fa6', skin: '#ffd9b8', orb: '#8ff3ff' },
  },
  {
    id: 'pounce', name: 'Princess Pounce', title: 'Lady of the Rose Bower',
    mats: ['gold'], prestige: 20, requires: { building: 'roseBower' }, reqText: 'Plant the Rose Bower',
    bio: 'She pounceth upon every coin in the realm, and the treasury is the merrier for it.',
    look: { body: 'dress', head: 'tiara', weapon: 'wand', offhand: 'rose', hair: '#8a4b2a',
      main: '#ff8fc0', trim: '#ffffff', cape: '#c99bff', skin: '#ffe0c7', orb: '#ffd34d' },
  },
  {
    id: 'arthur', name: 'King Arthur', title: 'The Once and Future Hopper',
    mats: ['wood', 'stone', 'gold'], prestige: 50, requires: { tier: 5 }, reqText: 'Proclaim the Kingdom of Camelot',
    bio: 'He drew the sword from the stone, then hopped upon the stone for good measure. Gathereth all goods; arches grant him double Prestige.',
    look: { body: 'armor', head: 'crown', weapon: 'sword', offhand: 'shield', beard: true, ermine: true,
      main: '#d9dde6', trim: '#c8312f', cape: '#c8312f', skin: '#ffd9b8', shield: '#c8312f', emblem: '#ffd34d' },
  },
  // Rumoured heroes: shown as silhouettes, not yet recruitable.
  { id: 'galahad', future: true, name: 'Sir Gallop-ahad', title: 'The Pure of Hop', reqText: 'Seeketh the Holy Grail. Returneth anon.',
    look: { body: 'armor', head: 'helmet', weapon: 'lance', offhand: 'shield', halo: true, main: '#eee', trim: '#fff', cape: '#fff', skin: '#fff' } },
  { id: 'percival', future: true, name: 'Sir Perci-vault', title: 'Knight of the Lofty Pole', reqText: 'Vaulteth hither from distant Wales.',
    look: { body: 'armor', head: 'helmet', weapon: 'pole', offhand: null, main: '#eee', trim: '#fff', cape: '#fff', skin: '#fff' } },
  { id: 'lady', future: true, name: 'Lady of the Leap', title: 'Keeper of the Lake', reqText: 'Dwelleth beneath the waters of Avalon.',
    look: { body: 'dress', head: 'tiara', weapon: 'sword', offhand: null, hair: '#fff', main: '#eee', trim: '#fff', cape: '#fff', skin: '#fff' } },
  { id: 'uther', future: true, name: 'Uther Bouncedragon', title: 'The Elder King', reqText: 'A tale yet to be told.',
    look: { body: 'armor', head: 'crown', weapon: 'sword', offhand: 'shield', beard: true, main: '#eee', trim: '#fff', cape: '#fff', skin: '#fff' } },
  { id: 'morgan', future: true, name: 'Morgan le Leap', title: 'Enchantress of the Isle', reqText: 'Her schemes are not yet hatched.',
    look: { body: 'dress', head: 'witch', weapon: 'staff', offhand: null, hair: '#fff', main: '#eee', trim: '#fff', cape: '#fff', skin: '#fff' } },
];

// Settlement tiers are driven by the Town Hall level.
export const TIERS = [
  { lvl: 1, name: 'Hamlet',  hall: 'Thatched Moot Hall',     cost: null },
  { lvl: 2, name: 'Village', hall: 'Village Hall',           cost: { wood: 25 } },
  { lvl: 3, name: 'Town',    hall: 'Town Hall',              cost: { wood: 60, stone: 25 } },
  { lvl: 4, name: 'City',    hall: 'Guildhall',              cost: { wood: 110, stone: 70, gold: 25 } },
  { lvl: 5, name: 'Kingdom', hall: 'Great Hall of Camelot',  cost: { wood: 160, stone: 140, gold: 70 }, requires: 'castle' },
];

export const BUILDINGS = [
  { id: 'lodge',      name: "Woodcutter's Lodge", tier: 1, cost: { wood: 12 },
    perk: 'Each log gathered yieldeth +1 Wood.' },
  { id: 'mageTower',  name: 'Mage Tower',          tier: 2, cost: { wood: 35 },
    perk: 'A fit home for a wizard. Mini Merlin may be recruited.' },
  { id: 'quarry',     name: "Stonemason's Yard",   tier: 2, cost: { wood: 30, stone: 12 },
    perk: 'Each stone gathered yieldeth +1 Stone.' },
  { id: 'heraldGate', name: "Herald's Gate",       tier: 2, cost: { wood: 30, stone: 20 },
    perk: 'Royal arches grant +1 Prestige.' },
  { id: 'roseBower',  name: 'Rose Bower',          tier: 3, cost: { wood: 45, stone: 35 },
    perk: 'A garden fit for royalty. Princess Pounce may be recruited.' },
  { id: 'market',     name: 'Market Cross',        tier: 3, cost: { wood: 40, stone: 30, gold: 10 },
    perk: 'Each coin gathered yieldeth +1 Gold.' },
  { id: 'roundTable', name: 'Hall of the Round Table', tier: 4, cost: { wood: 80, stone: 60, gold: 35 },
    perk: 'Royal Decrees grant double Prestige.' },
  { id: 'castle',     name: 'Castle Camelot',      tier: 4, cost: { wood: 120, stone: 110, gold: 60 },
    perk: 'Needed ere thou mayest proclaim a Kingdom.' },
];

// Royal Decrees: per-quest objectives. Level climbs as decrees are fulfilled.
export const DECREE_KINDS = [
  { kind: 'score',    targets: [10, 20, 35, 55, 80, 110], text: (n) => `Attain a score of ${n} in one quest` },
  { kind: 'hops',     targets: [8, 15, 25, 35, 50, 70],   text: (n) => `Hop upon ${n} platforms in one quest` },
  { kind: 'streak',   targets: [2, 3, 4, 5, 6, 8],        text: (n) => `Land ${n} perfect hops in a row` },
  { kind: 'perfects', targets: [3, 5, 8, 12, 16, 22],     text: (n) => `Land ${n} perfect hops in one quest` },
  { kind: 'arches',   targets: [1, 2, 3, 4, 5, 7],        text: (n) => `Pass beneath ${n} royal arch${n > 1 ? 'es' : ''} in one quest` },
  { kind: 'gathered', targets: [4, 8, 12, 18, 25, 35],    text: (n) => `Gather ${n} goods in one quest` },
];

export const TEXT = {
  tagline: 'A Most Bouncing Tale of Camelot',
  hint: 'Hold to gather thy courage… release to leap!',
  hintArch: 'A royal arch! Land beneath it for Prestige.',
  perfect: ['Splendid!', 'Huzzah!', 'Most perfect!', 'Bravely done!', 'Marvellous!', 'By my troth!'],
  fallen: ['Thou hast fallen!', 'Alas, a tumble!', 'Fie! Thou art felled!', 'Zounds! Down thou goest!'],
  newBest: 'A new record, by my troth!',
  enterWorld: (n) => `Thou enterest ${n}`,
  arch: 'Hark! The heralds sound!',
  decreeDone: 'Decree fulfilled!',
  menu: {
    people: 'Thy loyal subjects',
    quest: 'Venture forth',
    village: 'Raise thy realm',
  },
};
