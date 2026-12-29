import * as THREE from 'three';
import { CAMERA, QUEST, SCENE } from '../data/config.js';
import { holeGap, holeLines } from '../sim/hole.js';
import { across, onward } from './ground.js';

// Somebody with a trumpet stands by each platform that pays prestige, another in every stage. They play a note now and then, and
// a whole tucket when the hero lands there.
//
// `w` and `h` are the size of the picture, `foot` how far along it the feet are, and `bell` where the trumpet ends, from the upper left.
// `lift` is how far above the ground they are, `foam` how wide the water breaks round them, and `shade` the width of the shadow.
// The one in the Mine is `lit` by his candle, or he could not be seen in the dark (gloom.js) before the hero is there.
export const TRUMPETERS = [
  { name: 'horn-village', w: 1.75, h: 1.75, foot: 0.34, bell: [0.93, 0.18], note: '#E8963A', shade: 0.95 },
  { name: 'horn-river', w: 2.15, h: 1.72, foot: 0.5, bell: [0.87, 0.18], note: '#3F7FD0', foam: 0.8, rock: 0.045 },
  { name: 'horn-fields', w: 1.9, h: 1.88, foot: 0.5, bell: [0.94, 0.23], note: '#F0B23C', shade: 1.7 },
  { name: 'horn-ramparts', w: 2.3, h: 2.07, foot: 0.5, bell: [0.7, 0.13], note: '#3F6FD8' },
  { name: 'horn-forest', w: 1.4, h: 1.9, foot: 0.36, bell: [0.93, 0.22], note: '#8CC63F', shade: 0.9 },
  { name: 'horn-marsh', w: 1.65, h: 1.23, foot: 0.32, bell: [0.92, 0.18], note: '#C3C24A', shade: 1.35, sinks: true },
  { name: 'horn-mine', w: 1.85, h: 1.96, foot: 0.5, bell: [0.88, 0.32], note: '#F0644A', shade: 1.7, lit: true },
  { name: 'horn-mountain', w: 1.8, h: 1.97, foot: 0.43, bell: [0.91, 0.155], note: '#D9703F', shade: 1.6 },
  { name: 'horn-cinder', w: 1.75, h: 1.82, foot: 0.32, bell: [0.93, 0.19], note: '#FF8A3C', shade: 0.95 },
  { name: 'horn-heavens', w: 1.7, h: 1.78, foot: 0.47, bell: [0.95, 0.3], note: '#FFC83A', lift: 0.45, bob: 0.07 },
];

const SLOPE = Math.sin((CAMERA.pitchDeg * Math.PI) / 180);
const RISE = -SCENE.hazardY * Math.cos((CAMERA.pitchDeg * Math.PI) / 180);
const POOL = 4;
const NOTES = 14;
// The tucket (`fanfare` in audio.js) is three short notes and a long one.
const TUCKET = [0.04, 0.17, 0.3, 0.5, 0.9];
const BLOWS = 1.3;
const EVERY = 1.15;
// The one in the Marsh: how much of him is gone while the hero comes, how fast, and how soon after the tucket begins the mud has him.
const SINK = { most: 0.34, pace: 0.05, gone: 3.1 };

// Candlelight on the floor.
function glow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgb(120, 74, 30)');
  fade.addColorStop(0.5, 'rgb(44, 25, 9)');
  fade.addColorStop(1, 'rgb(0, 0, 0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
}

