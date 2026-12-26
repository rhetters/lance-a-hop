import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DAILY } from '../data/dailies.js';
import { mulberry32 } from '../sim/rng.js';
import { put } from './field.js';
import { paint } from './hobby-horse.js';
import { crowd } from './villagers.js';

// Where friends race: no platforms, only carrots lying on the sand of a tournament track, with villagers in the stands. Nothing marks where a landing counts or is perfect.
const SHOWN = 16;
const SIZE = 1.6;
// How far from the middle the fences are, and the rows of seats behind them: from the middle, and how high.
const FENCE = 3.25;
const ROWS = [[3.78, 0.25], [4.42, 0.7], [5.06, 1.15], [5.7, 1.6]];
const SEAT = 0.94;
// The stands repeat after this much, and so many times they are set up at once. Flags stand this far apart.
const SPAN = 15;
const TIMES = 4;
const FLAGS = 5;
// The stand at the end: how far behind the line, and its rows.
const BEHIND = 3.1;
// The last ones, in a heap: across, up the field, how high, how far turned, and how large.
const HEAP = [[-0.3, 0.12, 0, 0.5, 1], [0.32, 0.16, 0, 2.7, 1], [0, -0.24, 0, 0.1, 1.05], [0.04, 0.34, 0, 3.4, 1], [-0.12, 0.06, 0.24, 2.4, 1], [0.16, 0.02, 0.27, 0.8, 1]];
// How thick a carrot is where it touches the ground.
const THICK = 0.13;
// Lines of wind that rush by, more of them the faster the horse is.
const WIND = 26;
// Seconds that a carrot takes to be eaten.
const EATEN = 0.26;

function carrotShape() {
  const rows = [[0, 0], [0.035, 0.08], [0.075, 0.22], [0.115, 0.4], [0.14, 0.52], [0.125, 0.58], [0.05, 0.61], [0, 0.61]];
  const root = paint(new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), 14), '#f07a1c');
  const lines = [[0.28, 0.092], [0.4, 0.119], [0.5, 0.139]].map(([y, r]) => paint(new THREE.TorusGeometry(r, 0.009, 4, 14).rotateX(Math.PI / 2).translate(0, y, 0), '#c4550c'));
  const leaves = Array.from({ length: 7 }, (_, i) => {
    const lean = i ? 0.55 : 0;
    const leaf = new THREE.SphereGeometry(1, 7, 5).scale(0.045, 0.2, 0.026).translate(0, 0.17, 0).rotateZ(-lean).rotateY((i / 6) * Math.PI * 2).translate(0, 0.58, 0);
    return paint(leaf, i % 2 ? '#3f9a2f' : '#5dbb3f');
  });
  // Laid on its side, with its middle where a landing is perfect.
  return mergeGeometries([root, ...lines, ...leaves].map((g) => (g.index ? g.toNonIndexed() : g))).translate(0, -0.4, 0).rotateZ(Math.PI / 2);
}

// Trodden sand. It repeats both ways.
function sand() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#e3c07f';
  g.fillRect(0, 0, 512, 512);
  const rng = mulberry32(23);
  // Whatever crosses an edge comes in again at the other side.
  const spot = (x, y, rx, ry, turn, colour) => {
    g.fillStyle = colour;
    for (const dx of [-512, 0, 512]) {
      for (const dy of [-512, 0, 512]) {
        g.beginPath();
        g.ellipse(x + dx, y + dy, rx, ry, turn, 0, Math.PI * 2);
        g.fill();
      }
    }
  };
  for (let n = 0; n < 46; n++) spot(rng.range(0, 512), rng.range(0, 512), rng.range(30, 90), rng.range(18, 46), rng.range(0, 3), n % 2 ? 'rgba(244, 217, 156, 0.2)' : 'rgba(190, 142, 78, 0.14)');
  for (let n = 0; n < 260; n++) spot(rng.range(0, 512), rng.range(0, 512), rng.range(1.5, 4), rng.range(1, 2.6), rng.range(0, 3), n % 3 ? 'rgba(150, 102, 48, 0.4)' : 'rgba(255, 238, 190, 0.6)');
  // Hoofprints.
  g.strokeStyle = 'rgba(150, 100, 46, 0.35)';
  g.lineWidth = 5;
  for (let n = 0; n < 16; n++) {
    g.beginPath();
    g.arc(rng.range(24, 488), rng.range(24, 488), 9, Math.PI * 0.85, Math.PI * 2.15);
    g.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

// Black and white, across the way.
function finishLine() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const g = c.getContext('2d');
  for (let i = 0; i < 32; i++) {
    g.fillStyle = (i + (i >> 4)) % 2 ? '#2b221a' : '#fbf3df';
    g.fillRect((i % 16) * 16, (i >> 4) * 16, 16, 16);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(2 * FENCE, 0.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map }));
}

