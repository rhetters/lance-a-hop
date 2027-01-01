import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAMERA, FALL, QUEST, SCENE, WORLD } from '../data/config.js';
import { mulberry32, hash2 } from '../sim/rng.js';
import { worldOf } from '../sim/generation.js';
import { isHoled } from '../sim/hole.js';
import { LANDS } from '../data/worlds.js';
import { art } from '../assets/art.js';
import { STRETCHES } from '../data/endless.js';
import { boulderPlatform } from './boulder.js';
import { starPlatform } from './star.js';
import { Ground, across, onward } from './ground.js';
import { TRUMPETERS, Trumpeters } from './trumpeters.js';
import { AFLOAT, BOTTOM, GATE, STAGES, kindOf, placeOf } from './stages.js';

// Every stage as it is painted: ground, platforms, gateways and standing scenery.
// Footprints and landing height are the simulation's own.
const POOL = 80;
const RINGS = 20;
const SLOPE = Math.sin((CAMERA.pitchDeg * Math.PI) / 180);
// How far up the picture a platform top is above the ground it stands on.
const RISE = -SCENE.hazardY * Math.cos((CAMERA.pitchDeg * Math.PI) / 180);

const loader = new THREE.TextureLoader();
const textures = new Map();
let upload = () => {};

// Each picture is fetched once, and handed to the graphics card as soon as it is here.
export function texture(name, onLoad) {
  let t = textures.get(name);
  if (!t) {
    t = loader.load(art(name), (tex) => {
      upload(tex);
      for (const fn of t.waiting) fn(tex);
      t.waiting = null;
    });
    t.waiting = [];
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    textures.set(name, t);
  }
  if (onLoad && t.waiting) t.waiting.push(onLoad);
  else if (onLoad) onLoad(t);
  return t;
}

const STARS = { starGold: '#FFFFFF', starLemon: '#FFFBE0', starAmber: '#FFE9CC' };
const BOULDERS = {
  rockGrey: { sheet: 'space-rock', tint: '#FFFFFF', turn: 0.4 },
  rockRed: { sheet: 'space-rock', tint: '#FFDCC4', turn: 2.1 },
  rockPale: { sheet: 'space-rock', tint: '#F4F0FF', turn: 4.4 },
  iceBlue: { sheet: 'space-ice', tint: '#FFFFFF', turn: 1, icy: true },
  iceWhite: { sheet: 'space-ice', tint: '#F4F8FF', turn: 3.2, icy: true },
  iceGreen: { sheet: 'space-ice', tint: '#E0FFF6', turn: 5.1, icy: true },
};
const platforms = new Map();

