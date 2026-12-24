import * as THREE from 'three';
import { Kit, box, cyl, blob, dome } from './kit.js';
import { mulberry32 } from '../sim/rng.js';

// A simple knight in the hero's own colour. It stands in only while the sculpted hero is still on
// its way over a slow connection, or if that never comes, so the game can always be played.
const STEEL = '#DDE2E7';
const DARK = '#1C1B1D';

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.15 });
const ready = new Map();

export function plainFigure(color) {
  if (!ready.has(color)) ready.set(color, build(color));
  return new THREE.Mesh(ready.get(color), mat);
}

function build(color) {
  const k = new Kit(mulberry32(1701));
  for (const z of [-0.08, 0.08]) k.add(box(0.12, 0.2, 0.12), STEEL, { y: 0.1, z, vary: 0.06 });
  for (const z of [-0.2, 0.2]) {
    k.add(blob(0.09, 0), STEEL, { y: 0.45, z });
    k.add(box(0.08, 0.18, 0.08), STEEL, { y: 0.35, z: z * 1.1, x: 0.03 });
  }
  k.add(cyl(0.19, 0.235, 0.27, 10), color, { y: 0.29 });
  k.add(cyl(0.2, 0.2, 0.035, 10), DARK, { y: 0.4 });
  // The helm, its slit, and the plume.
  k.add(cyl(0.2, 0.205, 0.38, 12), STEEL, { y: 0.69, vary: 0.05 });
  k.add(dome(0.2, 0.88, 0.25), STEEL);
  k.add(box(0.03, 0.035, 0.27), DARK, { x: 0.195, y: 0.75 });
  k.add(blob(0.075, 0), color, { x: -0.04, y: 0.95 });
  k.add(blob(0.065, 0), color, { x: -0.12, y: 0.97 });
  k.add(blob(0.05, 0), color, { x: -0.19, y: 0.93 });
  return k.build();
}
