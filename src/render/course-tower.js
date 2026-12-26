import * as THREE from 'three';
import { COURSE, DAILY } from '../data/dailies.js';
import { AXES } from '../sim/generation.js';
import { put } from './field.js';
import { paintedPlatform, texture } from './painted.js';

// The Tower: the hero stays in one place, facing left, while the tower turns and sinks to bring the next step round.
// The rules know only a straight line. Here it is wound about the wall.
const RING = 4.3;
const WALL = 3.55;
// How far to the right of the middle the hero stands, as an angle about the tower.
const LEAN = 0.42;
// The wall repeats after two rows of this height, the second a mirror of the first.
const ROW = 3.1;
const ROWS = 15;
const SIDES = 4;
// The wall reaches this far up from where the hero is, and `PERIODS` times its pattern later it stops: that is the top.
const TOP = 20.4;
const PERIODS = 1;
const SHOWN = 15;
// How much smaller the land looks for each step of height, and how much wider it is laid to make up for it.
const AWAY = 0.05;
const WIDE = 3;

function wallGeometry() {
  const each = 12;
  const around = SIDES * each;
  const pos = [];
  const uv = [];
  const normal = [];
  const index = [];
  for (let j = 0; j <= ROWS; j++) {
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      // Back and forth over the stretch of the sheet that has nothing but stones.
      const u = Math.abs(((i / each + 1) % 2) - 1);
      pos.push(Math.cos(a) * WALL, TOP - j * ROW, Math.sin(a) * WALL);
      normal.push(Math.cos(a), 0, Math.sin(a));
      uv.push(0.505 + 0.49 * u, j % 2 ? 0.34 : 0.84);
      if (i === around || j === ROWS) continue;
      const k = j * (around + 1) + i;
      index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

function windowTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d');
  const arch = (w, h, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(32 - w, 124);
    g.lineTo(32 - w, 124 - h + w);
    g.arc(32, 124 - h + w, w, Math.PI, 0);
    g.lineTo(32 + w, 124);
    g.fill();
  };
  arch(28, 118, '#4a4038');
  arch(25, 114, '#b9b0a2');
  arch(17, 100, '#2a2018');
  const glow = g.createLinearGradient(0, 30, 0, 124);
  glow.addColorStop(0, '#7a3c12');
  glow.addColorStop(1, '#ffc65a');
  arch(14, 96, glow);
  g.fillStyle = '#4a4038';
  g.fillRect(30, 28, 4, 96);
  g.fillRect(18, 74, 28, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Tower {
  constructor(field) {
    this.field = field;
    const { scene } = field;
    // The tower's own turn and height. Its middle is the middle of the world.
    this.group = new THREE.Group();
    const stone = texture('wall-walk');
    this.wall = new THREE.Mesh(wallGeometry(), new THREE.MeshLambertMaterial({ map: stone, emissive: '#ffffff', emissiveMap: stone, emissiveIntensity: 0.3, side: THREE.DoubleSide }));
    this.group.add(this.wall);
    this.crown(stone);
    scene.add(this.group);
    this.windows = new THREE.Group();
    this.group.add(this.windows);
    const { geometry, material } = paintedPlatform(3, 'crenDrum');
    this.steps = Array.from({ length: SHOWN }, () => {
      const mesh = new THREE.Mesh(geometry, material);
      this.group.add(mesh);
      return mesh;
    });
    this.hero = this.point(new THREE.Vector3(), LEAN, RING);
    this.still = this.point(new THREE.Vector3(), 0, RING).setY(1.1);
    this.view = null;
    this.places = new WeakMap();
    this.clouds = [];
  }

  // The floor up at the top, and the battlements about its edge.
  crown(stone) {
    const floor = new THREE.CircleGeometry(WALL, 48).rotateX(-Math.PI / 2);
    const uv = floor.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.4 + 0.05, uv.getY(i) * 0.8 + 0.1);
    const lid = new THREE.Mesh(floor, new THREE.MeshBasicMaterial({ map: stone }));
    lid.position.y = TOP - 0.05;
    const merlon = new THREE.BoxGeometry(0.95, 0.85, 0.42);
    const at = merlon.attributes.uv;
    for (let i = 0; i < at.count; i++) at.setXY(i, 0.55 + at.getX(i) * 0.16, 0.6 + at.getY(i) * 0.2);
    this.wall.add(lid);
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(merlon, this.wall.material);
      const a = (i / 14) * Math.PI * 2;
      mesh.position.set(Math.cos(a) * (WALL - 0.16), TOP + 0.38, Math.sin(a) * (WALL - 0.16));
      mesh.rotation.y = Math.PI / 2 - a;
      this.wall.add(mesh);
    }
  }

  // Round from the side towards the eye, to the right.
  point(out, a, r) {
    return put(out, Math.sin(a) * r, 0, -Math.cos(a) * r);
  }

  lay(run, rng) {
    const { field } = this;
    this.axis = run.list[0].axis;
    const land = field.grass.material.clone();
    land.map = land.map.clone();
    land.map.repeat.set(WIDE, WIDE);
    field.grass.material = land;
    // Only a little haze, so that the land can still be told far below.
    field.scene.fog.far += 60;
    const glass = new THREE.MeshBasicMaterial({ map: windowTexture(), transparent: true });
    const pane = new THREE.PlaneGeometry(0.75, 1.5);
    for (let i = 3; i < DAILY.last; i += 3) {
      const s = this.along(run.list[i]);
      const a = -(s + rng.range(1.2, 1.9)) / RING;
      const mesh = new THREE.Mesh(pane, glass);
      this.point(mesh.position, a, WALL + 0.03).setY(i * COURSE.tower.rise + 1.6);
      mesh.lookAt(this.point(new THREE.Vector3(), a, WALL + 3).setY(mesh.position.y));
      this.windows.add(mesh);
    }
    for (let i = 0; i < 9; i++) {
      const it = field.stand(rng.chance(0.5) ? 'h-cloud' : 'h-cloud2', 0, 0, rng.range(2.4, 4.2), null);
      this.clouds.push({ mesh: it.mesh, x: rng.range(-7, 7), y: rng.range(-12, 12), v: rng.range(0.05, 0.16) });
    }
  }

  along(at) {
    const { x, z } = AXES[this.axis];
    return at.x * x + at.z * z;
  }

  // How high the steps are at a spot along the line: level on each, and even between two.
  height(run, s) {
    let i = run.cur;
    while (i > 0 && s < this.along(run.list[i])) i -= 1;
    while (i < DAILY.last && s > this.along(run.list[i + 1])) i += 1;
    const [a, b] = [run.list[i], run.list[Math.min(DAILY.last, i + 1)]];
    const from = this.along(a) + a.r;
    const to = this.along(b) - b.r;
    const u = a === b ? 0 : Math.min(1, Math.max(0, (s - from) / Math.max(0.01, to - from)));
    return (i + u * u * (3 - 2 * u)) * COURSE.tower.rise;
  }

  // Moves `at` to where the hero always is, and gives the run as it looks from there.
  see(run, at) {
    const s = this.along(at);
    if (run.mode !== 'falling') this.level = this.height(run, s);
    this.turn = s;
    at.set(this.hero.x, at.y, this.hero.z);
    if (this.view?.run !== run) {
      const face = put(new THREE.Vector3(), -Math.cos(LEAN), 0, -Math.sin(LEAN));
      this.view = Object.create(run, { run: { value: run }, facing: { value: face }, fall: { get: () => run.fall && { ...run.fall, face, head: face } } });
    }
    return this.view;
  }

  // A friend, or the hero while a friend is looked at: where they are on the steps, seen from the one the tower turns for.
  // `i` sets them a little apart.
  place(run, at, i) {
    const s = this.along(at);
    const a = LEAN + (this.turn - s) / RING;
    const high = this.height(run, s) - this.level;
    this.point(at, a, RING + [0, 0.42, -0.4, 0.75][i]).setY(at.y + high);
    let view = this.places.get(run);
    if (!view) {
      const face = new THREE.Vector3();
      view = Object.create(run, { facing: { value: face }, fall: { get: () => run.fall && { ...run.fall, face, head: face } } });
      this.places.set(run, view);
    }
    put(view.facing, -Math.cos(a), 0, -Math.sin(a));
    return view;
  }

  update(run, dt, now) {
    const { group } = this;
    group.position.y = -this.level;
    group.rotation.y = LEAN + this.turn / RING;
    const period = ROW * 2;
    this.wall.position.y = Math.min(PERIODS, Math.floor(this.level / period)) * period;
    const first = Math.max(0, run.cur - 6);
    this.steps.forEach((mesh, k) => {
      const step = run.list[first + k];
      mesh.visible = !!step;
      if (!step) return;
      this.point(mesh.position, -this.along(step) / RING, RING).setY(step.index * COURSE.tower.rise);
      mesh.scale.set(step.r, 0.42, step.r);
    });
    // The land falls away below, and all that is on it looks smaller and smaller.
    this.field.floor = -1.2 - this.level;
    this.field.grass.scale.setScalar(WIDE / (1 + this.level * AWAY));
    for (const c of this.clouds) {
      if (!this.field.still()) c.x += c.v * dt;
      if (c.x > 8) c.x = -8;
      const y = ((((c.y - this.level * 0.8) % 24) + 36) % 24) - 12;
      put(c.mesh.position, c.x, y, 12);
      c.mesh.visible = this.level > 3;
    }
  }
}
