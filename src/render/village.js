import * as THREE from 'three';
import { SCENE } from '../config.js';
import { Kit, box, cyl, cone, blob, drum, ring, shade } from './kit.js';
import { mulberry32 } from '../sim/rng.js';
import { BUILDINGS, TIERS } from '../heroes.js';

// The village sits well away from any run path (runs only travel +x and -z).
export const VILLAGE_ORIGIN = new THREE.Vector3(-600, 0, 600);

const B = SCENE.hazardY - 0.2;
const LIME = '#EDE3CC';
const TIMBER = '#6B4A2F';
const THATCH = '#C9A45C';
const STONE = '#BDB6A8';
const SLATE = '#5C6670';
const TILE = '#9B5A43';
const GOLD = '#D9A93A';
const GREEN = '#6E9A4E';

const PLOTS = {
  tower: [-2.9, -1.6],
  bower: [2.6, 2.4],
  tiltyard: [3.3, -1.2],
  smithy: [-1.2, 3.4],
  stables: [-3.4, 1.9],
  keep: [0.6, -3.5],
  roundTable: [-2.6, -3.9],
};

const COTTAGES = [
  [1.6, 1.2], [-1.6, 1.0], [1.2, -1.9], [-0.2, 2.2], [2.3, 0.2], [-2.0, -0.4],
  [4.6, 0.9], [-4.5, -0.2], [0.8, 4.4], [-4.4, 3.6], [4.2, -3.0], [2.6, -4.4],
];

const TREES = [[5.3, 2.9], [-5.2, -2.6], [3.6, 4.6], [-1.1, -5.3], [5.4, -1.6], [-5.6, 1.1], [-3.4, 5.0]];

function roofGable(k, w, d, h, y, color) {
  k.add(box(w * 0.74, w * 0.74, d + 0.12), color, { y: y + h * 0.05, rz: Math.PI / 4, vary: 0.04 });
}

function cottage(k, variant) {
  const walls = variant % 2 ? LIME : '#E2CFA8';
  k.add(box(0.8, 0.5, 0.6), walls, { y: 0.25 });
  for (const x of [-0.39, 0.39]) k.add(box(0.04, 0.5, 0.62), TIMBER, { x, y: 0.25 });
  roofGable(k, 0.86, 0.6, 0.34, 0.5, variant % 3 ? THATCH : TILE);
  k.add(box(0.02, 0.24, 0.16), '#3A2A22', { x: 0.4, y: 0.12 });
  if (variant % 2) k.add(box(0.12, 0.3, 0.12), STONE, { x: -0.2, y: 0.75, z: 0.12 });
}

function tree(k, rng) {
  k.add(cyl(0.06, 0.08, 0.5, 6), TIMBER, { y: 0.25 });
  k.add(blob(0.36, 1), GREEN, { y: 0.66, vary: 0.08 });
  k.add(blob(0.26, 1), shade(GREEN, 1.12), { y: 0.95, x: rng.range(-0.08, 0.08), vary: 0.08 });
}

