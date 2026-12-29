import * as THREE from 'three';
import { CAMERA, QUEST, SCENE } from '../data/config.js';
import { holeGap, holeLines } from '../sim/hole.js';
import { across, onward } from './ground.js';

// Somebody with a trumpet stands by each platform that pays prestige, another in every stage. When the hero lands there they play a tucket.
//
// `w` and `h` are the size of the picture, which makes a grown man a little taller than the hero. The rest is measured along the picture from its
// upper left: `foot` is how far along the feet are, `bell` where the trumpet ends, and `base` how far down the ground is, if not at the foot of it.
// Whatever is below `root`, or in one of the `still` boxes, never moves. `wide` and `tall` are the room they need, if more than the picture.
// `shade` is the width of the shadow. `layers` are pictures behind or before the figure, each in a box of its own.
// The one in the Mine is `lit` by his candle, or he could not be seen in the dark (gloom.js) before the hero is there.
const MUD = [['horn-mud-back', false], ['horn-mud', true]].map(([name, front]) => ({ name, front, mud: true }));
export const TRUMPETERS = [
  { name: 'horn-village', w: 1.29, h: 1.29, foot: 0.3, root: 0.9, bell: [0.93, 0.15], note: '#E8963A', shade: 0.73 },
  {
    name: 'horn-river', w: 1.65, h: 1.32, foot: 0.5, base: 0.95, root: 0.62, bell: [0.87, 0.18], note: '#3F7FD0',
    layers: [
      { name: 'horn-ripples', front: true, laps: true, box: [-30 / 345, 215 / 277, 375 / 345, 305 / 277] },
      { name: 'horn-oar', front: true, box: [0, 226 / 277, 90 / 345, 1] },
    ],
  },
  { name: 'horn-fields', w: 1.43, h: 1.37, foot: 0.5, root: 0.9, still: [[0, 0.4, 0.15, 1], [0, 0.75, 0.21, 1], [0.54, 0.64, 1, 1]], bell: [0.92, 0.2], note: '#F0B23C', shade: 1.3 },
  {
    name: 'horn-ramparts', w: 1.29, h: 1.13, foot: 0.3, base: 1.5, root: 0.8, bell: [0.93, 0.17], note: '#3F6FD8', wide: 1.97, tall: 1.77,
    layers: [{ name: 'w-wall', front: true, box: [-0.162, 0.634, 1.395, 1.53] }],
  },
  { name: 'horn-forest', w: 1.32, h: 1.79, foot: 0.36, root: 0.97, bell: [0.93, 0.22], note: '#8CC63F', shade: 0.71 },
  { name: 'horn-marsh', w: 1.2, h: 0.9, foot: 0.3, root: 0.95, bell: [0.92, 0.18], note: '#C3C24A', sinks: true, layers: MUD },
  { name: 'horn-mine', w: 1.33, h: 1.4, foot: 0.5, root: 0.92, still: [[0.54, 0.55, 1, 1]], bell: [0.88, 0.32], note: '#F0644A', shade: 1.24, lit: true },
  { name: 'horn-mountain', w: 1.4, h: 1.52, foot: 0.45, root: 0.76, bell: [0.915, 0.165], note: '#D9703F' },
  { name: 'horn-cinder', w: 1.3, h: 1.35, foot: 0.32, root: 0.9, bell: [0.92, 0.18], note: '#FF8A3C', shade: 0.73 },
  { name: 'horn-heavens', w: 1.44, h: 1.38, foot: 0.52, bell: [0.93, 0.27], note: '#FFC83A', lift: 0.6, bob: 0.06 },
];

const SLOPE = Math.sin((CAMERA.pitchDeg * Math.PI) / 180);
const RISE = -SCENE.hazardY * Math.cos((CAMERA.pitchDeg * Math.PI) / 180);
const POOL = 4;
const NOTES = 14;
// The tucket (`fanfare` in audio.js) is three short notes and a long one.
const TUCKET = [0.04, 0.17, 0.3, 0.5, 0.9];
const BLOWS = 1.3;
// The one in the Marsh: how much of him is gone while the hero comes, how fast, and how soon after the tucket begins the mud has him.
// `girth` is how wide he is in the mud as he goes down, against the hollow painted for him.
const SINK = { most: 0.34, pace: 0.05, gone: 3.1, girth: [[0, 0.73], [0.2, 0.73], [0.36, 0.52], [0.6, 0.73], [0.85, 0.59], [1, 0.35]] };
// The picture is bent at so many lines across and down.
const [COLS, ROWS] = [20, 16];
// Towards the eye, which moves nothing on the screen but sets one thing before another.
const BEFORE = 0.5;

