import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TICK } from '../data/config.js';
import { COURSE, DAILY } from '../data/dailies.js';
import { put } from './field.js';
import { texture } from './painted.js';

// Log Run: lanes of logs that drift past, from one bank of a wide river to the other.
const LANES = 11;
const EACH = 5;
// The water, under the top of the logs.
const LEVEL = -0.72;
const TILE = 9;

// Lying along the y axis, worn round at the ends. Bark from the right half of a platform's sheet, rings from the left.
function logGeometry(long, r) {
  const [bark, cut] = [[-long, -long + 0.05, -long + 0.2, 0, long - 0.2, long - 0.05, long], [0.8, 0.9, 1, 1.02, 1, 0.9, 0.8]];
  const side = new THREE.LatheGeometry(bark.map((y, i) => new THREE.Vector2(cut[i] * r, y)), 20);
  const uv = side.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.505 + uv.getY(i) * 0.49, 0.06 + 0.9 * Math.abs(uv.getX(i) * 2 - 1));
  const parts = [side];
  for (const way of [-1, 1]) {
    const end = new THREE.CircleGeometry(r * 0.8, 20).rotateX((-way * Math.PI) / 2).translate(0, way * long, 0);
    const at = end.attributes.uv;
    for (let i = 0; i < at.count; i++) at.setXY(i, 0.03 + at.getX(i) * 0.44, 0.06 + at.getY(i) * 0.88);
    parts.push(end);
  }
  return mergeGeometries(parts);
}

export class River {
  constructor(field) {
    this.field = field;
    this.level = LEVEL;
    const { scene } = field;
    const map = texture('water');
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const plane = new THREE.PlaneGeometry(TILE * 10, TILE * 10).rotateX(-Math.PI / 2).rotateY(-Math.PI / 4);
    const uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 10, uv.getY(i) * 10);
    this.water = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map }));
    this.water.position.y = LEVEL;
    scene.add(this.water);

    this.barks = ['forest-trunk', 'wood-stump', 'forest-stump'].map((name) => new THREE.MeshLambertMaterial({ map: texture(name), emissive: '#ffd9b0', emissiveMap: texture(name), emissiveIntensity: 0.16 }));
    const { long, r } = COURSE.logs;
    const log = logGeometry(long, r);
    // Lying across the screen.
    const lying = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), put(new THREE.Vector3(), 1, 0, 0));
    this.wake = new THREE.MeshBasicMaterial({ color: '#E4F7F4', transparent: true, opacity: 0.4, depthWrite: false });
    const foam = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2).scale(long * 1.12, 1, r * 1.5).rotateY(-Math.PI / 4);
    this.logs = Array.from({ length: LANES * EACH }, () => {
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(log, this.barks[0]);
      mesh.quaternion.copy(lying);
      mesh.position.y = -r;
      const ring = new THREE.Mesh(foam, this.wake);
      ring.position.y = LEVEL + 0.02;
      ring.renderOrder = 1;
      group.add(mesh, ring);
      scene.add(group);
      return { group, mesh, lying };
    });
    this.spin = new THREE.Quaternion();
    this.axis = put(new THREE.Vector3(), 1, 0, 0);
  }

  // Grass on both banks, down to the water, with reeds and trees.
  lay(run, rng) {
    const { field } = this;
    field.grass.visible = false;
    const end = run.list[DAILY.last].d;
    const turf = texture('ground');
    turf.wrapS = turf.wrapT = THREE.RepeatWrapping;
    for (const [edge, way] of [[COURSE.logs.r + 0.25, -1], [end - COURSE.logs.r, 1]]) {
      const [wide, deep] = [400, 40];
      const g = new THREE.BoxGeometry(wide, 1, deep);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 40, uv.getY(i) * (i >= 8 && i < 16 ? 4 : 0.1));
      const bank = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: turf }));
      bank.rotation.y = -Math.PI / 4;
      put(bank.position, 0, -0.5, edge + (way * deep) / 2);
      field.scene.add(bank);
      for (let n = 0; n < 30; n++) {
        const [name, w] = [['d-tree', 1.8], ['d-tree', 1.6], ['d-rock', 1], ['d-daisy', 0.4], ['d-daisy2', 0.4]][rng.int(0, 4)];
        const x = rng.range(-30, 30);
        const back = rng.range(w > 1.2 ? 3 : 1.6, 11);
        if (Math.abs(x) > 1.6 || back > 3) field.stand(name, x, edge + way * back, w);
      }
      for (let n = 0; n < 12; n++) field.stand('w-reeds', rng.range(3, 30) * (n % 2 ? 1 : -1), edge - way * 0.15, rng.range(0.8, 1.2)).mesh.position.y = LEVEL;
    }
  }

  // How far the log under a hero has gone from the tick that hero is on to another. In the air, from one log to the next.
  gone(out, run, ticks) {
    const { list, cur, hop } = run;
    const v = list[cur].v;
    const to = run.mode === 'flying' ? list[Math.min(DAILY.last, cur + 1)].v : v;
    return put(out, (v + (to - v) * Math.min(1, hop.t / hop.T)) * (ticks - run.ticks) * TICK, 0, 0);
  }

  update(run, dt, now, alpha) {
    const { every } = COURSE.logs;
    const first = Math.max(1, run.cur - 3);
    const { focus } = this.field;
    const a = (focus.x + focus.z) * Math.SQRT1_2;
    // Between two ticks the logs are where the hero is.
    const early = run.over ? 0 : (alpha - 1) * TICK;
    let n = 0;
    for (let i = first; i < Math.min(DAILY.last, first + LANES); i++) {
      const lane = run.list[i];
      const near = run.logAt(i, a, early);
      // Which log of its lane that is, counted from the first. Its looks go by this, so it keeps them all the way.
      const nth = Math.round((near - lane.off - lane.v * (run.ticks * TICK + early)) / every);
      for (let k = -2; k <= 2; k++) {
        const log = this.logs[n++];
        const own = i * 7 + (nth + k) * 5;
        log.group.visible = true;
        log.mesh.material = this.barks[((own % 3) + 3) % 3];
        // Never quite straight.
        log.group.rotation.y = 0.09 * Math.sin(own * 2.7);
        put(log.group.position, near + k * every, 0, lane.d);
        // Rolls a little on the water, each its own way.
        this.spin.setFromAxisAngle(this.axis, own * 1.3 + (this.field.still() ? 0 : 0.12 * Math.sin(now * 1.1 + own)));
        log.mesh.quaternion.copy(this.spin).multiply(log.lying);
      }
    }
    for (; n < this.logs.length; n++) this.logs[n].group.visible = false;
    this.wake.opacity = 0.34 + 0.08 * Math.sin(now * 2);
    // Whole tiles, so the picture on the water does not swim along with the eye.
    const d = (focus.x - focus.z) * Math.SQRT1_2;
    const drift = this.field.still() ? 0 : (now * 0.35) % TILE;
    put(this.water.position, Math.round(a / TILE) * TILE + drift, LEVEL, Math.round(d / TILE) * TILE);
  }
}