const HALLS = [
  (k) => {
    k.add(box(1.2, 0.55, 0.9), '#B58A4B', { y: 0.28 });
    roofGable(k, 1.26, 0.9, 0.5, 0.56, THATCH);
    k.add(box(0.02, 0.3, 0.2), '#3A2A22', { x: 0.61, y: 0.15 });
  },
  (k) => {
    k.add(box(1.6, 0.75, 1.1), LIME, { y: 0.38 });
    for (const x of [-0.79, -0.27, 0.27, 0.79]) k.add(box(0.05, 0.75, 1.12), TIMBER, { x, y: 0.38 });
    roofGable(k, 1.68, 1.1, 0.6, 0.76, THATCH);
    k.add(box(0.16, 0.5, 0.16), STONE, { x: -0.5, y: 1.1, z: 0.25 });
    k.add(box(0.02, 0.38, 0.26), '#3A2A22', { x: 0.81, y: 0.19 });
  },
  (k) => {
    k.add(box(1.7, 0.85, 1.2), LIME, { y: 0.43 });
    for (const x of [-0.84, 0, 0.84]) k.add(box(0.05, 0.85, 1.22), TIMBER, { x, y: 0.43 });
    roofGable(k, 1.78, 1.2, 0.62, 0.86, TILE);
    k.add(cyl(0.34, 0.36, 1.7, 12), STONE, { x: -0.95, z: -0.5, y: 0.85 });
    k.add(cone(0.42, 0.7, 12), TILE, { x: -0.95, z: -0.5, y: 2.05 });
    k.add(box(0.02, 0.42, 0.3), '#3A2A22', { x: 0.86, y: 0.21 });
  },
  (k) => {
    k.add(box(2.0, 1.0, 1.4), STONE, { y: 0.5, vary: 0.05 });
    for (let x = -0.9; x <= 0.91; x += 0.3) k.add(box(0.16, 0.14, 1.42), shade(STONE, 1.06), { x, y: 1.07 });
    roofGable(k, 1.6, 1.3, 0.55, 1.1, SLATE);
    for (const z of [-0.75, 0.75]) {
      k.add(cyl(0.34, 0.36, 2.0, 12), STONE, { x: -1.05, z, y: 1.0 });
      k.add(cone(0.42, 0.75, 12), SLATE, { x: -1.05, z, y: 2.38 });
    }
    k.add(box(0.02, 0.5, 0.36), '#3A2A22', { x: 1.01, y: 0.25 });
  },
  (k) => {
    k.add(box(1.7, 1.7, 1.7), STONE, { y: 0.85, vary: 0.05 });
    for (let i = 0; i < 8; i++) {
      const t = -0.75 + i * 0.215;
      k.add(box(0.14, 0.18, 0.14), shade(STONE, 1.05), { x: t, z: 0.8, y: 1.79 });
      k.add(box(0.14, 0.18, 0.14), shade(STONE, 1.05), { x: t, z: -0.8, y: 1.79 });
      k.add(box(0.14, 0.18, 0.14), shade(STONE, 1.05), { x: 0.8, z: t, y: 1.79 });
      k.add(box(0.14, 0.18, 0.14), shade(STONE, 1.05), { x: -0.8, z: t, y: 1.79 });
    }
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      k.add(cyl(0.32, 0.34, 2.3, 12), STONE, { x: x * 0.95, z: z * 0.95, y: 1.15 });
      k.add(cone(0.4, 0.8, 12), '#3F6FA8', { x: x * 0.95, z: z * 0.95, y: 2.7 });
    }
    k.add(box(0.02, 0.7, 0.44), '#3A2A22', { x: 0.86, y: 0.35 });
    k.add(box(0.03, 0.08, 0.5), GOLD, { x: 0.87, y: 0.74 });
  },
];