// One note and a pair of them, white with a dark rim, to be tinted.
function noteShapes() {
  const head = (x, y) => new THREE.Shape().absellipse(x, y, 0.27, 0.2, 0, Math.PI * 2, false, 0.35);
  const bar = (...points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const one = [head(-0.2, -0.6), bar([-0.04, -0.6], [0.09, -0.6], [0.09, 0.7], [-0.04, 0.7]), bar([0.05, 0.7], [0.05, 0.36], [0.44, 0.0], [0.5, 0.16])];
  const two = [head(-0.52, -0.62), head(0.4, -0.45), bar([-0.36, -0.6], [-0.24, -0.6], [-0.24, 0.5], [-0.36, 0.5]), bar([0.55, -0.42], [0.67, -0.42], [0.67, 0.68], [0.55, 0.68]), bar([-0.36, 0.28], [0.67, 0.46], [0.67, 0.78], [-0.36, 0.6])];
  return [one, two].map((shapes) => {
    const pos = [];
    const col = [];
    const add = (dx, dy, z, c) => {
      const g = new THREE.ShapeGeometry(shapes, 5).toNonIndexed();
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i) + dx, p.getY(i) + dy, z);
        col.push(c, c, c);
      }
    };
    for (let i = 0; i < 8; i++) add(0.1 * Math.cos((i * Math.PI) / 4), 0.1 * Math.sin((i * Math.PI) / 4), -0.02, 0.1);
    add(0, 0, 0, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return g;
  });
}

