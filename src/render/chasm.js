import * as THREE from 'three';
import { FALL, QUEST, SCENE } from '../config.js';
import { WORLDS, isOpen } from '../worlds.js';
import { mulberry32 } from '../sim/rng.js';

const POOL = 32;
// From the glowing lip inward to black. Every lip is drawn before any floor, so they run together.
const LAYERS = [
  { size: 1.09, color: '#B4481C' },
  { size: 1.04, color: '#5A2314' },
  { size: 0.98, color: '#2A120F' },
  { size: 0.8, color: '#1A0C0D' },
];

function ragged(rng) {
  const shape = new THREE.Shape();
  const n = 30;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.93 + rng.next() * 0.09;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2);
}

// Where the floor has fallen in. A world that is open from end to end has no floor to break.
export class Chasm {
  constructor(scene) {
    const rng = mulberry32(6421);
    const shapes = [ragged(rng), ragged(rng), ragged(rng)];
    const mats = LAYERS.map((l) => new THREE.MeshBasicMaterial({ color: l.color, transparent: true, depthWrite: false, fog: false }));
    this.pool = Array.from({ length: POOL }, (_, k) => {
      const group = new THREE.Group();
      LAYERS.forEach((l, i) => {
        const m = new THREE.Mesh(shapes[k % 3], mats[i]);
        m.scale.setScalar(FALL.chasm * l.size);
        m.position.y = SCENE.hazardY + 0.008 + i * 0.001;
        m.renderOrder = -10 + i;
        group.add(m);
      });
      group.visible = false;
      scene.add(group);
      return group;
    });
  }

  dig(k, x, z, turn) {
    const g = this.pool[k];
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    g.visible = true;
  }

  sync(sim, lo, hi) {
    let n = 0;
    for (let i = lo; i <= Math.min(hi, QUEST.last) && n < POOL; i++) {
      const p = sim.gen.get(i);
      if (!isOpen(p) || WORLDS[p.world].open[0][0] === 0) continue;
      this.dig(n++, p.x, p.z, i * 1.7);
      // Another between each two, so the break runs on without a waist.
      if (i + 1 > hi || n >= POOL) continue;
      const q = sim.gen.get(i + 1);
      if (isOpen(q) && q.world === p.world) this.dig(n++, (p.x + q.x) / 2, (p.z + q.z) / 2, i * 2.3);
    }
    for (; n < POOL; n++) this.pool[n].visible = false;
  }
}