const BUILD = {
  tower(k) {
    k.add(cyl(0.38, 0.44, 1.7, 12), STONE, { y: 0.85, vary: 0.05 });
    for (let y = 0.4; y < 1.7; y += 0.42) k.add(ring(0.4, 0.45, y, 0.03, 12), shade(STONE, 0.86));
    k.add(cone(0.5, 0.95, 12), '#2F4A6E', { y: 2.17 });
    k.add(blob(0.06, 0), GOLD, { y: 2.68 });
    k.add(box(0.02, 0.2, 0.12), '#F0D58A', { x: 0.42, y: 1.2 });
  },
  bower(k) {
    for (const z of [-0.45, 0.45]) {
      k.add(cyl(0.03, 0.03, 0.8, 5), TIMBER, { y: 0.4, z, x: -0.25 });
      k.add(cyl(0.03, 0.03, 0.8, 5), TIMBER, { y: 0.4, z, x: 0.25 });
      k.add(blob(0.26, 1), shade(GREEN, 0.9), { y: 0.3, z: z * 1.5, vary: 0.08 });
    }
    k.add(box(0.6, 0.06, 1.0), TIMBER, { y: 0.82 });
    for (let i = 0; i < 9; i++) k.add(blob(0.06, 0), i % 3 ? '#C9566B' : '#F1ECE2', { x: -0.25 + (i % 3) * 0.25, z: -0.4 + Math.floor(i / 3) * 0.4, y: 0.9 });
  },
  tiltyard(k) {
    k.add(box(2.0, 0.06, 0.06), '#F1ECE2', { y: 0.32 });
    for (let x = -0.9; x <= 0.91; x += 0.36) k.add(box(0.18, 0.06, 0.065), '#C23B2A', { x: x + 0.09, y: 0.32 });
    for (let x = -1; x <= 1.01; x += 0.5) k.add(box(0.05, 0.36, 0.05), TIMBER, { x, y: 0.18 });
    k.add(box(0.5, 0.36, 0.4), TIMBER, { x: 0.2, z: -0.6, y: 0.18 });
    k.add(box(0.56, 0.05, 0.46), '#3F6FA8', { x: 0.2, z: -0.6, y: 0.62 });
    for (const x of [-0.04, 0.44]) k.add(cyl(0.02, 0.02, 0.26, 4), TIMBER, { x, z: -0.6, y: 0.49 });
  },
  smithy(k) {
    k.add(box(0.9, 0.55, 0.7), STONE, { y: 0.28, vary: 0.05 });
    roofGable(k, 0.96, 0.7, 0.32, 0.56, SLATE);
    k.add(box(0.2, 0.7, 0.2), shade(STONE, 0.9), { x: -0.3, y: 0.9 });
    k.add(box(0.22, 0.12, 0.1), '#3B3A3A', { x: 0.62, y: 0.22 });
    k.add(box(0.1, 0.12, 0.08), '#3B3A3A', { x: 0.62, y: 0.1 });
  },
  stables(k) {
    k.add(box(1.5, 0.55, 0.75), '#A9794A', { y: 0.28 });
    for (let x = -0.6; x <= 0.61; x += 0.4) k.add(box(0.03, 0.3, 0.2), '#3A2A22', { x, y: 0.15, z: 0.38 });
    roofGable(k, 1.0, 1.56, 0.3, 0.56, THATCH);
    k.add(cyl(0.16, 0.16, 0.22, 10), THATCH, { x: 0.95, y: 0.11, rx: Math.PI / 2 });
  },
  keep(k) {
    k.add(box(1.0, 2.1, 1.0), '#7E7468', { y: 1.05, vary: 0.05 });
    for (const [x, z] of [[0.45, 0.45], [0.45, -0.45], [-0.45, 0.45], [-0.45, -0.45], [0, 0.45], [0.45, 0]]) k.add(box(0.16, 0.2, 0.16), '#7E7468', { x, z, y: 2.2 });
    k.add(box(0.03, 0.7, 0.36), '#6E1F24', { x: 0.52, y: 1.4 });
    k.add(box(0.02, 0.36, 0.24), '#3A2A22', { x: 0.51, y: 0.18 });
  },
  roundTable(k) {
    k.add(drum(1.0, 0.9, 0, 0.04, 20), LIME);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.add(box(0.05, 0.9, 0.06), TIMBER, { x: Math.cos(a), z: Math.sin(a), y: 0.45, ry: -a });
    }
    k.add(cone(1.2, 0.9, 20), GOLD, { y: 1.35 });
    k.add(blob(0.08, 0), '#C23B2A', { y: 1.84 });
  },
};