export class Trumpeters {
  constructor(scene, painted, shade) {
    this.painted = painted;
    this.right = new THREE.Vector3(1, 0, 0).applyQuaternion(painted.facing);
    this.up = new THREE.Vector3(0, 1, 0).applyQuaternion(painted.facing);
    // Those who are out now, each with a mesh and a shadow out of the pool.
    this.out = [];
    this.seed = -1;
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4);
    this.spare = Array.from({ length: POOL }, () => {
      const mesh = new THREE.Mesh(painted.quad);
      const shadow = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }));
      shadow.renderOrder = 1;
      mesh.visible = shadow.visible = false;
      scene.add(mesh, shadow);
      return { mesh, shadow };
    });
    // The dark is laid over the picture at 1000. These come after it.
    this.glow = new THREE.Mesh(flat, glow());
    this.glow.renderOrder = 1001;
    this.glow.visible = false;
    scene.add(this.glow);
    this.notes = Array.from({ length: NOTES }, () => ({ t: 1, long: 1, x: 0, y: 0, z: 0, side: 1, sway: 0, size: 0, kind: 0, colour: new THREE.Color() }));
    this.next = 0;
    const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, transparent: true });
    this.sheets = noteShapes().map((g) => {
      const sheet = new THREE.InstancedMesh(g, material, NOTES);
      sheet.frustumCulled = false;
      sheet.setColorAt(0, new THREE.Color());
      sheet.count = 0;
      sheet.renderOrder = 1003;
      scene.add(sheet);
      return sheet;
    });
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.turn = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.z = new THREE.Vector3(0, 0, 1);
    this.played = new Set();
  }

  reset() {
    this.played.clear();
    for (const t of this.out) this.away(t);
    this.out = [];
    for (const n of this.notes) n.t = n.long;
  }

  away({ mesh, shadow }) {
    mesh.visible = shadow.visible = false;
    this.spare.push({ mesh, shadow });
  }

  sync(sim, lo, hi) {
    if (this.seed !== sim.seed) this.reset();
    this.seed = sim.seed;
    this.out = this.out.filter((t) => {
      const stays = t.index >= lo && t.index <= hi;
      if (!stays) this.away(t);
      return stays;
    });
    for (let i = lo; i <= hi; i++) {
      const p = sim.gen.get(i);
      if (!p.royal || !this.spare.length || this.out.some((t) => t.index === i)) continue;
      const who = TRUMPETERS[p.world];
      const it = { ...who, ...this.spare.pop(), ...this.place(sim, p, who), index: i, blown: this.played.has(i) ? 99 : -1, sunk: 0, since: i % 2 };
      it.mesh.material = this.painted.look(who.name).mat;
      it.mesh.visible = true;
      it.mesh.renderOrder = who.lit ? 1002 : 0;
      it.shadow.visible = !!who.shade;
      it.shadow.material.opacity = who.sinks ? 0.8 : 0.5;
      this.out.push(it);
    }
  }

  // Beside the platform, with the trumpet towards it: as near as can be without covering any platform, or being covered by one, and
  // with firm ground of the right stage underfoot.
  place(sim, p, { w, h, foot, lift = 0 }) {
    const { ground } = this.painted;
    const around = [];
    for (let j = Math.max(sim.gen.base, p.index - 4); j <= Math.min(QUEST.last, p.index + 5); j++) {
      const q = sim.gen.get(j);
      around.push({ ...(q.home || q), r: q.r });
    }
    const holes = holeLines(sim.gen, Math.max(sim.gen.base, p.index - 6), Math.min(QUEST.last, p.index + 6));
    const { x: nx, z: nz } = sim.gen.get(p.index + 1);
    // On the side the road goes to, it is plain whose platform he belongs to, and the picture moves his way once the hero is there.
    const near = Math.sign(across(nx - p.x, nz - p.z));
    let best = null;
    for (const side of [near, -near]) {
      for (let a = p.r + w / 2 + 0.1; a < 4.4; a += 0.2) {
        for (let o = -1.5; o < 5; o += 0.25) {
          const [da, dz] = [side * a, o];
          const x = p.x + (da + dz) * Math.SQRT1_2;
          const z = p.z + (da - dz) * Math.SQRT1_2;
          // The feet, as (x, z) is the middle of the picture.
          const off = (foot - 0.5) * w * -side * Math.SQRT1_2;
          const at = ground.at(x + off, z + off);
          let cost = a + Math.abs(o) * 0.8 + (side === near ? 0 : 1) + Math.max(0, a - 3.1) * 2;
          if (at.stage !== p.world || at.room < w / 2 + 0.3) cost += 1000;
          // The rim wanders by up to 0.4.
          if (holeGap(holes, x + off, z + off) < 1.1) cost += 1000;
          for (const q of around) {
            if (this.painted.hides(q, x, z, w, h + lift)) cost += 200;
            const before = onward(x - q.x, z - q.z);
            if (Math.abs(across(q.x - x, q.z - z)) < q.r + w / 2 - 0.2 && before >= 0 && before < q.r + (RISE - lift) / SLOPE) cost += 50;
          }
          if (!best || cost < best.cost) best = { x, z, side: -side, cost, off };
        }
      }
    }
    return best;
  }

  // Whether a picture of this size would stand before or behind one of them.
  crowds(x, z, w, h) {
    return this.out.some((t) => {
      const high = onward(x - t.x, z - t.z) * SLOPE;
      return Math.abs(across(x - t.x, z - t.z)) < (w + t.w) * 0.46 && high < t.h + (t.lift || 0) && high > -h;
    });
  }

  blow(index) {
    this.played.add(index);
    const t = this.out.find((it) => it.index === index);
    if (t) t.blown = 0;
  }

  // Where the trumpet of a platform's own trumpeter ends.
  bellAt(index, to) {
    const t = this.out.find((it) => it.index === index);
    return t ? this.bell(t, to) : null;
  }

  bell(t, to) {
    return to.copy(t.mesh.position).addScaledVector(this.right, (t.bell[0] - 0.5) * t.w * t.side).addScaledVector(this.up, (1 - t.bell[1]) * t.h);
  }

  update(cur, dt, now, calm) {
    for (const t of this.out) this.play(t, cur, dt, now, calm);
    this.fly(dt);
    const lit = this.out.find((t) => t.lit);
    this.glow.visible = !!lit;
    if (lit) {
      this.glow.position.set(lit.x, SCENE.hazardY + 0.02, lit.z);
      const wide = 4.6 + (calm ? 0 : 0.12 * Math.sin(now * 9) + 0.08 * Math.sin(now * 23));
      this.glow.scale.set(wide, 1, wide);
    }
  }

  play(t, cur, dt, now, calm) {
    const was = t.blown;
    if (t.blown >= 0) t.blown += dt;
    const blows = t.blown >= 0 && t.blown < BLOWS;
    if (t.sinks) {
      if (t.blown < 0 && cur >= t.index - 1) t.sunk = Math.min(SINK.most, t.sunk + SINK.pace * dt);
      if (t.blown >= 0) t.sunk = Math.min(1, t.sunk + ((1 - SINK.most * 0.5) / SINK.gone) * dt);
      if (was < SINK.gone && t.sunk >= 1) t.blown = 99;
    }
    const beat = now * 2.6 + t.index;
    const breath = calm ? 0 : blows ? 0.05 * Math.sin(t.blown * 24) : 0.012 * Math.sin(beat);
    const hop = calm || !blows || t.sinks || t.foam ? 0 : 0.13 * Math.abs(Math.sin(t.blown * 9.6));
    const bob = calm ? 0 : (t.bob || (t.rock ? 0.03 : 0)) * Math.sin(now * 1.5 + t.index);
    t.mesh.position.set(t.x, SCENE.hazardY + 0.02 + (t.lift || 0) + bob, t.z).addScaledVector(this.up, hop - t.sunk * (t.h + 0.05));
    t.mesh.quaternion.copy(this.painted.facing);
    if (!calm && !t.sinks) t.mesh.rotateZ((t.rock || 0.015) * (blows ? 1.8 : 1) * Math.sin(now * (blows ? 7 : 1.4) + t.index));
    t.mesh.scale.set(t.w * t.side * (1 - breath * 0.6), t.h * (1 + breath), 1);
    t.mesh.visible = t.sunk < 1;
    if (t.shade) {
      // In the Marsh it is the pool he goes down in, which closes over him.
      const wide = t.shade * (t.sinks ? Math.min(1, (1.25 - t.sunk) * 1.6) * (t.sunk < 1 ? 1 : 0.4) : 1 - hop);
      t.shadow.position.set(t.x + t.off * 0.8, SCENE.hazardY + 0.015, t.z + t.off * 0.8);
      t.shadow.scale.set(wide, 1, wide * 0.62);
      t.shadow.visible = t.sunk < 1;
    }
    // Under the mud there is nothing more to hear.
    if (t.sunk > 0.75) return;
    if (blows) {
      const due = TUCKET.filter((at) => was < at && t.blown >= at).length;
      for (let i = 0; i < due; i++) this.send(t, 1);
    } else if (Math.abs(t.index - cur) < 3 && t.blown < 0) {
      t.since += dt;
      if (t.since > (calm ? 2 : 1) * EVERY) {
        t.since = 0;
        this.send(t, 0.8);
      }
    }
  }

  send(t, size) {
    const n = this.notes[this.next];
    this.next = (this.next + 1) % NOTES;
    this.bell(t, this.p);
    Object.assign(n, { t: 0, long: 1.5, x: this.p.x, y: this.p.y, z: this.p.z, side: t.side, sway: Math.random() * 6, size: size * 0.24, kind: this.next % 2, way: [0.9, -0.15, 0.4][this.next % 3], high: 0.9 + 0.45 * Math.random() });
    n.colour.set(t.note);
  }

  // Out of the bell and up in a wavy line, growing and then fading to nothing.
  fly(dt) {
    const counts = [0, 0];
    for (const n of this.notes) {
      if (n.t >= n.long) continue;
      n.t += dt;
      const u = Math.min(1, n.t / n.long);
      const far = 1 - (1 - u) ** 2;
      const size = n.size * Math.min(1, 0.35 + u * 4) * Math.min(1, (1 - u) * 3.5);
      this.p.set(n.x, n.y, n.z).addScaledVector(this.right, n.side * far * 0.85 * n.way).addScaledVector(this.up, far * n.high + 0.07 * Math.sin(n.t * 7 + n.sway));
      this.q.copy(this.painted.facing).multiply(this.turn.setFromAxisAngle(this.z, 0.25 * Math.sin(n.t * 5 + n.sway)));
      this.m.compose(this.p, this.q, this.s.setScalar(Math.max(0.001, size)));
      const sheet = this.sheets[n.kind];
      sheet.setMatrixAt(counts[n.kind], this.m);
      sheet.setColorAt(counts[n.kind]++, n.colour);
    }
    this.sheets.forEach((sheet, k) => {
      if (!counts[k] && !sheet.count) return;
      sheet.count = counts[k];
      sheet.instanceMatrix.needsUpdate = sheet.instanceColor.needsUpdate = true;
    });
  }
}
