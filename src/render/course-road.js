import * as THREE from 'three';
import { SCENE } from '../data/config.js';
import { DAILY } from '../data/dailies.js';
import { put } from './field.js';
import { Lanterns, layPath } from './lanterns.js';
import { paintedPlatform, texture } from './painted.js';
import { art } from '../assets/art.js';

// The courses that stand along a road: the Lantern Path, the Targets and Beat the Bell.
const SHOWN = 16;
export const ROAD = {
  lantern: { ground: 'g-forest', sheets: [[4, 'mossStump'], [4, 'fallenTrunk']], sides: [['o-fir', 2.3], ['o-oak', 2.7], ['o-fir', 2], ['o-fern', 1], ['o-toadstools', 0.8]], near: 2.2, tries: 16 },
  targets: { ground: 'ground', sheets: null, sides: [['d-tree', 1.9], ['f-hay', 1.3], ['d-fence', 1.5], ['d-rock', 1], ['d-daisy', 0.4], ['d-daisy2', 0.4]], near: 2.4, tries: 6 },
  bell: { ground: 'ground', sheets: [[0, 'hayDrum'], [0, 'barrier'], [0, 'shieldStand']], sides: [['d-hut', 2.3], ['d-tree', 1.8], ['d-fence', 1.5], ['d-daisy', 0.4], ['d-daisy2', 0.4], ['d-tuft', 0.5]], near: 2.3, tries: 9, last: [9, 'bellTop'] },
};

// An archer's target on a drum of straw. The gold in the middle is where a landing is perfect.
function targetMaterial() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const straw = new Image();
  straw.onload = () => {
    const g = c.getContext('2d');
    g.drawImage(straw, 0, 0);
    for (const [r, colour] of [[1, '#4a2a12'], [0.96, '#f6ecd6'], [0.78, '#2f2a2a'], [0.6, '#3f8fc4'], [0.41, '#d63a2a'], [0.22, '#5a2a08'], [0.2, '#ffd23f']]) {
      g.fillStyle = colour;
      g.beginPath();
      g.arc(256, 256, 254 * r, 0, Math.PI * 2);
      g.fill();
    }
    // Straw shows through the paint.
    g.strokeStyle = 'rgba(70, 40, 10, 0.1)';
    g.lineWidth = 2;
    for (let r = 12; r < 246; r += 11) {
      g.beginPath();
      g.arc(256, 256, r, 0, Math.PI * 2);
      g.stroke();
    }
    map.needsUpdate = true;
  };
  straw.src = art('fields-bushel');
  return new THREE.MeshBasicMaterial({ map, vertexColors: true });
}

export function dressRoad(field, run, rng, look) {
  const ground = texture(look.ground);
  ground.wrapS = ground.wrapT = THREE.RepeatWrapping;
  field.grass.material = new THREE.MeshBasicMaterial({ map: ground });
  const kinds = look.sheets ? look.sheets.map(([world, type]) => paintedPlatform(world, type)) : [{ geometry: paintedPlatform(0, 'shieldStand').geometry, material: targetMaterial() }];
  const last = look.last && paintedPlatform(...look.last);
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
  const lanterns = field.id === 'lantern' ? new Lanterns(field, run) : null;
  if (field.id === 'lantern') layPath(field, run);

  return {
    update(now, dt, time) {
      const first = Math.max(0, now.cur - 5);
      steps.forEach(({ mesh, shade }, k) => {
        const p = now.list[first + k];
        mesh.visible = shade.visible = !!p;
        if (!p) return;
        // The last one stands out.
        const kind = (p.index === DAILY.last && last) || kinds[p.index % kinds.length];
        mesh.geometry = kind.geometry;
        mesh.material = kind.material;
        mesh.position.set(p.x, 0, p.z);
        mesh.scale.set(p.r, 1, p.r);
        put(shade.position, 0.12, 0, -0.1).add(mesh.position).setY(SCENE.hazardY + 0.02);
        shade.scale.set(p.r * 3, 1, p.r * 3);
        mesh.rotation.y = p.index * 1.7;
      });
      lanterns?.update(now, dt, time);
    },
  };
}
