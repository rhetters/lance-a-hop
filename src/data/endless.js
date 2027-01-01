// Endless Mode: the road from the Grail on into space. See docs/endless.md.
import { QUEST, WORLD } from './config.js';

// The last platform of the Heavens. The road runs on through the clouds to it, and the hero gets a helmet there.
export const BRINK = QUEST.last + 8;

// Every platform after that is in this one stage.
export const SPACE = WORLD.count;

// What the road passes, by platform. The name is told when the hero gets there. More can be added at the end.
export const SIGHTS = [
  { at: 520, name: 'The Moon', art: 'space-moon', w: 9 },
  { at: 1000, name: 'Mars', art: 'space-mars', w: 7 },
  { at: 2000, name: 'Jupiter', art: 'space-jupiter', w: 11 },
  { at: 3500, name: 'Saturn', art: 'space-saturn', w: 14 },
  { at: 5500, name: 'Uranus', art: 'space-uranus', w: 8 },
  { at: 8000, name: 'Neptune', art: 'space-neptune', w: 8 },
  { at: 9000, name: 'Pluto', art: 'space-pluto', w: 6 },
  { at: 12000, name: 'The Nearest Star', art: 'space-nearest', w: 12 },
  { at: 15000, name: 'The Orion Nebula', art: 'space-nebula', w: 17 },
  { at: 18000, name: 'A Black Hole', art: 'space-hole', w: 15 },
  { at: 20000, name: 'Andromeda', art: 'space-andromeda', w: 17 },
];

// Where the road is not of stars, from one platform to another. Three looks each, for the three types of platform. The name is told at the first.
const ROCKS = { looks: ['rockGrey', 'rockRed', 'rockPale'], landing: 'stone' };
const ICES = { looks: ['iceBlue', 'iceWhite', 'iceGreen'], landing: 'ice' };
export const STRETCHES = [
  { at: 1200, to: 1799, name: 'The Asteroid Belt', ...ROCKS },
  // Saturn's rings are of ice.
  { at: 3480, to: 3560, ...ICES },
  { at: 8600, to: 9400, name: 'The Ice Belt', ...ICES },
];
export const stretchOf = (index) => STRETCHES.find(({ at, to }) => index >= at && index <= to);

// Prestige flags planted on the platforms in space, as no trumpeter stands there: how far past the brink the first is, and how far apart they are.
export const FLAGS = { first: [4, 8], every: [9, 14] };

// All that is told of on the way, in the order of the road.
export const TOLD = [...SIGHTS, ...STRETCHES.filter((s) => s.name)].sort((a, b) => a.at - b.at);

// There is no down here: whoever misses floats away.
export const inSpace = (sim) => sim.endless && sim.cur >= BRINK;

export const MOON = SIGHTS[0].at;

// The Moon's song plays from a little before each of them to a little after, and the song of space in between.
export const songAt = (index) => (SIGHTS.some(({ at }) => index >= at - 20 && index < at + 25) ? 'music-moon' : '');

// From which platform on each quiet thing is in the sky, one more with every stage's worth of road.
export const QUIET = {
  dust: BRINK + 1,
  shooting: QUEST.last + 1 + WORLD.platformsPerWorld,
  comet: QUEST.last + 1 + 2 * WORLD.platformsPerWorld,
};

// Where the numbers after 10 in `?debug&world=` begin, a few hops before each new thing.
export const TRY = [BRINK - 3, QUIET.shooting - 3, QUIET.comet - 3, ...TOLD.map(({ at }) => at - 6)];
