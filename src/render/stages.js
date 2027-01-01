import { SCENE } from '../data/config.js';

// How each stage is painted: its ground, its three platforms, and what stands about in it.
// Names are pictures in src/assets/art. Nothing here changes where anything can be landed on.
const FOOT = SCENE.hazardY - 0.4;

// The side of a platform from the top down: how wide, how low, and how far down its sheet.
const shape = (...rings) => rings.map(([r, y, v]) => [r, y, v ?? Math.min(0.998, Math.max(0.002, y / FOOT))]);
const cask = shape([0.96, 0], [1.03, -0.45], [1.03, -0.8], [0.95, FOOT]);
const flared = shape([0.985, 0], [0.98, -0.7], [1.08, -1.15], [1.24, FOOT]);
const hung = shape([0.985, 0, 0.002], [0.98, -0.35, 0.18], [0.88, -0.85, 0.42], [0.6, -1.35, 0.68], [0.3, -1.7, 0.86], [0.03, -1.95, 0.998]);

// `main` is one larger piece by each platform, picked by odds, `far` from its middle; `small` ones
// are scattered round it. `banks` stand along the border where the stage begins.
export const STAGES = [
  {
    ground: 'ground', turned: true, gate: ['wood-stump', 'river-deck'],
    sheets: { hayDrum: ['wood-barrel'], barrier: ['wood-banded'], shieldStand: ['wood-stump'] },
    main: [
      { name: 'd-hut', w: 1.7, far: 4.2, odds: 0.2 },
      { name: 'd-fence', w: 1.5, far: 3.9, odds: 0.45 },
      { name: 'd-rock', w: 0.95, far: 3.1, odds: 0.72 },
      { name: 'd-daisy2', w: 0.42, far: 2.3, odds: 1 },
    ],
    small: ['d-daisy', 'd-daisy2', 'd-daisy', 'd-rock'],
    size: { 'd-rock': [0.42, 0.42] },
    usual: [0.3, 0.46],
  },
  {
    ground: 'water', wet: [1, 1, 1], gate: ['wood-stump', 'river-deck'],
    sheets: { millstone: ['river-stone'], logRound: ['river-log'], wheelHub: ['river-deck'] },
    main: [
      { name: 'w-boat', w: 2.5, far: 4.3, odds: 0.2 },
      { name: 'w-reeds', w: 1.45, far: 3.5, odds: 0.46 },
      { name: 'w-rock', w: 1.7, far: 3.4, odds: 0.72 },
      { name: 'w-pads', w: 1.5, far: 3, odds: 1 },
    ],
    small: ['w-pads', 'w-reeds2', 'w-duck'],
    skip: { 'w-duck': 0.5, 'w-reeds2': 0.3 },
    size: { 'w-reeds2': [0.7, 0.95], 'w-duck': [0.72, 0.84] },
    usual: [0.75, 1.1],
    banks: ['d-tuft', 'w-reeds', 'd-tuft', 'w-reeds2', 'd-tuft', 'w-rock'],
  },
  {
    ground: 'g-fields', gate: ['fields-cask', 'fields-bushel'],
    sheets: { barrel: ['fields-cask', cask], kilnRoundel: ['fields-kiln'], crates: ['fields-bushel', shape([1, 0], [0.86, FOOT])] },
    main: [
      { name: 'f-scarecrow', w: 1.65, far: 4.3, odds: 0.2 },
      { name: 'f-hay', w: 1.5, far: 4, odds: 0.5 },
      { name: 'f-wheat', w: 1.6, far: 3.6, odds: 1 },
    ],
    small: ['f-cabbage', 'f-wheat', 'f-cabbage', 'f-cabbage', 'd-daisy2'],
    size: { 'f-wheat': [0.9, 1.2], 'd-daisy2': [0.36, 0.46] },
    usual: [0.6, 0.85],
    banks: ['d-tuft', 'w-reeds', 'd-tuft', 'w-reeds2', 'd-tuft', 'w-rock'],
  },
  {
    // A mossy moat, so a miss here goes under as it does in the River.
    ground: 'water', wet: [0.86, 0.92, 0.66], gate: ['wall-walk', 'wall-postern'],
    sheets: { crenDrum: ['wall-turret'], wallSlab: ['wall-walk'], postern: ['wall-postern'] },
    main: [
      { name: 'w-keep', w: 1.75, far: 4.6, odds: 0.34 },
      { name: 'w-wall', w: 2.6, far: 4.3, odds: 0.68 },
      { name: 'w-pads', w: 1.5, far: 3, odds: 1 },
    ],
    small: ['w-pads', 'w-reeds2', 'w-duck', 'w-pads'],
    skip: { 'w-duck': 0.7, 'w-reeds2': 0.3 },
    size: { 'w-reeds2': [0.7, 0.95], 'w-duck': [0.72, 0.84] },
    usual: [0.75, 1.1],
    banks: ['d-tuft', 'w-reeds', 'd-tuft', 'w-reeds2', 'd-tuft', 'w-rock'],
  },
  {
    ground: 'g-forest', gate: ['forest-trunk', 'forest-stump'],
    sheets: {
      mossStump: ['forest-stump', flared],
      toadstool: ['forest-cap', shape([0.98, 0, 0.002], [1.07, -0.16, 0.1], [1.02, -0.46, 0.3], [0.52, -0.54, 0.42], [0.43, -1, 0.65], [0.52, FOOT, 0.998])],
      fallenTrunk: ['forest-trunk'],
    },
    main: [
      { name: 'o-fir', w: 1.8, far: 4.7, odds: 0.38 },
      { name: 'o-oak', w: 2.2, far: 4.7, odds: 0.7 },
      { name: 'o-log', w: 1.8, far: 3.7, odds: 1 },
    ],
    small: ['o-fern', 'o-toadstools', 'o-fern', 'o-fir', 'o-fern'],
    skip: { 'o-toadstools': 0.35, 'o-fir': 0.3 },
    size: { 'o-fern': [0.85, 1.25], 'o-fir': [1.3, 1.7] },
    usual: [0.55, 0.75],
    banks: ['d-tuft', 'w-reeds', 'o-fern', 'w-reeds2', 'd-tuft', 'o-fern'],
  },
  {
    ground: 'g-marsh', gate: ['marsh-stump', 'marsh-reed'],
    sheets: {
      reedPallet: ['marsh-reed'], drownedStump: ['marsh-stump', flared],
      coracle: ['marsh-coracle', shape([1, 0], [0.98, -0.4], [0.84, -1.05], [0.74, FOOT])],
    },
    main: [
      { name: 'm-snag', w: 1.9, far: 4.5, odds: 0.36 },
      { name: 'm-mooring', w: 1.15, far: 3.6, odds: 0.62 },
      { name: 'm-rock', w: 1.5, far: 3.3, odds: 1 },
    ],
    small: ['m-cattails', 'm-cattails', 'm-rock', 'm-cattails'],
    skip: { 'm-rock': 0.5 },
    size: { 'm-rock': [0.6, 0.85] },
    usual: [0.85, 1.25],
    banks: ['m-cattails', 'o-fern', 'm-cattails', 'm-rock'],
  },
  {
    ground: 'g-mine', dark: true, gate: ['mine-props', 'mine-wheel'],
    sheets: { cartWheel: ['mine-wheel'], pitProps: ['mine-props'], lampCrate: ['mine-lamps'] },
    main: [
      { name: 'n-cart', w: 1.75, far: 3.9, odds: 0.28 },
      { name: 'n-frame', w: 2, far: 4.5, odds: 0.52 },
      { name: 'n-crystal', w: 1.5, far: 3.6, odds: 0.78 },
      { name: 'n-stalagmite', w: 1.6, far: 3.9, odds: 1 },
    ],
    small: ['n-rubble', 'n-crystal', 'n-rubble', 'n-stalagmite'],
    skip: { 'n-crystal': 0.45, 'n-stalagmite': 0.4 },
    size: { 'n-crystal': [0.6, 0.85], 'n-stalagmite': [0.8, 1.15] },
    usual: [0.6, 0.95],
    banks: ['n-rubble', 'n-stalagmite', 'n-rubble', 'm-rock'],
  },
  {
    ground: 'g-mountain', gate: ['snow-stump', 'snow-stump'],
    sheets: { snowCrag: ['snow-crag', flared], snowStump: ['snow-stump'], frozenCask: ['snow-cask', cask] },
    main: [
      { name: 's-fir', w: 1.8, far: 4.7, odds: 0.42 },
      { name: 's-rock', w: 1.8, far: 3.8, odds: 0.68 },
      { name: 's-ice', w: 1.4, far: 3.6, odds: 0.84 },
      { name: 's-cairn', w: 1.1, far: 3.7, odds: 1 },
    ],
    small: ['s-drift', 's-rock', 's-fir', 's-drift'],
    skip: { 's-rock': 0.4, 's-fir': 0.4 },
    size: { 's-rock': [0.7, 1], 's-fir': [1.2, 1.6] },
    usual: [0.8, 1.3],
    banks: ['s-rock', 's-drift', 'n-rubble', 's-drift'],
  },
  {
    ground: 'g-cinder', gate: ['cinder-beams', 'cinder-beams'],
    sheets: { charredBeams: ['cinder-beams'], brokenTower: ['cinder-tower'], collapsedArch: ['cinder-arch'] },
    main: [
      { name: 'c-ruin', w: 2.1, far: 4.4, odds: 0.34 },
      { name: 'c-tree', w: 1.8, far: 4.5, odds: 0.58 },
      { name: 'c-beams', w: 1.7, far: 3.7, odds: 0.8 },
      { name: 'c-slag', w: 1.4, far: 3.4, odds: 1 },
    ],
    small: ['c-ash', 'c-slag', 'c-ash'],
    skip: { 'c-slag': 0.4 },
    size: { 'c-slag': [0.65, 0.95] },
    usual: [0.65, 1],
    banks: ['c-ash', 's-rock', 'c-slag', 's-drift'],
  },
  {
    // Nothing underfoot: cloud a long way below.
    ground: 'g-sky', sky: true, gate: ['sky-bell', 'sky-bell'],
    sheets: {
      cloudStone: ['sky-stone', hung], bannerBase: ['sky-banner', hung],
      bellTop: ['sky-bell', shape([0.97, 0], [0.86, -0.25], [0.83, -0.75], [0.98, -1.2], [1.16, -1.55, 0.998])],
    },
    main: [
      { name: 'h-chapel', w: 2.3, far: 4.8, odds: 0.3 },
      { name: 'h-garden', w: 2.2, far: 4.6, odds: 0.58 },
      { name: 'h-cloud', w: 3, far: 4.2, odds: 1 },
    ],
    small: ['h-cloud2', 'h-cloud', 'h-cloud2'],
    size: { 'h-cloud': [1.8, 2.5] },
    usual: [1.1, 1.7],
    banks: ['c-ash', 'h-cloud2', 'c-slag', 'h-cloud'],
  },
  {
    // Endless Mode. Its platforms are not from sheets (star.js), and it has no gateway.
    ground: 'g-space', sky: true, sheets: { brink: ['space-port', hung] },
    main: [
      { name: 'h-asteroid', w: 1.3, far: 4.4, odds: 0.35 },
      { name: 'h-twinkle', w: 0.55, far: 3.6, odds: 1 },
    ],
    small: ['h-twinkle', 'h-asteroid', 'h-twinkle'],
    skip: { 'h-asteroid': 0.6, 'h-twinkle': 0.35 },
    size: { 'h-asteroid': [0.5, 0.9] },
    usual: [0.25, 0.45],
    banks: ['h-cloud2', 'h-cloud'],
  },
];

// Pictures that belong on the water, or in the air. Everything else needs dry ground.
export const placeOf = (name) => (name[0] === 'w' ? 'wet' : name[0] === 'h' ? 'air' : 'dry');
export const kindOf = (stage) => (STAGES[stage].wet ? 'wet' : STAGES[stage].sky ? 'air' : 'dry');
// How much each bobs about.
export const AFLOAT = { 'w-boat': 1, 'w-duck': 1.6, 'w-pads': 0.4, 'h-cloud': 1.4, 'h-cloud2': 2, 'h-chapel': 1.2, 'h-garden': 1.5, 'h-asteroid': 1.6, 'h-twinkle': 0.8 };
export const BOTTOM = FOOT;
// A gateway faces the eye, with a post to the left and to the right of its platform. Every hop goes
// up the screen to one side or the other, so whichever way the path turns, it runs between them.
export const GATE = { half: 1.28, turn: Math.PI / 4 };