function stake(k) {
  for (const [x, z] of [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) k.add(box(0.04, 0.16, 0.04), TIMBER, { x, z, y: 0.08 });
  k.add(box(0.9, 0.008, 0.012), '#E9DCC0', { y: 0.13, z: 0.45 });
  k.add(box(0.9, 0.008, 0.012), '#E9DCC0', { y: 0.13, z: -0.45 });
  k.add(box(0.012, 0.008, 0.9), '#E9DCC0', { y: 0.13, x: 0.45 });
  k.add(box(0.012, 0.008, 0.9), '#E9DCC0', { y: 0.13, x: -0.45 });
}

function easeOutBack(t, s = 1.7) {
  const u = t - 1;
  return 1 + u * u * ((s + 1) * u + s);
}

export class Village {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.position.copy(VILLAGE_ORIGIN);
    scene.add(this.group);
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.92 });
    const g = new Kit(mulberry32(77));
    g.add(drum(6.4, 0, B, 0.18, 40), '#7FA85E', { vary: 0.03 });
    g.add(ring(1.2, 1.9, 0.0, 0.012, 32), '#D8C79A');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      g.add(box(2.6, 0.012, 0.36), '#D8C79A', { x: Math.cos(a) * 3.1, z: Math.sin(a) * 3.1, y: 0.004, ry: -a });
    }
    this.group.add(new THREE.Mesh(g.build(), this.mat));
    const tk = new Kit(mulberry32(3));
    this.trees = TREES.map(([x, z], i) => {
      const k = new Kit(mulberry32(100 + i));
      tree(k, tk.rng);
      const m = new THREE.Mesh(k.build(), this.mat);
      m.position.set(x, 0, z);
      m.scale.setScalar(1 + (i % 3) * 0.15);
      this.group.add(m);
      return m;
    });
    this.plots = {};
    for (const b of BUILDINGS) {
      const slot = { mesh: new THREE.Mesh(undefined, this.mat), built: null, bornT: 10 };
      const [x, z] = PLOTS[b.id];
      slot.mesh.position.set(x, 0, z);
      slot.mesh.rotation.y = Math.atan2(x, z) + Math.PI / 2;
      this.group.add(slot.mesh);
      this.plots[b.id] = slot;
    }
    this.hall = { mesh: new THREE.Mesh(undefined, this.mat), tier: -1, bornT: 10 };
    this.hall.mesh.rotation.y = 0.35;
    this.group.add(this.hall.mesh);
    this.cottages = COTTAGES.map(([x, z], i) => {
      const k = new Kit(mulberry32(200 + i));
      cottage(k, i);
      const m = new THREE.Mesh(k.build(), this.mat);
      m.position.set(x, 0, z);
      m.rotation.y = Math.atan2(x, z) + Math.PI / 2;
      m.visible = false;
      m.userData.bornT = 10;
      this.group.add(m);
      return m;
    });
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.22, 0, 0, -0.11, 0.45], 3));
    fg.computeVertexNormals();
    this.flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: '#C23B2A', side: THREE.DoubleSide, roughness: 1 }));
    this.flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.9, 5), new THREE.MeshStandardMaterial({ color: TIMBER }));
    this.flagPole.add(this.flag);
    this.flag.position.y = 0.44;
    this.group.add(this.flagPole);
    this.plaza = new THREE.Vector3(0.9, 0, 1.6).add(VILLAGE_ORIGIN);
    this.center = new THREE.Vector3(0, 0, 0.3).add(VILLAGE_ORIGIN);
  }

  sync(save, celebrate = false) {
    if (this.hall.tier !== save.tier) {
      const k = new Kit(mulberry32(300 + save.tier));
      HALLS[save.tier](k);
      if (this.hall.mesh.geometry) this.hall.mesh.geometry.dispose();
      this.hall.mesh.geometry = k.build();
      this.hall.bornT = celebrate && this.hall.tier >= 0 ? 0 : 10;
      this.hall.tier = save.tier;
      const tops = [1.3, 1.6, 2.5, 2.8, 3.1];
      this.flagPole.position.set(-0.2, tops[save.tier], 0);
      this.flagPole.visible = save.tier >= 1;
    }
    for (const b of BUILDINGS) {
      const slot = this.plots[b.id];
      const built = save.built.includes(b.id);
      if (slot.built === built) continue;
      const k = new Kit(mulberry32(400 + b.tier));
      if (built) BUILD[b.id](k);
      else stake(k);
      if (slot.mesh.geometry) slot.mesh.geometry.dispose();
      slot.mesh.geometry = k.build();
      slot.bornT = celebrate && built && slot.built === false ? 0 : 10;
      slot.built = built;
      slot.mesh.visible = built || save.tier >= b.tier;
    }
    for (const b of BUILDINGS) {
      if (!this.plots[b.id].built) this.plots[b.id].mesh.visible = save.tier >= b.tier;
    }
    const count = TIERS[save.tier].cottages;
    this.cottages.forEach((m, i) => {
      const on = i < count;
      if (on && !m.visible) m.userData.bornT = celebrate ? -i * 0.08 : 10;
      m.visible = on;
    });
  }

  update(dt, now) {
    const pop = (mesh, t) => {
      if (t >= 1) {
        mesh.position.y = 0;
        mesh.scale.setScalar(mesh.userData.base || 1);
        return;
      }
      const u = Math.max(0, t);
      mesh.position.y = -0.6 * (1 - Math.min(1, u * 2));
      mesh.scale.set(1, Math.max(0.01, easeOutBack(Math.min(1, u))), 1);
    };
    this.hall.bornT += dt;
    pop(this.hall.mesh, this.hall.bornT / 0.7);
    for (const id of Object.keys(this.plots)) {
      const s = this.plots[id];
      s.bornT += dt;
      pop(s.mesh, s.bornT / 0.7);
    }
    for (const m of this.cottages) {
      m.userData.bornT += dt;
      pop(m, m.userData.bornT / 0.5);
    }
    this.trees.forEach((t, i) => {
      t.rotation.z = 0.035 * Math.sin(now * 1.3 + i * 0.9) + 0.015 * Math.sin(now * 3.1 + i);
      t.rotation.x = 0.02 * Math.sin(now * 1.1 + i * 1.7);
    });
    this.flag.rotation.y = 0.5 * Math.sin(now * 5.5) + 0.25 * Math.sin(now * 1.7);
  }

  setVisible(on) {
    this.group.visible = on;
  }
}
