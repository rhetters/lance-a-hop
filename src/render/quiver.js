import * as THREE from 'three';
import { KNIGHT_SCALE } from '../data/config.js';
import { UP, put } from './field.js';
import { weaponFor } from './weapons.js';

const SIZE = KNIGHT_SCALE * 1.15;
// Into the ground, a little to the side.
const DOWN = put(new THREE.Vector3(), 0.45, -1, -0.1).normalize();

// A hero's own weapon, as often as it can be in the air or stuck in something at once.
export class Quiver {
  constructor(field, count) {
    this.scene = field.scene;
    this.count = count;
    this.all = [];
    this.stuck = [];
    this.used = 0;
    this.at = new THREE.Vector3();
    this.next = new THREE.Vector3();
  }

  arm(id) {
    for (const w of this.all) this.scene.remove(w.group);
    const { shaft, pennon, length } = weaponFor(id);
    this.all = Array.from({ length: this.count }, () => {
      const group = new THREE.Group();
      group.add(shaft.clone());
      if (pennon) group.add(pennon.clone());
      group.scale.setScalar(SIZE);
      group.visible = false;
      this.scene.add(group);
      return { group, long: length * SIZE };
    });
    this.stuck = [];
  }

  clear() {
    this.stuck = [];
  }

  // Before those of this frame are drawn.
  begin() {
    this.used = 0;
    for (const w of this.all) w.group.visible = false;
  }

  // With the point at `at`, pointing the way `dir`.
  pose(at, dir) {
    const w = this.all[this.used];
    if (!w) return;
    this.used += 1;
    w.group.visible = true;
    w.group.quaternion.setFromUnitVectors(UP, dir);
    w.group.position.copy(at).addScaledVector(dir, -w.long);
  }

  // `u` of the way from one spot to another, `high` above the straight line in the middle.
  fly(from, to, u, high) {
    const along = (out, k) => {
      out.lerpVectors(from, to, k);
      out.y += 4 * high * k * (1 - k);
      return out;
    };
    const k = Math.min(1, u);
    along(this.at, k);
    along(this.next, k + 0.02).sub(this.at).normalize();
    this.pose(this.at, this.next);
  }

  // Leaves one where it came down for so many seconds. `spot` may go on moving, and `dir` is the way it points.
  stick(spot, left, dir = DOWN) {
    this.stuck.push({ spot, left, dir });
    if (this.stuck.length > this.count) this.stuck.shift();
  }

  // Those that stick in something sink away at the end.
  rest(dt) {
    this.stuck = this.stuck.filter((s) => (s.left -= dt) > 0);
    for (const s of this.stuck) {
      this.at.copy(s.spot);
      this.at.y -= Math.max(0, 0.25 - s.left) * 6;
      this.pose(this.at, s.dir);
    }
  }
}