// A round platform whose sheet has the top on the left half and the side on the right.
function roundGeometry(side) {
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
    for (let k = 0; k < side.length - 1; k++) {
      // Whatever turns in under the platform is out of the light.
      const under = 1 - 0.45 * Math.min(1, Math.max(0, (side[k][0] - side[k + 1][0]) / (side[k][1] - side[k + 1][1]) - 0.2));
      const at = (x, z, [r, y, v, shade = 1], u, ang) => put(x * r, y, z * r, u, 1 - v, lit(ang) * under * shade);
      at(ax, az, side[k], u0, a);
      at(ax, az, side[k + 1], u0, a);
      at(bx, bz, side[k + 1], u1, b);
      at(ax, az, side[k], u0, a);
      at(bx, bz, side[k + 1], u1, b);
      at(bx, bz, side[k], u1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

const STRAIGHT = [[0.985, 0, 0.002], [0.985, BOTTOM, 0.998]];
// Over a hole the same side runs on down, back and forth along its sheet, until it is lost in the dark.
const PILLAR = [...STRAIGHT, [0.97, BOTTOM * 1.6, 0.6, 0.42], [0.95, BOTTOM * 2.3, 0.95, 0.16], [0.92, BOTTOM * 3.2, 0.5, 0.05], [0.86, BOTTOM * 5.2, 0.95, 0.015]];

export function paintedPlatform(world, typeName, deep = false) {
  const key = deep ? `${typeName} deep` : typeName;
  let entry = platforms.get(key);
  if (!entry) {
    const [sheet, side] = STAGES[world].sheets[typeName] || [];
    const boulder = BOULDERS[typeName];
    if (STARS[typeName]) entry = starPlatform(texture('space-star'), STARS[typeName]);
    else if (boulder) entry = boulderPlatform(texture(boulder.sheet), boulder);
    else entry = { geometry: roundGeometry(deep ? PILLAR : side || STRAIGHT), material: new THREE.MeshBasicMaterial({ map: texture(sheet), vertexColors: true }) };
    platforms.set(key, entry);
  }
  return entry;
}

// The doorway over the first platform of a stage. Beams are cut from the side of its own platform
// sheets: `v` picks a stretch down the bark, the boards or the courses of stone.
const gateways = new Map();
export function paintedGate(world) {
  if (gateways.has(world)) return gateways.get(world);
  const [post, lintel] = STAGES[world].gate;
  const lit = [0.7, 1, 1.12, 0.6, 1, 0.8];
  const beams = new Map([[post, []], [lintel, []]]);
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
    beams.get(sheet).push(g);
  };
  // In the air the posts stop just under the platform.
  const foot = STAGES[world].sky ? -0.5 : BOTTOM;
  // The first two stages keep to the roped part of the landing stage's sheet.
  const across = world < 2 ? [0.46, 0.77] : [0.56, 0.97];
  for (const z of [-GATE.half, GATE.half]) {
    beam(post, 0.26, 3.1 - foot, 0.26, (3.1 + foot) / 2, z, 0.02, 0.96);
    beam(lintel, 0.34, 0.34, 0.34, 2.72, z, 0.79, 0.965);
    beam(lintel, 0.36, 0.12, 0.36, 3.06, z, 0.62, 0.7);
  }
  beam(lintel, 0.36, 0.28, 2.96, 3.22, 0, ...across);
  const gateway = new THREE.Group();
  gateway.rotation.y = GATE.turn;
  for (const [sheet, parts] of beams) {
    gateway.add(new THREE.Mesh(mergeGeometries(parts), new THREE.MeshBasicMaterial({ map: texture(sheet), vertexColors: true })));
  }
  gateways.set(world, gateway);
  return gateway;
}

export class Painted {
  constructor(scene, camOffset, renderer, shade) {
    upload = (tex) => renderer.initTexture(tex);
    this.ground = new Ground(scene, texture);
    this.looks = new Map();
    this.ready = new Set();

    // The wash round whatever stands in the water.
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
    this.quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.scene = scene;
    this.pool = Array.from({ length: POOL }, () => this.standee());
    this.banks = new Map();
    this.done = new Set();
    this.seed = -1;
    this.trumpeters = new Trumpeters(scene, this, shade);
    this.prepare(0);
    this.prepare(1);
  }

  // Fetches a stage's pictures. Done a whole stage ahead, so nothing turns up blank on the way.
  prepare(world) {
    if (this.ready.has(world) || !STAGES[world]) return;
    this.ready.add(world);
    const stage = STAGES[world];
    this.ground.texture(stage.ground);
    for (const type of LANDS[world].types) paintedPlatform(world, type);
    if (stage.gate) paintedGate(world);
    else {
      paintedPlatform(world, 'brink');
      for (const look of STRETCHES.flatMap((s) => s.looks)) paintedPlatform(world, look);
      texture('space-glow');
    }
    const horn = TRUMPETERS[world];
    for (const name of [...stage.main.map((m) => m.name), ...stage.small, ...(stage.banks || []), ...(horn ? [horn.name] : [])]) this.look(name);
    for (const layer of horn?.layers || []) this.look(layer.name);
  }

  look(name) {
    let look = this.looks.get(name);
    if (!look) {
      look = { aspect: 1 };
      const map = texture(name, (tex) => {
        look.aspect = tex.image.height / tex.image.width;
      });
      look.mat = new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
      this.looks.set(name, look);
    }
    return look;
  }

  standee() {
    const mesh = new THREE.Mesh(this.quad);
    mesh.quaternion.copy(this.facing);
    mesh.visible = false;
    this.scene.add(mesh);
    return { mesh, index: -1, name: '', w: 1 };
  }

  update(focus, now, still) {
    this.ground.update(focus, now);
    for (const s of this.pool) {
      const sway = AFLOAT[s.name];
      if (s.index < 0 || !sway) continue;
      const t = still ? 0 : now * 1.3 + s.index * 1.7 + s.w * 9;
      s.mesh.position.y = SCENE.hazardY + 0.02 + 0.03 * sway * Math.sin(t);
      s.mesh.quaternion.copy(this.facing);
      if (s.name[0] === 'w') s.mesh.rotateZ(0.022 * sway * Math.sin(t * 0.8 + 1));
    }
  }

  // How far into water a spot is, or nothing if there is none within reach.
  river(x, z) {
    const deep = this.ground.water(x, z);
    return deep > -8 ? deep : null;
  }

  // What a spot is made of, for the dust and the sound. Beside water it is the turf of the bank.
  groundAt(x, z) {
    const kind = LANDS[this.ground.at(x, z).stage].hazardKind;
    return kind === 'water' || kind === 'moat' ? 'grass' : kind;
  }

  // Foam round the platforms.
  wash(sim, lo, hi, now) {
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
      put(p.x, p.z, p.r * p.sizeJitter, i);
    }
    this.rings.count = n;
    this.rings.instanceMatrix.needsUpdate = true;
  }

  // Sets things out all along the border between stage `k` and the next, once for the whole run.
  plant(seed, k) {
    const planted = [];
    this.banks.set(k, planted);
    const rng = mulberry32(hash2(seed ^ 0x77a1c3, 5 + k * 31));
    const near = this.ground.near[k];
    const names = STAGES[k + 1].banks;
    const middle = across(near[2].x, near[2].z);
    const step = kindOf(k) === 'wet' ? 0.8 : 0.42;
    for (let l = middle - 9; l < middle + 9; l += kindOf(k) === kindOf(k + 1) ? 0.62 : step) {
      const name = names[Math.floor(rng.next() * names.length)];
      const place = placeOf(name);
      // Tufts hang over the edge; the rest stands back from it, on its own kind of ground.
      const tuft = name === 'd-tuft';
      const w = tuft ? rng.range(0.6, 0.85) : /reeds$|rock$|cloud$/.test(name) ? rng.range(1, 1.45) : rng.range(0.7, 0.95);
      const at = l + rng.range(-0.2, 0.2);
      const side = kindOf(k) === kindOf(k + 1) ? (rng.next() < 0.5 ? -1 : 1) : kindOf(k) === place ? -1 : 1;
      // The far bank faces the eye, and nothing grows on the face of it.
      const out = tuft && side < 0 ? 0.05 : rng.range(0.35, 0.9) + (side > 0 && kindOf(k) === 'wet' ? 0.4 : 0);
      const s = this.ground.borders[k] + this.ground.bank(at) + side * out;
      const x = (at + s) * Math.SQRT1_2;
      const z = (at - s) * Math.SQRT1_2;
      if (near.some((p) => this.hides(p, x, z, w, w * 1.4)) || this.trumpeters.crowds(x, z, w, w * 1.2)) continue;
      const it = this.standee();
      it.name = name;
      it.w = w;
      it.mesh.material = this.look(name).mat;
      it.mesh.position.set(x, SCENE.hazardY + 0.02, z);
      it.mesh.visible = true;
      planted.push(it);
    }
  }

  // Whether a picture of this size would touch a platform or stand in front of the top of it.
  hides(p, x, z, w, h) {
    if (Math.hypot(p.x - x, p.z - z) < p.r + 0.35 + w * 0.5) return true;
    if (Math.abs(across(p.x - x, p.z - z)) > p.r + w * 0.5 + 0.1) return false;
    const behind = onward(p.x - x, p.z - z);
    return behind > 0 && behind < (h - RISE) / SLOPE + p.r + 0.2;
  }

  standing() {
    return this.pool.filter((s) => s.index >= 0).concat(...this.banks.values());
  }

  // The big pieces of scenery as circles on the ground. Flowers and pebbles do not count.
  solids() {
    return this.standing().filter((s) => s.w > 0.5 && s.name !== 'd-tuft').map((s) => ({ x: s.mesh.position.x, z: s.mesh.position.z, r: s.w * 0.45 }))
      .concat(this.trumpeters.out.map(({ x, z }) => ({ x, z, r: 0.4 })));
  }

  sync(sim, lo, hi) {
    if (this.seed !== sim.seed) {
      this.done.clear();
      this.seed = sim.seed;
      for (const s of this.pool) s.index = -1;
      for (const s of [...this.banks.values()].flat()) this.scene.remove(s.mesh);
      this.banks.clear();
      this.ground.survey(sim.seed);
    }
    const world = worldOf(sim.cur);
    this.prepare(world);
    if (world + 1 < WORLD.count || sim.mode === 'grail') this.prepare(world + 1);
    this.ground.show(sim.cur);
    // They have their places first.
    this.trumpeters.sync(sim, lo, Math.min(QUEST.last, hi + 6));
    if (!this.banks.has(this.ground.shown)) {
      // The last border is far behind by now.
      for (const s of [...this.banks.values()].flat()) this.scene.remove(s.mesh);
      this.banks.clear();
      this.plant(sim.seed, this.ground.shown);
    }
    for (const s of [...this.banks.values()].flat()) s.mesh.scale.set(s.w, s.w * this.looks.get(s.name).aspect, 1);
    for (const s of this.pool) {
      if (s.index >= 0 && (s.index < lo - 1 || s.index > hi)) {
        this.done.delete(s.index);
        s.index = -1;
      }
      s.mesh.visible = s.index >= 0;
      if (s.index >= 0) s.mesh.scale.set(s.w * s.flip, s.w * this.looks.get(s.name).aspect, 1);
    }
    for (let i = lo; i <= hi; i++) {
      if (this.done.has(i)) continue;
      const p = sim.gen.get(i);
      const { stage } = this.ground.at(p.x, p.z);
      // Heights are only known once the pictures are here.
      const set = STAGES[stage];
      const names = [...set.main.map((m) => m.name), ...set.small];
      if (names.some((name) => !this.look(name).mat.map.image)) continue;
      this.done.add(i);
      const rng = mulberry32(hash2(sim.seed ^ 0x2f6e2b1, i));
      const roll = rng.next();
      const main = set.main.find((s) => roll <= s.odds);
      this.stand(sim, i, p, stage, rng, main.name, main.w * rng.range(0.9, 1.15), main.far);
      for (const name of set.small) {
        if (set.skip && rng.next() < (set.skip[name] || 0)) continue;
        const [least, most] = (set.size && set.size[name]) || set.usual;
        this.stand(sim, i, p, stage, rng, name, rng.range(least, most), rng.range(1.7, 4.4));
      }
    }
  }

  stand(sim, index, p, stage, rng, name, w, far) {
    const h = w * this.look(name).aspect;
    let x = 0;
    let z = 0;
    let clear = false;
    for (let tries = 0; tries < 12 && !clear; tries++) {
      const a = rng.range(0, Math.PI * 2);
      x = p.x + Math.cos(a) * far;
      z = p.z + Math.sin(a) * far;
      const at = this.ground.at(x, z);
      clear = at.stage === stage && at.room > 0.6 + w * 0.5;
      for (let j = Math.max(sim.gen.base, index - 4); j <= Math.min(sim.last, index + 6) && clear; j++) {
        const q = sim.gen.get(j);
        const room = isHoled(q) ? FALL.chasm + 0.5 + w * 0.5 : q.r + 0.5 + w * 0.7;
        if (Math.hypot(q.x - x, q.z - z) < room || this.hides(q, x, z, w, h)) clear = false;
      }
      clear &&= !this.trumpeters.crowds(x, z, w, h);
      // Nor on top of what is there already, nor beside another the same.
      if (clear && w > 0.5) {
        clear = !this.pool.some((s) => {
          if (s.index < 0 || s.w < 0.5) return false;
          const room = s.name === name && w > 1 && !/^o-fi|^s-fi|cloud|wheat|cattails|pads/.test(name) ? 6.5 : (s.w + w) * 0.42;
          return Math.hypot(s.mesh.position.x - x, s.mesh.position.z - z) < room;
        });
      }
    }
    if (!clear) return;
    const slot = this.pool.find((s) => s.index < 0);
    if (!slot) return;
    slot.index = index;
    slot.name = name;
    slot.w = w;
    slot.mesh.material = this.look(name).mat;
    // Half of what floats faces the other way.
    slot.flip = AFLOAT[name] && rng.next() < 0.5 ? -1 : 1;
    slot.mesh.position.set(x, SCENE.hazardY + 0.02, z);
    slot.mesh.quaternion.copy(this.facing);
    slot.mesh.visible = true;
  }
}
