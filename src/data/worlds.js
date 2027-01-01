// World data shared by simulation, rendering, audio, and UI. No rendering imports here.
import { WORLD } from './config.js';

export const WORLDS = [
  {
    name: 'Village',
    sky: '#CFE3D1', hazard: '#8DB36A',
    types: ['hayDrum', 'barrier', 'shieldStand'],
    hazardKind: 'grass', landing: 'straw', key: '#FFE9C7', baseNote: 50,
  },
  {
    name: 'River',
    sky: '#D8E6E3', hazard: '#5E9BA0',
    types: ['millstone', 'logRound', 'wheelHub'],
    hazardKind: 'water', landing: 'wood', key: '#FFE6C2', baseNote: 52,
  },
  {
    name: 'Fields',
    sky: '#E6E3B8', hazard: '#9C7B54',
    types: ['barrel', 'kilnRoundel', 'crates'],
    hazardKind: 'soil', landing: 'wood', key: '#FFE2B0', baseNote: 47,
  },
  {
    name: 'Ramparts',
    sky: '#C9D3E0', hazard: '#7C8B6A',
    types: ['crenDrum', 'wallSlab', 'postern'],
    hazardKind: 'moat', landing: 'stone', key: '#F7EBD6', baseNote: 45,
  },
  {
    name: 'Forest',
    sky: '#C9D9B4', hazard: '#5E7446',
    types: ['mossStump', 'toadstool', 'fallenTrunk'],
    hazardKind: 'leaves', landing: 'wood', key: '#FFF0C8', baseNote: 48,
  },
  {
    name: 'Marsh',
    sky: '#DCE3DA', hazard: '#9AAE9E',
    types: ['reedPallet', 'drownedStump', 'coracle'],
    twist: 'sink', hazardKind: 'mud', landing: 'cloth', key: '#F4EAD8', baseNote: 50,
  },
  {
    name: 'Mine',
    sky: '#2E2A2B', hazard: '#3C3436',
    types: ['cartWheel', 'pitProps', 'lampCrate'],
    hazardKind: 'shaft', landing: 'wood', key: '#FFC98A', baseNote: 43,
  },
  {
    name: 'Mountain',
    sky: '#DCE8EF', hazard: '#D3E0E8',
    types: ['snowCrag', 'snowStump', 'frozenCask'],
    twist: 'ice', hazardKind: 'snow', landing: 'ice', key: '#FFF4E6', baseNote: 52, snow: true,
  },
  {
    name: 'Cinder Keep',
    sky: '#4A3A36', hazard: '#2B2321',
    types: ['charredBeams', 'brokenTower', 'collapsedArch'],
    twist: 'crumble', hazardKind: 'ash', landing: 'stone', key: '#FFB98A', baseNote: 45,
    // Stretches where the floor has fallen in, by platform within the world.
    open: [[9, 16], [25, 33]],
  },
  {
    name: 'Heavens',
    sky: '#F1D9B6', hazard: '#F7EEE0',
    types: ['cloudStone', 'bannerBase', 'bellTop'],
    twist: 'drift', hazardKind: 'cloud', landing: 'stone', key: '#FFEAD0', baseNote: 55,
    open: [[0, 39]],
  },
];

// Endless Mode's one stage, after the last of the quest's.
export const LANDS = [...WORLDS, {
  name: 'Space',
  sky: '#141B33', hazard: '#1B2340',
  types: ['starGold', 'starLemon', 'starAmber'],
  hazardKind: 'cloud', landing: 'straw', key: '#FFF1C9', baseNote: 57,
  open: [[0, 39]],
}];

// Nothing but air under this platform: a miss here goes all the way down.
export function isOpen(p) {
  const at = p.index % WORLD.platformsPerWorld;
  return (LANDS[p.world].open || []).some(([from, to]) => at >= from && at <= to);
}

function channel(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

// HUD ink follows the sky so the score stays legible in dark worlds.
export function inkFor(world) {
  return luminance(LANDS[world].sky) < 0.2 ? '#F2ECE2' : '#1E2A33';
}
