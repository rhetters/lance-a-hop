import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SCENE } from '../config.js';
import { mulberry32, hash2 } from '../sim/rng.js';
import { art } from '../ui/art.js';
import { Ground, across, onward } from './ground.js';

// The stages that have been painted: ground, platforms and standing scenery.
// Footprints and landing height are the same as every other platform.
export const PAINTED = 2;
const BOTTOM = SCENE.hazardY - 0.4;
const SHEETS = {
  hayDrum: 'wood-barrel', barrier: 'wood-banded', shieldStand: 'wood-stump',
  millstone: 'river-stone', logRound: 'river-log', wheelHub: 'river-deck',
};
// One larger piece by each platform, picked by odds, and small ones scattered round it.
const ON_GRASS = {
  main: [
    { name: 'd-hut', w: 1.7, far: 4.2, odds: 0.2 },
    { name: 'd-fence', w: 1.5, far: 3.9, odds: 0.45 },
    { name: 'd-rock', w: 0.95, far: 3.1, odds: 0.72 },
    { name: 'd-daisy2', w: 0.42, far: 2.3, odds: 1 },
  ],
  small: ['d-daisy', 'd-daisy2', 'd-daisy', 'd-rock'],
  size: { 'd-rock': [0.42, 0.42] },
  usual: [0.3, 0.46],
};
const ON_WATER = {
  main: [
    { name: 'w-boat', w: 2.5, far: 4.3, odds: 0.2 },
    { name: 'w-reeds', w: 1.45, far: 3.5, odds: 0.46 },
    { name: 'w-rock', w: 1.7, far: 3.4, odds: 0.72 },
    { name: 'w-pads', w: 1.5, far: 3, odds: 1 },
  ],
  small: ['w-pads', 'w-reeds2', 'w-duck'],
  skip: { 'w-duck': 0.5, 'w-reeds2': 0.3 },
  size: { 'w-reeds2': [0.7, 0.95], 'w-duck': [0.72, 0.84] },
  usual: [0.75, 1.1],
};
const AFLOAT = { 'w-boat': 1, 'w-duck': 1.6, 'w-pads': 0.4 };
const ALONG_BANK = ['d-tuft', 'w-reeds', 'd-tuft', 'w-reeds2', 'd-tuft', 'w-rock'];
const POOL = 64;
const RINGS = 20;

const loader = new THREE.TextureLoader();

function texture(name) {
  const t = loader.load(art(name));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const materials = new Map();
let unitWood = null;

// A round block whose sheet has the top on the left half and the bark on the right.
function woodGeometry() {
  const n = 48;
  const pos = [];
  const uv = [];
  const col = [];
  const put = (x, y, z, u, v, c) => {
    pos.push(x, y, z);
    uv.push(u, v);
    col.push(c, c, c);
  };
  // Light comes from the upper left of the screen, so the right flank falls into shade.
  const lit = (a) => 0.86 + 0.2 * Math.cos(a - Math.PI * 1.02);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    const [ax, az, bx, bz] = [Math.cos(a), -Math.sin(a), Math.cos(b), -Math.sin(b)];
    const top = (x, z) => put(x, 0, z, 0.25 + x * 0.248, 0.5 - z * 0.496, 1);
    top(0, 0);
    top(ax, az);
    top(bx, bz);
    const u0 = 0.502 + (i / n) * 0.496;
    const u1 = 0.502 + ((i + 1) / n) * 0.496;
    const side = (x, z, y, u, ang) => put(x * 0.985, y, z * 0.985, u, y === 0 ? 0.998 : 0.002, lit(ang));
    side(ax, az, 0, u0, a);
    side(ax, az, BOTTOM, u0, a);
    side(bx, bz, BOTTOM, u1, b);
    side(ax, az, 0, u0, a);
    side(bx, bz, BOTTOM, u1, b);
    side(bx, bz, 0, u1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

export function paintedPlatform(typeName) {
  if (!unitWood) unitWood = woodGeometry();
  let material = materials.get(typeName);
  if (!material) {
    material = new THREE.MeshBasicMaterial({ map: texture(SHEETS[typeName]), vertexColors: true });
    materials.set(typeName, material);
  }
  // Shade is painted on, so these never turn.
  return { geometry: unitWood, material, still: true };
}

// The doorway over the first platform of a painted stage, the same size as every other gate.
// Beams are cut from the platform sheets: `v` picks a stretch down the bark or the roped boards.
let gateway = null;
export function paintedGate() {
  if (gateway) return gateway;
  const lit = [0.7, 1, 1.12, 0.6, 1, 0.8];
  const beams = { 'wood-stump': [], 'river-deck': [] };
  const beam = (sheet, w, h, d, y, z, v0, v1) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(0, y, z);
    const uv = g.attributes.uv;
    const tint = [];
    for (let i = 0; i < uv.count; i++) {
      const lying = d > h && Math.floor(i / 6) !== 4 && Math.floor(i / 6) !== 5;
      const [a, b] = lying ? [uv.getY(i), uv.getX(i)] : [uv.getX(i), uv.getY(i)];
      uv.setXY(i, 0.51 + a * 0.13 + (z > 0 ? 0.2 : 0), v0 + (v1 - v0) * b);
      const c = lit[Math.floor(i / 6)];
      tint.push(c, c, c);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    beams[sheet].push(g);
  };
  for (const z of [-1.28, 1.28]) {
    beam('wood-stump', 0.26, 3.1 - BOTTOM, 0.26, (3.1 + BOTTOM) / 2, z, 0.02, 0.96);
    beam('river-deck', 0.34, 0.34, 0.34, 2.72, z, 0.79, 0.965);
    beam('river-deck', 0.36, 0.12, 0.36, 3.06, z, 0.62, 0.7);
  }
  beam('river-deck', 0.36, 0.28, 2.96, 3.22, 0, 0.46, 0.77);
  gateway = new THREE.Group();
  for (const [sheet, parts] of Object.entries(beams)) {
    gateway.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ map: texture(sheet), vertexColors: true })));
  }
  return gateway;
}

