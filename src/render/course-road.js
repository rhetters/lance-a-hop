import * as THREE from 'three';
import { SCENE } from '../data/config.js';
import { put } from './field.js';
import { Lanterns, layPath } from './lanterns.js';
import { paintedPlatform, texture } from './painted.js';

// The Lantern Path, which stands along a road.
const SHOWN = 16;
export const ROAD = {
  lantern: { ground: 'g-forest', sheets: [[4, 'mossStump'], [4, 'fallenTrunk']], sides: [['o-fir', 2.3], ['o-oak', 2.7], ['o-fir', 2], ['o-fern', 1], ['o-toadstools', 0.8]], near: 2.2, tries: 16 },
};

export function dressRoad(field, run, rng, look) {
  const ground = texture(look.ground);
  ground.wrapS = ground.wrapT = THREE.RepeatWrapping;
  field.grass.material = new THREE.MeshBasicMaterial({ map: ground });
  const kinds = look.sheets.map(([world, type]) => paintedPlatform(world, type));
  const steps = Array.from({ length: SHOWN }, () => {
    const mesh = new THREE.Mesh(kinds[0].geometry, kinds[0].material);
    const shade = field.shade();
    field.scene.add(mesh);
    return { mesh, shade };
  });
  // Trees and the like on both sides, clear of the way and of the line of sight to it.
  const clear = (x, z, w) => run.list.every((p) => {
    const [dx, dz] = [x - p.x, z - p.z];
    const across = Math.abs(dx + dz) * Math.SQRT1_2;
    const up = (dx - dz) * Math.SQRT1_2;
    const room = p.r + look.near / 2 + w * 0.5;
    return across > room || up > room || up < -room - w * 1.6;
  });
  for (const p of run.list) {
    for (let n = 0; n < look.tries; n++) {
      const [name, w] = look.sides[rng.int(0, look.sides.length - 1)];
      const across = (p.x + p.z) * Math.SQRT1_2 + rng.range(-7.5, 7.5);
      const up = (p.x - p.z) * Math.SQRT1_2 + rng.range(-4, 4);
      if (!clear((across + up) * Math.SQRT1_2, (across - up) * Math.SQRT1_2, w)) continue;
      field.stand(name, across, up, w * rng.range(0.9, 1.1)).mesh.position.y = SCENE.hazardY + 0.02;
    }
  }
  const lanterns = new Lanterns(field, run);
  layPath(field, run);

  return {
    update(now, dt, time) {
      const first = Math.max(0, now.cur - 5);
      steps.forEach(({ mesh, shade }, k) => {
        const p = now.list[first + k];
        mesh.visible = shade.visible = !!p;
        if (!p) return;
        const kind = kinds[p.index % kinds.length];
        mesh.geometry = kind.geometry;
        mesh.material = kind.material;
        mesh.position.set(p.x, 0, p.z);
        mesh.scale.set(p.r, 1, p.r);
        put(shade.position, 0.12, 0, -0.1).add(mesh.position).setY(SCENE.hazardY + 0.02);
        shade.scale.set(p.r * 3, 1, p.r * 3);
        mesh.rotation.y = p.index * 1.7;
      });
      lanterns.update(now, dt, time);
    },
  };
}
