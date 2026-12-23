// World data shared by simulation, rendering, audio, and UI. No rendering imports here.
import { WORLD } from './config.js';

export const ARMOR_LIGHT = '#DDE2E7';
export const ARMOR_DARK = '#4A525C';
export const TABARD = '#D9432B';

export const WORLDS = [
  {
    name: 'Village',
    sky: '#CFE3D1', hazard: '#8DB36A', top: '#E8D9A8', side: '#B58A4B', accent: '#3F6FA8',
    types: ['hayDrum', 'barrier', 'shieldStand'],
    hazardKind: 'grass', landing: 'straw', key: '#FFE9C7', decor: ['tent', 'fence'], baseNote: 50,
  },
  {
    name: 'River',
    sky: '#D8E6E3', hazard: '#5E9BA0', top: '#C9A66B', side: '#7A5230', accent: '#B5532E',
    types: ['millstone', 'logRound', 'wheelHub'],
    hazardKind: 'water', landing: 'wood', key: '#FFE6C2', decor: ['reeds', 'millHouse'], baseNote: 52,
  },
  {
    name: 'Fields',
    sky: '#E6E3B8', hazard: '#9C7B54', top: '#BFD27A', side: '#7A5C3B', accent: '#D8892B',
    types: ['barrel', 'kilnRoundel', 'crates'],
    hazardKind: 'soil', landing: 'wood', key: '#FFE2B0', decor: ['hopPoles', 'oast'], baseNote: 47,
  },
  {
    name: 'Ramparts',
    sky: '#C9D3E0', hazard: '#7C8B6A', top: '#B9B3A6', side: '#8A8478', accent: '#D4A62A',
    types: ['crenDrum', 'wallSlab', 'postern'],
    hazardKind: 'moat', landing: 'stone', key: '#F7EBD6', decor: ['tower', 'wallRun'], baseNote: 45,
  },
  {
    name: 'Forest',
    sky: '#C9D9B4', hazard: '#5E7446', top: '#B4C98A', side: '#6B4C33', accent: '#C8412E',
    types: ['mossStump', 'toadstool', 'fallenTrunk'],
    hazardKind: 'leaves', landing: 'wood', key: '#FFF0C8', decor: ['pine', 'fern'], baseNote: 48,
  },
  {
    name: 'Marsh',
    sky: '#DCE3DA', hazard: '#9AAE9E', top: '#CDBF9A', side: '#8A7C5A', accent: '#D86B4A',
    types: ['reedPallet', 'drownedStump', 'coracle'],
    hazardKind: 'mud', landing: 'cloth', key: '#F4EAD8', decor: ['reeds', 'mooring'], baseNote: 50,
  },
  {
    name: 'Mine',
    sky: '#2E2A2B', hazard: '#3C3436', top: '#8C7B6B', side: '#55473F', accent: '#F0B24A',
    types: ['cartWheel', 'pitProps', 'lampCrate'],
    hazardKind: 'shaft', landing: 'wood', key: '#FFC98A', decor: ['rockPillar', 'propFrame'], baseNote: 43,
  },
  {
    name: 'Mountain',
    sky: '#DCE8EF', hazard: '#D3E0E8', top: '#F6FAFC', side: '#8496A3', accent: '#C4553B',
    types: ['snowCrag', 'snowStump', 'frozenCask'],
    hazardKind: 'snow', landing: 'ice', key: '#FFF4E6', decor: ['peak', 'snowPine'], baseNote: 52, snow: true,
  },
  {
    name: 'Cinder Keep',
    sky: '#4A3A36', hazard: '#2B2321', top: '#6E5A50', side: '#3E312C', accent: '#F26B2D',
    types: ['charredBeams', 'brokenTower', 'collapsedArch'],
    hazardKind: 'ash', landing: 'stone', key: '#FFB98A', decor: ['wallStub', 'beamPile'], baseNote: 45,
    // Stretches where the floor has fallen in, by platform within the world.
    open: [[9, 16], [25, 33]],
  },
  {
    name: 'Heavens',
    sky: '#F1D9B6', hazard: '#F7EEE0', top: '#E8E0D2', side: '#B7A58C', accent: '#2F6F8F',
    types: ['cloudStone', 'bannerBase', 'bellTop'],
    hazardKind: 'cloud', landing: 'stone', key: '#FFEAD0', decor: ['cloudMound', 'farSpire'], baseNote: 55,
    open: [[0, 39]],
  },
];

// Nothing but air under this platform: a miss here goes all the way down.
export function isOpen(p) {
  const at = p.index % WORLD.platformsPerWorld;
  return (WORLDS[p.world].open || []).some(([from, to]) => at >= from && at <= to);
}

function channel(v) {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function luminance(hex) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// The knight's armor switches between two steels so it holds 3:1 against every platform top.
export function armorFor(world) {
  const top = WORLDS[world].top;
  return contrast(ARMOR_LIGHT, top) >= contrast(ARMOR_DARK, top) ? ARMOR_LIGHT : ARMOR_DARK;
}

// HUD ink follows the sky so the score stays legible in dark worlds.
export function inkFor(world) {
  return luminance(WORLDS[world].sky) < 0.2 ? '#F2ECE2' : '#1E2A33';
}