export class Tourney {
  constructor(field) {
    this.field = field;
    field.floor = 0;
    const shape = carrotShape();
    const skin = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.06 });
    const dark = new THREE.MeshBasicMaterial({ color: '#4a2a0c', transparent: true, opacity: 0.32, depthWrite: false });
    const carrot = () => {
      const it = { mesh: new THREE.Mesh(shape, skin), shade: new THREE.Mesh(shape, dark) };
      field.scene.add(it.shade, it.mesh);
      return it;
    };
    this.carrots = Array.from({ length: SHOWN }, carrot);
    this.heap = HEAP.map(carrot);
    const right = put(new THREE.Vector3(), 1, 0, 0);
    this.level = Math.atan2(-right.z, right.x);
    this.line = finishLine();
    this.line.position.y = 0.012;
    field.scene.add(this.line);
    // Along the field, as a turn about the upright.
    this.line.rotation.y = this.level;
    const rng = mulberry32(5);
    this.cheer = 0;
    const lit = (color) => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25 });
    const cloth = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    this.wood = { plank: lit('#b57a42'), dark: lit('#7d4c25'), red: lit('#c43a26'), cream: lit('#f3e6c4'), scarlet: cloth('#d23a24'), gold: cloth('#f2b632') };
    const pennant = new THREE.Shape([[0, 0], [0.85, -0.22], [0, -0.46]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.pennant = new THREE.ShapeGeometry(pennant);
    this.flags = [];
    this.sides = this.stands(rng);
    this.end = this.lastStand(rng);
    this.wind = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.07, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fffbe8', transparent: true, opacity: 0.75, depthWrite: false, fog: false }), WIND);
    this.wind.frustumCulled = false;
    this.wind.renderOrder = 4;
    this.blown = 0;
    this.m = new THREE.Matrix4();
    this.turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.level);
    field.scene.add(this.wind);
    // The carrots eaten, and when.
    this.eaten = new Map();
    this.time = 0;
  }

  // Something made with its length across the screen, `x` over, `y` up and `d` along.
  box(group, w, h, long, x, y, d, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, long), material);
    mesh.rotation.y = this.level;
    put(mesh.position, x, y, d);
    group.add(mesh);
    return mesh;
  }

  // A pennant on a pole, turned to the eye. It blows to the side that `way` says.
  flag(group, x, d, tall, way, i) {
    const pole = this.box(group, 0.07, tall, 0.07, x, tall / 2, d, this.wood.dark);
    const cloth = new THREE.Mesh(this.pennant, i % 2 ? this.wood.gold : this.wood.scarlet);
    cloth.position.copy(pole.position).setY(tall - 0.08);
    cloth.quaternion.copy(this.field.facing);
    group.add(cloth);
    this.flags.push({ cloth, way, i });
  }

  // Sand, a fence in red and cream and rows of villagers on either side, moved ahead as the riders go.
  stands(rng) {
    const group = new THREE.Group();
    const long = SPAN * TIMES;
    const dirt = sand();
    dirt.repeat.set(1, long / (2 * FENCE));
    const track = new THREE.Mesh(new THREE.PlaneGeometry(2 * FENCE, long).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dirt }));
    track.rotation.y = this.level;
    track.position.y = 0.006;
    group.add(track);
    const { plank, dark, red, cream } = this.wood;
    const seats = [];
    for (const side of [-1, 1]) {
      for (let k = 0; k < long; k++) this.box(group, 0.26, 0.5, 1, side * FENCE, 0.25, k - long / 2 + 0.5, k % 2 ? red : cream);
      this.box(group, 0.08, 0.3, long, side * (FENCE - 0.16), 0.15, 0, dark);
      ROWS.forEach(([x, high], row) => {
        this.box(group, 0.64, high, long, side * x, high / 2, 0, row % 2 ? dark : plank);
        for (let d = 0; d < SPAN - 0.4; d += SEAT) {
          const [dx, dd] = [rng.range(-0.08, 0.08), rng.range(-0.1, 0.1) + (row % 2) * SEAT / 2];
          for (let n = 0; n < TIMES; n++) seats.push([side * (x + dx), high, d + dd + n * SPAN - long / 2]);
        }
      });
      for (let d = 0; d < long; d += FLAGS) this.flag(group, side * (FENCE - 0.12), d - long / 2, 1.7, side, d / FLAGS);
    }
    this.crowds = [this.seat(group, seats, rng)];
    this.field.scene.add(group);
    return group;
  }

  // Behind the line they sit across the way.
  lastStand(rng) {
    const group = new THREE.Group();
    const { plank, dark, red, cream } = this.wood;
    const seats = [];
    for (let k = 0; k < 13; k++) this.box(group, 0.5, 0.62, 0.16, (k - 6) * 0.5, 0.31, BEHIND, k % 2 ? red : cream);
    this.box(group, 2 * FENCE, 0.09, 0.26, 0, 0.66, BEHIND, dark);
    for (let row = 0; row < 15; row++) {
      const high = 0.35 + row * 0.42;
      const d = BEHIND + 0.55 + row * 0.7;
      this.box(group, 2 * FENCE, high, 0.7, 0, high / 2, d, row % 2 ? dark : plank);
      for (let x = -FENCE + 0.4 + (row % 2) * SEAT / 2; x < FENCE - 0.2; x += SEAT) seats.push([x + rng.range(-0.06, 0.06), high, d]);
    }
    for (const side of [-1, 1]) this.flag(group, side * 1.9, BEHIND - 0.1, 2.2, side, side + 1);
    this.crowds.push(this.seat(group, seats, rng));
    this.field.scene.add(group);
    return group;
  }

  seat(group, seats, rng) {
    const at = seats.map(([x, y, d]) => put(new THREE.Vector3(), x, y, d).toArray());
    const { mesh, uniforms } = crowd(at, this.field.facing, rng);
    group.add(mesh);
    return uniforms;
  }

  sinceEaten(i) {
    return this.eaten.has(i) ? this.time - this.eaten.get(i) : 0;
  }

  // How far up the field something is.
  far = ({ x, z }) => (x - z) * Math.SQRT1_2;

  lay(run) {
    this.eaten.clear();
    this.cheer = 0;
    const end = run.list[DAILY.last];
    const d = this.far(end);
    put(this.line.position, 0, 0.012, d);
    put(this.end.position, 0, 0, d);
  }

  // The crowd likes a perfect landing, and the end most of all.
  hail(much) {
    this.cheer = Math.max(this.cheer, much);
  }

  eat(i) {
    if (!this.eaten.has(i)) this.eaten.set(i, this.time);
  }

  // Down past the rider on both sides, from ahead to behind.
  blow(run, dt) {
    const fast = this.field.still() || run.over ? 0 : Math.max(0, run.speed - 1.3);
    this.blown += dt * (9 + 7 * fast);
    const n = Math.min(WIND, Math.ceil(fast * 9));
    const { v } = this.field;
    const size = new THREE.Vector3(1, 1, 1 + Math.min(4, fast));
    for (let i = 0; i < WIND; i++) {
      const x = (i % 2 ? 1 : -1) * (0.7 + ((i * 0.618) % 1) * 2.3);
      const d = 16 - ((this.blown + i * 7.3) % 26);
      put(v, x, i < n ? 0.5 : -20, this.far(run.pos) + d);
      this.wind.setMatrixAt(i, this.m.compose(v, this.turned, size));
    }
    this.wind.instanceMatrix.needsUpdate = true;
    this.wind.visible = n > 0;
  }

  // `own` is whether the run is the player's. A friend's carrots are gone up to where the friend is.
  update(run, dt, now, own) {
    this.time += dt;
    this.blow(run, dt);
    put(this.sides.position, 0, 0, SPAN * Math.round((this.far(run.pos) + 1) / SPAN));
    this.cheer *= Math.exp(-dt * 1.1);
    const still = this.field.still();
    for (const it of this.crowds) {
      if (!still) it.uTime.value = this.time % 3600;
      it.uCheer.value = still ? 0 : this.cheer;
    }
    for (const { cloth, way, i } of this.flags) {
      const blow = still ? 0 : Math.sin(now * 5 + i * 1.7);
      cloth.scale.set(way * (0.94 + 0.08 * blow), 1 + 0.07 * blow, 1);
    }
    const first = Math.max(0, run.cur - 5);
    this.carrots.forEach((it, k) => {
      const p = run.list[first + k];
      const since = own ? this.sinceEaten(p?.index) : p?.index <= run.cur ? EATEN : 0;
      const shown = !!p && p.index > 0 && p.index < DAILY.last && since < EATEN;
      const nods = shown && p.index === run.cur + 1 && !this.field.still() ? now : null;
      this.place(it, shown, p, 0, SIZE, 0.55 * Math.sin(p?.index * 2.3), since, nods);
    });
    const end = run.list[DAILY.last];
    const near = end.index < first + SHOWN;
    this.line.visible = near;
    const since = own ? this.sinceEaten(DAILY.last) : 0;
    this.heap.forEach((it, i) => {
      const [x, d, high, turn, size] = HEAP[i];
      const at = put(this.field.v, x, 0, d);
      this.place(it, near && since < EATEN, { x: end.x + at.x, z: end.z + at.z }, high, size * SIZE, turn, since, null);
    });
  }

  // On its side on the ground. The next one rocks a little, and one that is eaten jumps up and is gone.
  place({ mesh, shade }, shown, at, high, size, turn, since, nods) {
    mesh.visible = shown;
    shade.visible = shown && !high && !since;
    if (!shown) return;
    const u = since / EATEN;
    const nod = nods === null ? 0 : Math.max(0, Math.sin(nods * 5));
    mesh.position.set(at.x, (THICK + high) * size + 0.9 * u + 0.07 * nod, at.z);
    mesh.rotation.set(0, this.level + turn + u * 5, 0.1 * nod);
    mesh.scale.setScalar(Math.max(0.001, size * (1 - u * u)));
    shade.position.set(at.x + 0.05, 0.02, at.z + 0.05);
    shade.rotation.y = mesh.rotation.y;
    shade.scale.set(size * 1.06, 0.001, size * 1.12);
  }
}
