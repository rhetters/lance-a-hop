// Endless Mode: the road from the Grail on into space. See docs/endless.md.
import { QUEST, WORLD } from './config.js';

// Every platform after the Grail's is in this one stage.
export const SPACE = WORLD.count;

// What the road passes, by platform. The name is told when the hero gets there. More can be added at the end.
export const SIGHTS = [
  { at: 520, name: 'The Moon', art: 'space-moon', w: 9 },
  { at: 1000, name: 'Mars', art: 'space-mars', w: 7 },
  { at: 2000, name: 'Jupiter', art: 'space-jupiter', w: 11 },
  { at: 3500, name: 'Saturn', art: 'space-saturn', w: 14 },
  { at: 5500, name: 'Uranus', art: 'space-uranus', w: 8 },
  { at: 8000, name: 'Neptune', art: 'space-neptune', w: 8 },
];

export const MOON = SIGHTS[0].at;

// From which platform on each quiet thing is in the sky, one more with every stage's worth of road.
export const QUIET = {
  dust: QUEST.last + 1,
  shooting: QUEST.last + 1 + WORLD.platformsPerWorld,
  comet: QUEST.last + 1 + 2 * WORLD.platformsPerWorld,
};