function along(steps, at) {
  const i = Math.max(1, steps.findIndex(([t]) => t >= at));
  const [[a, x], [b, y]] = [steps[i - 1], steps[i]];
  return x + ((y - x) * (at - a)) / (b - a);
}

// How much each spot of a picture moves with the player.
function give({ root = 1.3, still = [] }, u, v) {
  if (still.some(([l, t, r, b]) => u > l - 0.001 && u < r + 0.001 && v > t && v < b)) return 0;
  return Math.max(0, (root - v) / root) ** 1.25;
}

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
    this.eye = new THREE.Vector3(0, 0, 1).applyQuaternion(painted.facing);
    this.layered = new Map();
    // Those who are out now, each with a mesh and a shadow out of the pool.
    this.out = [];
    this.seed = -1;
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4);
    this.spare = Array.from({ length: POOL }, () => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, COLS, ROWS));
      mesh.frustumCulled = false;
      mesh.quaternion.copy(painted.facing);
      const plates = [0, 1].map(() => new THREE.Mesh(new THREE.PlaneGeometry(1, 1)));
      for (const plate of plates) plate.quaternion.copy(painted.facing);
      const shadow = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }));
      shadow.renderOrder = 1;
      mesh.visible = shadow.visible = plates[0].visible = plates[1].visible = false;
      scene.add(mesh, shadow, ...plates);
      return { mesh, shadow, plates };
    });
    // The dark is laid over the picture at 1000. These come after it.
    this.glow = new THREE.Mesh(flat, glow());
    this.glow.renderOrder = 1001;
    this.glow.visible = false;
    scene.add(this.glow);
    this.notes = Array.from({ length: NOTES }, () => ({ t: 1, long: 1, x: 0, y: 0, z: 0, sway: 0, size: 0, kind: 0, out: 0, high: 0, colour: new THREE.Color() }));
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

  away({ mesh, shadow, plates }) {
    mesh.visible = shadow.visible = plates[0].visible = plates[1].visible = false;
    this.spare.push({ mesh, shadow, plates });
  }

  // Layers fade out softly at their edges, unlike the figures.
  layer(name) {
    if (!this.layered.has(name)) this.layered.set(name, new THREE.MeshBasicMaterial({ map: this.painted.look(name).mat.map, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    return this.layered.get(name);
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
      const it = { ...who, ...this.spare.pop(), ...this.place(sim, p, who), index: i, blown: this.played.has(i) ? 99 : -1, sunk: this.played.has(i) && who.sinks ? 1 : 0, at: new THREE.Vector3(), lean: 0, puff: 0 };
      it.bends = this.bendsOf(who);
      it.mesh.material = this.painted.look(who.name).mat;
      it.mesh.visible = true;
      it.mesh.renderOrder = who.lit ? 1002 : 2;
      (who.layers || []).forEach((layer, k) => {
        it.plates[k].material = this.layer(layer.name);
        it.plates[k].renderOrder = layer.front ? 3 + k : 1;
        it.plates[k].visible = true;
      });
      it.shadow.visible = !!who.shade;
      it.shadow.material.opacity = 0.6;
      this.out.push(it);
    }
  }

  bendsOf(who) {
    who.bends ||= Array.from({ length: (COLS + 1) * (ROWS + 1) }, (_, i) => give(who, (i % (COLS + 1)) / COLS, Math.floor(i / (COLS + 1)) / ROWS));
    return who.bends;
  }

  // Beside the platform, with the trumpet towards it: as near as can be without covering any platform, or being covered by one, and
  // with firm ground of the right stage underfoot.
  place(sim, p, who) {
    const { foot, lift = 0 } = who;
    const [w, h] = [who.wide || who.w, who.tall || who.h];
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
          const off = (foot - 0.5) * who.w * -side * Math.SQRT1_2;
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
      return Math.abs(across(x - t.x, z - t.z)) < (w + (t.wide || t.w)) * 0.46 && high < (t.tall || t.h) + (t.lift || 0) && high > -h;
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

  // Which way it points: to the right of the screen or the left.
  sideOf(index) {
    return this.out.find((it) => it.index === index)?.side;
  }

  bell(t, to) {
    const [u, v] = t.bell;
    const k = give(t, u, v);
    return to.copy(t.at).addScaledVector(this.right, (u - 0.5) * t.w * t.side + t.lean * k).addScaledVector(this.up, ((t.base || 1) - v) * t.h + t.puff * k);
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
    }
    // He leans back for breath and into every note. Feet, props and whatever they stand on stay where they are.
    const swell = blows ? Math.min(1, t.blown / 0.12, (BLOWS - t.blown) / 0.25) : 0;
    t.lean = calm ? 0 : t.side * t.h * (0.012 * Math.sin(now * 1.7 + t.index) + swell * 0.045 * Math.sin(t.blown * 15));
    t.puff = calm ? 0 : t.h * (0.008 * Math.sin(now * 2.6 + t.index) + swell * 0.05 * Math.abs(Math.sin(t.blown * 11)));
    const bob = calm ? 0 : (t.bob || 0) * Math.sin(now * 1.5 + t.index);
    t.at.set(t.x, SCENE.hazardY + 0.02 + (t.lift || 0) + bob, t.z);
    t.mesh.position.copy(t.at);
    if (t.sinks) t.at.addScaledVector(this.up, -t.sunk * (t.h + 0.03));
    this.bend(t);
    const there = t.sunk < 1;
    t.mesh.visible = there;
    (t.layers || []).forEach((layer, k) => this.lay(t, layer, t.plates[k], now, calm, there));
    if (t.shade) {
      t.shadow.position.set(t.x + t.off, SCENE.hazardY + 0.015, t.z + t.off);
      t.shadow.scale.set(t.shade, 1, t.shade * 0.62);
    }
    // Under the mud there is nothing more to hear.
    if (!blows || t.sunk > 0.8) return;
    const due = TUCKET.filter((at) => was < at && t.blown >= at).length;
    for (let i = 0; i < due; i++) this.send(t);
  }

  bend(t) {
    const p = t.mesh.geometry.attributes.position;
    const base = t.base || 1;
    const down = t.sinks ? t.sunk * (t.h + 0.03) : 0;
    for (let i = 0; i < p.count; i++) {
      const u = (i % (COLS + 1)) / COLS;
      const v = Math.floor(i / (COLS + 1)) / ROWS;
      const k = t.bends[i];
      p.setXY(i, (u - 0.5) * t.w * t.side + t.lean * k, (base - v) * t.h + t.puff * k - down);
    }
    p.needsUpdate = true;
  }

  lay(t, layer, plate, now, calm, there) {
    plate.position.set(t.x, SCENE.hazardY + 0.02, t.z);
    if (layer.mud) {
      // The hollow is painted 144 wide, 42 to 57 down a picture of 260 by 100, and its lowest point is where he goes under.
      plate.visible = there;
      const size = along(SINK.girth, t.sunk) * (260 / 144);
      plate.scale.set(size, (size * 100) / 260, 1);
      plate.position.addScaledVector(this.right, (t.foot - 0.5) * t.w * t.side).addScaledVector(this.up, plate.scale.y * (0.57 - 0.5)).addScaledVector(this.eye, layer.front ? BEFORE : 0);
      return;
    }
    const [l, top, r, b] = layer.box;
    const laps = layer.laps && !calm ? 1 + 0.025 * Math.sin(now * 1.9 + t.index) : 1;
    plate.scale.set((r - l) * t.w * t.side * laps, (b - top) * t.h, 1);
    plate.position.addScaledVector(this.right, ((l + r) / 2 - 0.5) * t.w * t.side).addScaledVector(this.up, ((t.base || 1) - (top + b) / 2) * t.h).addScaledVector(this.eye, t.layers[0].laps ? BEFORE : 0.03);
  }

  // From just outside the bell, and before it.
  send(t) {
    const n = this.notes[this.next];
    this.next = (this.next + 1) % NOTES;
    this.bell(t, this.p).addScaledVector(this.right, 0.1 * t.side).addScaledVector(this.up, 0.09).addScaledVector(this.eye, BEFORE);
    // Outward, but more up than out, so that they clear the hero.
    const rise = [0.85, 1.2, 1.0, 0.75, 1.1][this.next % 5];
    Object.assign(n, { t: 0, long: 1.4, x: this.p.x, y: this.p.y, z: this.p.z, sway: Math.random() * 6, size: 0.17, kind: this.next % 2, out: Math.cos(rise) * 1.5 * t.side, high: Math.sin(rise) * 1.5 });
    n.colour.set(t.note);
  }

  // Outward and up in a wavy line, growing and then dwindling to nothing.
  fly(dt) {
    const counts = [0, 0];
    for (const n of this.notes) {
      if (n.t >= n.long) continue;
      n.t += dt;
      const u = Math.min(1, n.t / n.long);
      const far = 1 - (1 - u) ** 2;
      const size = n.size * Math.min(1, 0.35 + u * 4) * Math.min(1, (1 - u) * 3.5);
      this.p.set(n.x, n.y, n.z).addScaledVector(this.right, far * n.out).addScaledVector(this.up, far * n.high + 0.05 * Math.sin(n.t * 7 + n.sway));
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
