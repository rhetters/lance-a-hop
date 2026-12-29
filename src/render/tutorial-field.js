import * as THREE from 'three';
import { JUMP } from '../data/config.js';
import { StageField } from './stage-field.js';

// The road of How to Play, drawn as on a quest, with a red ring about the center that is to be landed in.
export class TutorialField extends StageField {
  constructor(view) {
    super(view);
    this.ring = new THREE.Group();
    const flat = (inner, outer, color, opacity, order) => {
      const geometry = inner ? new THREE.RingGeometry(inner, outer, 48) : new THREE.CircleGeometry(outer, 40);
      const mesh = new THREE.Mesh(geometry.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false }));
      mesh.renderOrder = order;
      this.ring.add(mesh);
    };
    // The red begins where a landing no longer counts as in the center.
    flat(0, 1.7, '#4a240b', 0.75, 1);
    flat(1, 1.55, '#d8351f', 1, 2);
    flat(0, 1, '#ffe07a', 1, 2);
    this.ring.visible = false;
    view.scene.add(this.ring);
  }

  away() {
    super.away();
    this.ring.visible = false;
  }

  // Where a landing was, on the screen.
  spot({ x, z }) {
    return this.view.project(x, 1.1, z);
  }

  render(run, dt, now, alpha) {
    const { target } = run;
    this.ring.visible = !!target;
    if (target) {
      const beat = this.view.reduceMotion ? 1 : 1 + 0.05 * Math.sin(now * 5);
      this.ring.position.set(target.x, this.view.topY(target.index) + 0.03, target.z);
      this.ring.scale.setScalar(JUMP.perfectRadius * target.r * beat);
    }
    super.render(run, dt, now, alpha);
  }
}
