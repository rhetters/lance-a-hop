import { hasArt } from '../assets/art.js';

// Where the stone of each stage lies on the painted map (src/assets/art/map.webp), in percent of the
// picture, from the Village to the Heavens. The game has a map only once that picture is there.
export const SPOTS = [
  [30.7, 89.4], [57.1, 84.5], [37.1, 75.0], [63.5, 66.5], [25.5, 57.5],
  [61.9, 51.3], [73.7, 42.6], [28.1, 36.5], [63.2, 27.1], [38.0, 18.1],
];

export const hasMap = () => hasArt('map');
