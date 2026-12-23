import * as THREE from 'three';
import { BUBBLES, SCENE } from '../config.js';
import { art } from '../ui/art.js';

const DROPS = 18;
const PULL = 17;
const GROW = 0.13;
const CROWN = 0.5;

// A hero goes into the river: a crown of water, drops that arc up and rain back down, and then
// the last of the air coming up, less each time and in step with the sound of it.
export class Splash {
  constructor(scene, facing, up) {
    const loader = new THREE.TextureLoader();
    const quad = new THREE.PlaneGeometry(1, 1);
    const standing = quad.clone().translate(0, 0.5, 0);
    this.facing = facing;
    this.across = new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2);
    this.up = up;
    this.at = new THREE.Vector3();
    const make = (name, geometry, order) => {
      const map = loader.load(art(name));
      map.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
      mesh.quaternion.copy(facing);
      mesh.renderOrder = order;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    };
    this.crown = make('w-crown', standing, 4);
    const drop = make('w-drop', quad, 5);
    this.drops = Array.from({ length: DROPS }, (_, i) => {
      const mesh = i ? drop.clone() : drop;
      if (i) scene.add(mesh);
      return { mesh, x: 0, y: 0, vx: 0, vy: 0, size: 0 };
    });
    const bubble = make('w-bubble', quad, 5);
    this.bubbles = BUBBLES.flatMap((born, i) => Array.from({ length: Math.max(1, 4 - i) }, (_, k) => {
      const first = !i && !k;
      const mesh = first ? bubble : bubble.clone();
      mesh.material = bubble.material.clone();
      if (!first) scene.add(mesh);
      return { mesh, born: born + k * 0.045, size: 0.34 * (1 - i * 0.13) * (k ? 0.62 : 1), x: (k % 2 ? 1 : -1) * 0.13 * k };
    }));
    this.t = 99;
  }

  start(x, z) {
    this.t = 0;
    this.at.set(x, SCENE.hazardY + 0.03, z);
    this.drops.forEach((d, i) => {
      const k = (i / (DROPS - 1)) * 2 - 1;
      d.x = k * 0.3;
      d.y = 0.25;
      d.vx = k * 2.7 + (Math.random() - 0.5) * 0.9;
      d.vy = 6.6 - 2.6 * Math.abs(k) + (Math.random() - 0.5) * 2;
      d.size = 0.15 + Math.random() * 0.15;
    });
  }

  stop() {
    this.t = 99;
    this.update(0);
  }

  // `x` across the screen and `y` up it, from where the hero went in.
  put(mesh, x, y) {
    mesh.position.copy(this.at).addScaledVector(this.across, x).addScaledVector(this.up, y);
  }

  update(dt) {
    if (this.t > 90 && !this.crown.visible && dt) return;
    this.t += dt;
    const { t } = this;
    this.crown.visible = t < CROWN;
    if (this.crown.visible) {
      const rise = t < GROW ? Math.sin((t / GROW) * Math.PI * 0.5) : 1 - ((t - GROW) / (CROWN - GROW)) ** 1.6;
      const wide = 1.1 + 1.1 * Math.min(1, t / CROWN) ** 0.6;
      this.crown.scale.set(wide, Math.max(0.01, 1.7 * rise), 1);
      this.crown.material.opacity = Math.min(1, (CROWN - t) * 6);
      this.put(this.crown, 0, -0.22);
    }
    for (const d of this.drops) {
      d.mesh.visible = t < 2 && d.y > 0;
      if (!d.mesh.visible) continue;
      d.vy -= PULL * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      this.put(d.mesh, d.x, d.y);
      // Pointed end trailing.
      d.mesh.quaternion.copy(this.facing);
      d.mesh.rotateZ(Math.atan2(d.vx, -d.vy));
      d.mesh.scale.set(d.size, d.size * 1.3, 1);
    }
    for (const b of this.bubbles) {
      const u = (t - b.born) / 0.42;
      b.mesh.visible = u > 0 && u < 1;
      if (!b.mesh.visible) continue;
      // Swells, holds, and pops.
      const s = b.size * Math.min(1, u * 5) * (u > 0.85 ? 1 + (u - 0.85) * 2.4 : 1);
      b.mesh.scale.set(s, s, 1);
      b.mesh.material.opacity = u > 0.85 ? (1 - u) / 0.15 : 1;
      this.put(b.mesh, b.x, 0.06 + 0.2 * u);
    }
  }
}