export class Painted {
  constructor(scene, camOffset) {
    this.ground = new Ground(scene, texture);
    // Every picture is fetched now, so nothing turns up blank on the way.
    for (const type of Object.keys(SHEETS)) paintedPlatform(type);
    paintedGate();

    // The wash round whatever stands in the river.
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ map: texture('w-ring'), transparent: true, depthWrite: false }), RINGS);
    this.rings.frustumCulled = false;
    this.rings.count = 0;
    scene.add(this.rings);
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.p = new THREE.Vector3();
    this.s = new THREE.Vector3();
    this.y = new THREE.Vector3(0, 1, 0);

    const cam = new THREE.OrthographicCamera();
    cam.position.copy(camOffset);
    cam.lookAt(0, 0, 0);
    // Pictures stand facing the camera, which never turns.
    this.facing = cam.quaternion.clone();
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.translate(0, 0.5, 0);
    this.looks = new Map();
    for (const name of new Set([...[ON_GRASS, ON_WATER].flatMap((k) => [...k.main.map((s) => s.name), ...k.small]), ...ALONG_BANK])) {
      const look = { aspect: 1, mat: null };
      const t = loader.load(art(name), (tex) => {
        look.aspect = tex.image.height / tex.image.width;
      });
      t.colorSpace = THREE.SRGBColorSpace;
      look.mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
      this.looks.set(name, look);
    }
    this.quad = quad;
    this.scene = scene;
    this.pool = Array.from({ length: POOL }, () => this.standee());
    this.banks = [];
    this.done = new Set();
    this.seed = -1;
  }

  standee() {
    const mesh = new THREE.Mesh(this.quad);
    mesh.quaternion.copy(this.facing);
    mesh.visible = false;
    this.scene.add(mesh);
    return { mesh, index: -1, name: '', w: 1 };
  }

  update(show, at, now, still) {
    this.ground.update(show, at, now);
    for (const s of this.pool) {
      const sway = AFLOAT[s.name];
      if (s.index < 0 || !sway) continue;
      const t = still ? 0 : now * 1.3 + s.index * 1.7 + s.w * 9;
      s.mesh.position.y = SCENE.hazardY + 0.02 + 0.03 * sway * Math.sin(t);
      s.mesh.quaternion.copy(this.facing);
      s.mesh.rotateZ(0.022 * sway * Math.sin(t * 0.8 + 1));
    }
  }

  // How far into the river a spot is. The next stage's first platforms are still in reach of it.
  river(x, z, world) {
    return world <= PAINTED ? this.ground.water(x, z) : null;
  }

  // Foam round the platforms, and round anything else given as circles on the ground.
  wash(sim, lo, hi, posts, now) {
    let n = 0;
    const put = (x, z, r, i) => {
      if (n >= RINGS || this.ground.water(x, z) < r) return;
      const beat = 1 + 0.022 * Math.sin(now * 1.5 + i * 2.1);
      // The picture's white line is 0.735 of the way out.
      const size = ((r * 1.04) / 0.735) * 2 * beat;
      this.p.set(x, SCENE.hazardY + 0.01, z);
      this.q.setFromAxisAngle(this.y, i * 1.9 + 0.06 * Math.sin(now * 0.4 + i));
      this.m.compose(this.p, this.q, this.s.set(size, 1, size));
      this.rings.setMatrixAt(n++, this.m);
    };
    for (let i = lo; i <= hi; i++) {
      const p = sim.gen.get(i);
      if (p.world === 1) put(p.x, p.z, p.r * p.sizeJitter, i);
    }
    posts.forEach((p, i) => put(p.x, p.z, p.r, i + 0.5));
    this.rings.count = n;
    this.rings.instanceMatrix.needsUpdate = true;
  }

  // Reeds, rocks and long grass all along both banks, set out once for the whole run.
  plant(seed) {
    for (const s of this.banks) this.scene.remove(s.mesh);
    this.banks = [];
    const rng = mulberry32(hash2(seed ^ 0x77a1c3, 5));
    this.ground.survey(seed).forEach((near, far) => {
      const mid = near[1];
      const middle = across(mid.x, mid.z);
      for (let l = middle - 9; l < middle + 9; l += far ? 0.8 : 0.42) {
        const name = far ? ALONG_BANK[1 + 2 * Math.floor(rng.next() * 3)] : ALONG_BANK[Math.floor(rng.next() * 7) % 6];
        const dry = name === 'd-tuft';
        const w = dry ? rng.range(0.6, 0.85) : name === 'w-reeds' ? rng.range(1.1, 1.5) : name === 'w-rock' ? rng.range(0.8, 1.3) : rng.range(0.7, 0.95);
        const at = l + rng.range(-0.2, 0.2);
        const edge = this.ground.bank(at);
        const s = far ? this.ground.end + edge - rng.range(0.25, 0.7) : this.ground.near + edge + (dry ? -0.05 : rng.range(0.35, 0.9));
        const x = (at + s) * Math.SQRT1_2;
        const z = (at - s) * Math.SQRT1_2;
        // Nothing in the hero's way, nor in front of a platform.
        if (near.some((p) => Math.abs(across(p.x, p.z) - at) < p.r + w * 0.5 + 0.1 && Math.abs(onward(p.x, p.z) - s) < p.r + (dry ? 0.3 : 1.9))) continue;
        const it = this.standee();
        it.name = name;
        it.w = w;
        it.mesh.material = this.looks.get(name).mat;
        it.mesh.position.set(x, SCENE.hazardY + 0.02, z);
        it.mesh.visible = true;
        this.banks.push(it);
      }
    });
  }

  // The big pieces of scenery as circles on the ground. Flowers and pebbles do not count.
  solids() {
    return this.pool.filter((s) => s.index >= 0).concat(this.banks).filter((s) => s.w > 0.5 && s.name !== 'd-tuft').map((s) => ({ x: s.mesh.position.x, z: s.mesh.position.z, r: s.w * 0.45 }));
  }

  sync(sim, lo, hi) {
    if (this.seed !== sim.seed) {
      this.done.clear();
      this.seed = sim.seed;
      for (const s of this.pool) s.index = -1;
      this.plant(sim.seed);
    }
    for (const s of this.banks) s.mesh.scale.set(s.w, s.w * this.looks.get(s.name).aspect, 1);
    for (const s of this.pool) {
      if (s.index >= 0 && (s.index < lo - 1 || s.index > hi)) {
        this.done.delete(s.index);
        s.index = -1;
      }
      s.mesh.visible = s.index >= 0;
      if (s.index >= 0) s.mesh.scale.set(s.w * s.flip, s.w * this.looks.get(s.name).aspect, 1);
    }
    for (let i = lo; i <= hi; i++) {
      const p = sim.gen.get(i);
      if (p.world >= PAINTED || this.done.has(i)) continue;
      this.done.add(i);
      const rng = mulberry32(hash2(sim.seed ^ 0x2f6e2b1, i));
      const roll = rng.next();
      const set = this.ground.water(p.x, p.z) > 0 ? ON_WATER : ON_GRASS;
      const main = set.main.find((s) => roll <= s.odds);
      this.stand(sim, i, p, rng, main.name, main.w * rng.range(0.9, 1.15), main.far);
      for (const name of set.small) {
        if (set.skip && rng.next() < (set.skip[name] || 0)) continue;
        const [least, most] = set.size[name] || set.usual;
        this.stand(sim, i, p, rng, name, rng.range(least, most), rng.range(1.7, 4.4));
      }
    }
  }

  stand(sim, index, p, rng, name, w, far) {
    let x = 0;
    let z = 0;
    let clear = false;
    for (let tries = 0; tries < 6 && !clear; tries++) {
      const a = rng.range(0, Math.PI * 2);
      x = p.x + Math.cos(a) * far;
      z = p.z + Math.sin(a) * far;
      const wet = this.ground.water(x, z);
      clear = name[0] === 'w' ? wet > 1 + w * 0.5 : wet < -0.6 - w * 0.5;
      for (let j = Math.max(sim.gen.base, index - 4); j <= index + 4; j++) {
        const q = sim.gen.get(j);
        if (Math.hypot(q.x - x, q.z - z) < q.r + 0.5 + w * 0.7) clear = false;
      }
    }
    if (!clear) return;
    const slot = this.pool.find((s) => s.index < 0);
    if (!slot) return;
    slot.index = index;
    slot.name = name;
    slot.w = w;
    slot.mesh.material = this.looks.get(name).mat;
    // Half the ducks and boats face the other way.
    slot.flip = AFLOAT[name] && rng.next() < 0.5 ? -1 : 1;
    slot.mesh.position.set(x, SCENE.hazardY + 0.02, z);
    slot.mesh.quaternion.copy(this.facing);
    slot.mesh.visible = true;
  }
}
