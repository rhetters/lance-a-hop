import * as THREE from 'three';
import { across } from './ground.js';

// The flags that stand along the road in space. Each is the one that then flies up to the counter.
const HIGH = 1.05;
const WIDE = (HIGH * 56) / 65;
// How far out from the middle of the platform it is planted, to the side and away from the eye, for a platform of size 1.
const OUT = 0.6;
const BACK = 0.3;

export class Flags {
  constructor(scene, map, facing) {
    // The foot of the pole is at the bottom left of the picture.
    const sheet = new THREE.PlaneGeometry(WIDE, HIGH).translate(WIDE * 0.36, HIGH * 0.47, 0);
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.05, fog: false });
    this.pool = [0, 1].map(() => {
      const mesh = new THREE.Mesh(sheet, material);
      mesh.quaternion.copy(facing);
      mesh.renderOrder = 2;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });
  }

  // On the outer corner: the side that the road does not turn to.
  foot(sim, p) {
    const next = sim.gen.get(p.index + 1);
    const a = -Math.sign(across(next.x - p.x, next.z - p.z)) * OUT * p.r;
    const b = BACK * p.r;
    return { x: p.x + (a + b) * Math.SQRT1_2, z: p.z + (a - b) * Math.SQRT1_2 };
  }

  // `topY` and `reveal` tell how high a platform is now and how far it has come out.
  sync(sim, hi, now, calm, topY, reveal) {
    let used = 0;
    if (sim.endless) {
      for (let i = sim.cur + 1; i <= hi && used < this.pool.length; i++) {
        const p = sim.gen.get(i);
        if (!p.flag) continue;
        const mesh = this.pool[used++];
        const { x, z } = this.foot(sim, p);
        mesh.visible = true;
        mesh.position.set(x, topY(i), z);
        mesh.scale.set((calm ? 1 : 1 + 0.05 * Math.sin(now * 3 + i)) * reveal(i), reveal(i), 1);
      }
    }
    for (; used < this.pool.length; used++) this.pool[used].visible = false;
  }
}
