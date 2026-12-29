import { Kit, box, cyl, blob, shade } from './kit.js';
import { mulberry32 } from '../sim/rng.js';

// The bundles of wood and stone that lie on platforms.
export function buildPickup(material) {
  const rng = mulberry32(material === 'wood' ? 31 : 37);
  const k = new Kit(rng);
  if (material === 'wood') {
    const LOG = '#8A5A33';
    const END = '#E2BE85';
    for (const [x, y] of [[-0.075, 0.07], [0.075, 0.07], [0, 0.2]]) {
      k.add(cyl(0.07, 0.07, 0.36, 8), LOG, { x, y, rx: Math.PI / 2, vary: 0.08 });
      for (const z of [-0.181, 0.181]) k.add(cyl(0.055, 0.055, 0.004, 8), END, { x, y, z, rx: Math.PI / 2 });
    }
    k.add(cyl(0.165, 0.165, 0.035, 10), '#C9A45C', { y: 0.12, rx: Math.PI / 2, sy: 0.9 });
  } else {
    const ST = '#A9A59C';
    k.add(box(0.26, 0.16, 0.2), ST, { y: 0.08, ry: 0.2, vary: 0.07 });
    k.add(box(0.18, 0.13, 0.16), shade(ST, 1.1), { y: 0.22, x: 0.03, ry: -0.35, vary: 0.07 });
    k.add(blob(0.06, 0), shade(ST, 0.85), { x: -0.15, y: 0.04, z: 0.1 });
  }
  return k.build();
}
