import * as THREE from 'three';
import { SCENE } from '../config.js';
import { mulberry32, hash2 } from '../sim/rng.js';
import { art } from '../ui/art.js';

// The painted look of the first world: grass, wooden platforms and standing scenery.
// Footprints and landing height are the same as every other platform.
const BOTTOM = SCENE.hazardY - 0.4;
const TILE = 10;
const SHEETS = { hayDrum: 'wood-barrel', barrier: 'wood-banded', shieldStand: 'wood-stump' };
const SCENERY = [
  { name: 'd-hut', w: 1.7, far: 4.2, odds: 0.2 },
  { name: 'd-fence', w: 1.5, far: 3.9, odds: 0.45 },
  { name: 'd-rock', w: 0.95, far: 3.1, odds: 0.72 },
  { name: 'd-daisy2', w: 0.42, far: 2.3, odds: 1 },
];
const FLOWERS = ['d-daisy', 'd-daisy2', 'd-daisy', 'd-rock'];
const POOL = 64;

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

export class Meadow {
  constructor(scene, camOffset) {
    const map = texture('ground');
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(22, 22);
    this.grass = new THREE.Mesh(
      new THREE.PlaneGeometry(TILE * 22, TILE * 22),
      new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    this.grass.rotation.x = -Math.PI / 2;
    this.grass.position.y = SCENE.hazardY + 0.004;
    scene.add(this.grass);

    const cam = new THREE.OrthographicCamera();
    cam.position.copy(camOffset);
    cam.lookAt(0, 0, 0);
    // Pictures stand facing the camera, which never turns.
    this.facing = cam.quaternion.clone();
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.translate(0, 0.5, 0);
    this.looks = new Map();
    for (const name of new Set([...SCENERY.map((s) => s.name), ...FLOWERS])) {
      const look = { aspect: 1, mat: null };
      const t = loader.load(art(name), (tex) => {
        look.aspect = tex.image.height / tex.image.width;
      });
      t.colorSpace = THREE.SRGBColorSpace;
      look.mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.35 });
      this.looks.set(name, look);
    }
    this.pool = Array.from({ length: POOL }, () => {
      const mesh = new THREE.Mesh(quad);
      mesh.quaternion.copy(this.facing);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, index: -1, name: '', w: 1 };
    });
    this.done = new Set();
    this.seed = -1;
  }

  setWeight(w) {
    this.grass.material.opacity = w;
    this.grass.visible = w > 0.01;
  }

  follow(p) {
    this.grass.position.x = p.x;
    this.grass.position.z = p.z;
  }

  // The big pieces of scenery as circles on the ground. Flowers and pebbles do not count.
  solids() {
    return this.pool.filter((s) => s.index >= 0 && s.w > 0.5).map((s) => ({ x: s.mesh.position.x, z: s.mesh.position.z, r: s.w * 0.45 }));
  }

  sync(sim, lo, hi) {
    if (this.seed !== sim.seed) {
      this.done.clear();
      this.seed = sim.seed;
      for (const s of this.pool) s.index = -1;
    }
    for (const s of this.pool) {
      if (s.index >= 0 && (s.index < lo - 1 || s.index > hi)) {
        this.done.delete(s.index);
        s.index = -1;
      }
      s.mesh.visible = s.index >= 0;
      if (s.index >= 0) s.mesh.scale.set(s.w, s.w * this.looks.get(s.name).aspect, 1);
    }
    for (let i = lo; i <= hi; i++) {
      const p = sim.gen.get(i);
      if (p.world !== 0 || this.done.has(i)) continue;
      this.done.add(i);
      const rng = mulberry32(hash2(sim.seed ^ 0x2f6e2b1, i));
      const roll = rng.next();
      const main = SCENERY.find((s) => roll <= s.odds);
      this.stand(sim, i, p, rng, main.name, main.w * rng.range(0.9, 1.15), main.far);
      for (let k = 0; k < 4; k++) this.stand(sim, i, p, rng, FLOWERS[k], FLOWERS[k] === 'd-rock' ? 0.42 : rng.range(0.3, 0.46), rng.range(1.7, 4.4));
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
      clear = true;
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
    slot.mesh.position.set(x, SCENE.hazardY + 0.02, z);
    slot.mesh.visible = true;
  }
}
