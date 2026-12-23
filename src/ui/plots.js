import { hasArt } from './art.js';

// Where everything stands on the painted hill: foot point and width, in percent of the picture.
// Each stands on open ground and none covers another. Quoted keys keep it readable as JSON.
export const PLOTS = {
  "townHall": [50, 60, 30],
  "bower": [12.5, 44, 17], "vault": [31, 41, 18], "keep": [74, 42, 22], "roundTable": [91, 48, 16.5],
  "tower": [9.5, 70, 16], "stoneworks": [88, 70, 21],
  "lumbermill": [29, 74, 22], "tiltyard": [65, 81, 25.5],
  "smithy": [21, 92, 19], "stables": [44, 96, 21], "quarry": [83.5, 92, 21.5]
};
export const TREES = [[62, 95, 7], [5, 81, 6]];

// The great building in the middle, one painting for each rank: hall-1 for the Village up to
// hall-4 for the Kingdom's castle. The Hamlet's hall stands in for any not painted yet.
export function hallArt(tier) {
  for (let t = tier; t > 0; t--) if (hasArt(`hall-${t}`)) return `hall-${t}`;
  return 'b-townHall';
}
