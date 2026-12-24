import { hasArt } from './art.js';

// Where each stage lies on the painted map (src/art/map.webp), in percent of the picture, from the
// Village to the Heavens. The game has a map only once that picture is there.
export const SPOTS = [
  [30, 91], [68, 83], [34, 75], [68, 66], [32, 57], [66, 48], [32, 39], [66, 30], [34, 20], [58, 9],
];

export const hasMap = () => hasArt('map');
