import { hasArt } from '../assets/art.js';

// Where everything stands on the painted hill: foot point and width, in percent of the picture.
// Each stands on open ground and none covers another. A building that grows keeps its plot. Quoted keys keep it readable as JSON.
export const PLOTS = {
  "townHall": [50, 60, 30],
  "bower": [12, 42.5, 16.5], "vault": [27.5, 39.5, 17], "keep": [75.5, 41, 21.5], "roundTable": [89.5, 47, 16],
  "tower": [10.5, 67, 15.5],
  "woodworks": [28.5, 71, 20], "lumbermill": [28.5, 71, 22], "tiltyard": [68, 79, 24.5],
  "market": [83.6, 64.6, 11.5],
  "smithy": [22.5, 87.5, 18], "stables": [44.5, 91.5, 20.5], "stoneworks": [81.5, 87, 20], "quarry": [81.5, 87, 20]
};
export const TREES = [[68.6, 94.6, 6], [5, 79, 6], [93.4, 62, 6.4], [95, 69.4, 5.2]];

// The town fills out: one more house with each rank, in the gaps. The last number turns it about.
export const HOUSES = [[22.6, 47.9, 6.6, 1], [77.6, 48.5, 7, -1], [60.9, 93.4, 7, -1], [41, 33.9, 7.2, 1]];

// The great building in the middle, one painting for each rank: hall-1 for the Village up to
// hall-4 for the Kingdom's castle. The Hamlet's hall stands in for any not painted yet.
// The castle takes the whole of its ring; the halls before it leave some green.
export const hallPlot = (tier) => (tier === 4 ? [50.7, 61, 33.4] : PLOTS.townHall);

// How far the highest spire of each hall stands to the side of its middle.
export const SPIRE = [2, -3.4, -1.7, 0, 0.9];

export function hallArt(tier) {
  for (let t = tier; t > 0; t--) if (hasArt(`hall-${t}`)) return `hall-${t}`;
  return 'b-townHall';
}
