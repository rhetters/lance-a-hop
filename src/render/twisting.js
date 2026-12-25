// How the platforms of the later stages sink, crack and crumble. The rules are in src/sim/twists.js.
import * as THREE from 'three';
import { TWIST } from '../data/config.js';
import { isThin, twistAt } from '../sim/twists.js';
import { mulberry32 } from '../sim/rng.js';

const CRACKS = 8;
const SIZE = 256;

// Cracks that run out from the middle and fork, drawn in the dark blue of the painted ice with a light lip.
function cracks(seed, arms, wide) {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d');
  const rng = mulberry32(seed);
  const lines = [];
  const run = (x, y, a, long) => {
    const line = [[x, y]];
    for (let gone = 0; gone < long; gone += 13) {
      a += rng.range(-0.55, 0.55);
      x += Math.cos(a) * 13;
      y += Math.sin(a) * 13;
      if (Math.hypot(x - SIZE / 2, y - SIZE / 2) > SIZE * 0.47) break;
      line.push([x, y]);
      if (long > 50 && rng.next() < 0.3) run(x, y, a + (rng.next() < 0.5 ? -0.9 : 0.9), long * 0.4);
    }
    lines.push(line);
  };
  for (let i = 0; i < arms; i++) run(SIZE / 2 + rng.range(-9, 9), SIZE / 2 + rng.range(-9, 9), (i / arms) * Math.PI * 2 + rng.range(-0.3, 0.3), SIZE * 0.55);
  g.lineCap = g.lineJoin = 'round';
  for (const [color, w, off] of [['rgba(255, 255, 255, 0.9)', wide, 2.5], ['#24506b', wide, 0]]) {
    g.strokeStyle = color;
    g.lineWidth = w;
    for (const line of lines) {
      g.beginPath();
      line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + off, y + off));
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Twisting {
  constructor() {
    const disc = new THREE.CircleGeometry(0.94, 32).rotateX(-Math.PI / 2);
    const [thin, broken] = [cracks(11, 5, 4), cracks(29, 9, 6)];
    this.pool = Array.from({ length: CRACKS }, () => {
      const group = new THREE.Group();
      const sheets = [thin, broken].map((map, i) => {
        const mesh = new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
        mesh.position.y = 0.006 + i * 0.004;
        mesh.renderOrder = 2;
        group.add(mesh);
        return mesh.material;
      });
      return { group, sheets };
    });
  }

  // A platform has come into view.
  dress(sim, slot, p) {
    Object.assign(slot, { low: 0, gone: 0, broken: false, cracks: null });
    if (!isThin(sim.gen, p)) return;
    slot.cracks = this.pool.find((c) => !c.group.parent) || null;
    if (!slot.cracks) return;
    slot.mesh.add(slot.cracks.group);
    slot.cracks.group.rotation.y = p.yaw;
  }

  // Sets one platform where it is this frame. Its own height, for the hero to stand on, goes in `slot.low`.
  move(sim, slot, p, dt, now, still) {
    const here = p.index === sim.cur;
    const left = sim.timeLeft();
    const twist = twistAt(p);
    // Those behind fall one after another as the lead runs out.
    if (twist === 'crumble' && p.index < sim.cur && !slot.gone && sim.cur - p.index > 1 + left / TWIST.crumble.gain) slot.gone = now;
    if (slot.gone) {
      const t = now - slot.gone;
      slot.low = -7 * t * t - 0.6 * t;
      slot.mesh.visible = slot.low > -14;
    } else {
      const to = here ? -sim.sunk() : 0;
      slot.low = here ? to : slot.low + (to - slot.low) * (1 - Math.exp(-dt * 2));
      slot.mesh.visible = !slot.broken;
    }
    // The last moments before it goes.
    const shaken = here && twist === 'crumble' && left < 1.5 && !still ? 0.025 * (1.5 - left) : 0;
    slot.mesh.position.x = p.x + shaken * Math.sin(now * 61);
    slot.mesh.position.z = p.z + shaken * Math.sin(now * 53 + 1);
    if (slot.cracks) {
      const u = here ? Math.min(1, 1 - left / TWIST.ice.time) : 0;
      slot.cracks.sheets[0].opacity = 0.7 + 0.3 * u;
      slot.cracks.sheets[1].opacity = u;
    }
  }

  // The platform under the hero has had enough.
  give(slot, how, now) {
    if (!slot) return;
    if (how === 'ice') slot.broken = true;
    else slot.gone = now;
  }

  // It stands again for the next of the party.
  mend(slot, now) {
    if (!slot || !(slot.gone || slot.broken)) return;
    Object.assign(slot, { gone: 0, broken: false, low: 0, born: now });
  }
}
