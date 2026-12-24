import * as THREE from 'three';
import { CAMERA, KNIGHT_SCALE } from '../data/config.js';
import { VILLAGE } from '../data/side-quests.js';
import { mulberry32 } from '../sim/rng.js';
import { worth } from '../sim/save-village.js';
import { Effects } from './effects.js';
import { Knight } from './knight.js';
import { texture } from './painted.js';
import { weaponFor } from './weapons.js';

// The hill of Save the Village: seen by the road's camera, on the road's grass, with the same heroes.
const LOGS = 12;
const LANCES = 5;
const CHIPS = 8;
const DOTS = 18;
const LOG = { r: 0.44, long: 2.1 };
const HUT = 2.7;
// The least of the world that must be in sight from the foot of the screen to the top.
const LEAST = 17;
// How far up the screen the huts stand.
const FOOT = 0.09;
const SLOPE = Math.sin(THREE.MathUtils.degToRad(CAMERA.pitchDeg));
const UP = new THREE.Vector3(0, 1, 0);

// From across the screen and up the hill to the world.
function put(out, x, y, d) {
  return out.set((x + d) * Math.SQRT1_2, y, (x - d) * Math.SQRT1_2);
}

// A log cut from a platform's sheet: bark on the right half, rings for the two ends on the left.
function logGeometry(long) {
  const g = new THREE.CylinderGeometry(LOG.r, LOG.r, long, 18, 1);
  const uv = g.attributes.uv;
  const ends = 19 * 2;
  for (let i = 0; i < uv.count; i++) {
    if (i < ends) uv.setXY(i, 0.502 + uv.getX(i) * 0.496, uv.getY(i) * 0.9 + 0.05);
    else uv.setXY(i, 0.002 + uv.getX(i) * 0.496, 0.004 + uv.getY(i) * 0.992);
  }
  return g;
}

function flameTexture() {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 144;
  const g = c.getContext('2d');
  for (const [colour, k] of [['#7a1f0c', 1], ['#e04a1c', 0.92], ['#ff9a2a', 0.66], ['#ffe98a', 0.36]]) {
    const [w, h, x, y] = [40 * k, 132 * k, 48, 140 - (1 - k) * 12];
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(x + 6 * k, y - h);
    g.bezierCurveTo(x + w * 0.35, y - h * 0.62, x + w * 1.25, y - h * 0.42, x + w * 0.8, y - h * 0.1);
    g.quadraticCurveTo(x, y + 6, x - w * 0.8, y - h * 0.1);
    g.bezierCurveTo(x - w * 1.25, y - h * 0.4, x - w * 0.25, y - h * 0.56, x + 6 * k, y - h);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class VillageField {
  constructor(view) {
    this.renderer = view.renderer;
    this.canvas = view.canvas;
    this.painted = view.painted;
    this.camOffset = view.camOffset;
    this.facing = view.painted.facing;
    this.scene = new THREE.Scene();
    const { sky, hazard, key } = view.palettes[0];
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, CAMERA.distance + 6, CAMERA.distance + 40);
    this.scene.add(new THREE.HemisphereLight(sky.clone().lerp(new THREE.Color(1, 1, 1), 0.4), hazard, 1.6));
    const sun = new THREE.DirectionalLight(key, 2.2);
    sun.position.set(-0.7, 2.6, -1.3);
    this.scene.add(sun);
    this.camera = new THREE.OrthographicCamera(-5, 5, 10, -10, 0.1, 200);

    const grass = new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2);
    const uv = grass.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 14, uv.getY(i) * 14);
    const map = texture('ground');
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    this.scene.add(new THREE.Mesh(grass, new THREE.MeshBasicMaterial({ map })));

    const { geometry, material } = view.knightShadow;
    this.shade = () => {
      const m = new THREE.Mesh(geometry, material.clone());
      m.renderOrder = 1;
      this.scene.add(m);
      return m;
    };
    this.quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    this.fire = new THREE.MeshBasicMaterial({ map: flameTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    // A step towards the eye, so that fire is drawn in front of what burns.
    this.near = this.camOffset.clone().normalize();
    // Up on the screen, as a direction in the world.
    this.up = UP.clone().addScaledVector(this.near, -this.near.y).normalize();

    this.knight = new Knight();
    this.knight.viewDir.copy(this.near);
    this.scene.add(this.knight.root);
    this.heroShade = this.shade();
    this.stub = { mode: 'idle', charge: 0, facing: new THREE.Vector3(), fall: null, hop: { t: 0, T: 1 }, modeTime: 0, score: {} };
    this.effects = new Effects(this.scene, this.near);

    this.dress();
    this.makeHuts();
    this.makeLogs();
    this.makeAim();
    this.lances = [];
    this.stuck = [];
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.shake = 0;
    this.resize();
  }

  // A picture standing on the grass.
  stand(name, x, d, w, material) {
    const look = this.painted.look(name);
    const mesh = new THREE.Mesh(this.quad, material || look.mat);
    mesh.quaternion.copy(this.facing);
    put(mesh.position, x, 0.02, d);
    this.scene.add(mesh);
    const it = { mesh, look, w };
    this.standing.push(it);
    return it;
  }

  flame(parent) {
    const mesh = new THREE.Mesh(this.quad, this.fire);
    mesh.quaternion.copy(this.facing);
    mesh.renderOrder = 4;
    parent.add(mesh);
    return mesh;
  }

  // Trees and rocks keep to the sides, out of the way of the logs. Flowers grow anywhere.
  dress() {
    this.standing = [];
    const rng = mulberry32(77);
    for (const side of [-1, 1]) {
      for (let d = 9; d < 46; d += rng.range(3.4, 5.6)) {
        const name = ['d-tree', 'd-rock', 'd-tree', 'd-fence'][rng.int(0, 3)];
        this.stand(name, side * rng.range(4.7, 5.3), d, { 'd-tree': 1.7, 'd-rock': 1, 'd-fence': 1.4 }[name]);
      }
      for (let n = 0; n < 16; n++) {
        const name = ['d-tree', 'd-rock', 'd-hut', 'd-tree'][rng.int(0, 3)];
        this.stand(name, side * rng.range(7.5, 26), rng.range(-2, 46), { 'd-tree': 1.8, 'd-rock': 1, 'd-hut': 1.9 }[name]);
      }
    }
    for (let n = 0; n < 34; n++) this.stand(rng.chance(0.5) ? 'd-daisy' : 'd-daisy2', rng.range(-9, 9), rng.range(-3, 44), rng.range(0.32, 0.46));
  }

  makeHuts() {
    const whole = this.painted.look('d-hut').mat;
    this.huts = VILLAGE.huts.map((x) => {
      const it = this.stand('d-hut', x, 0, HUT, whole.clone());
      const shade = this.shade();
      put(shade.position, x + 0.2, 0.015, 0.3);
      shade.scale.set(3, 1, 3);
      const flames = [[-0.62, 0.35, 1], [0.35, 0.5, 1.25], [0.02, 1.35, 0.9]].map(([dx, dy, size], i) => {
        const mesh = this.flame(this.scene);
        put(mesh.position, x + dx, 0, 0).addScaledVector(this.up, dy).addScaledVector(this.near, 0.4);
        return { mesh, size, i };
      });
      return { ...it, flames, burning: 0 };
    });
  }

  makeLogs() {
    const material = new THREE.MeshLambertMaterial({ map: texture('wood-stump'), emissive: '#ffb27a', emissiveMap: texture('wood-stump'), emissiveIntensity: 0.55 });
    const whole = logGeometry(LOG.long);
    const half = logGeometry(LOG.long * 0.46);
    this.logs = Array.from({ length: LOGS }, () => {
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(whole, material);
      group.add(mesh);
      const flames = [-0.72, -0.05, 0.62].map((at, i) => ({ mesh: this.flame(group), at, size: 0.95 + (i % 2) * 0.3, i }));
      const shade = this.shade();
      this.scene.add(group);
      return { group, mesh, flames, shade, id: -1 };
    });
    this.chips = Array.from({ length: CHIPS }, () => {
      const mesh = new THREE.Mesh(half, material);
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, left: 0, v: new THREE.Vector3(), spin: new THREE.Vector3() };
    });
  }

  makeAim() {
    const flat = (geo, colour, opacity, order) => {
      const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, fog: false }));
      m.renderOrder = order;
      return m;
    };
    this.aim = new THREE.Group();
    this.aim.add(
      flat(new THREE.RingGeometry(0.76, 1.09, 48), '#4a240b', 0.75, 2),
      flat(new THREE.RingGeometry(0.82, 1.03, 48), '#ffd65a', 1, 3),
      flat(new THREE.CircleGeometry(0.82, 40), '#ffe98a', 0.28, 2),
    );
    this.scene.add(this.aim);
    this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.11, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d6', transparent: true, depthWrite: false, fog: false }), DOTS);
    this.dots.renderOrder = 2;
    this.dots.frustumCulled = false;
    this.scene.add(this.dots);
    this.m = new THREE.Matrix4();
  }

  // The hero's own weapon, to be thrown.
  makeLances(id) {
    for (const l of this.quiver || []) this.scene.remove(l.group);
    const { shaft, pennon, length } = weaponFor(id);
    this.quiver = Array.from({ length: LANCES }, () => {
      const group = new THREE.Group();
      group.add(shaft.clone());
      if (pennon) group.add(pennon.clone());
      group.scale.setScalar(KNIGHT_SCALE * 1.15);
      group.visible = false;
      this.scene.add(group);
      return { group, long: length * KNIGHT_SCALE * 1.15 };
    });
  }

  fresh(hero) {
    if (this.heroId !== hero.id) {
      this.heroId = hero.id;
      this.knight.setSkin(hero.skin, hero.id);
      this.makeLances(hero.id);
    }
    this.knight.onReset();
    this.stuck = [];
    this.shake = 0;
    for (const c of this.chips) c.left = 0;
    for (const h of this.huts) h.burning = 0;
  }

  resize() {
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    const h = Math.max(LEAST, CAMERA.viewWidth / aspect);
    const w = h * aspect;
    Object.assign(this.camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
    this.camera.updateProjectionMatrix();
    this.focus = put(new THREE.Vector3(), 0, 0, ((0.5 - FOOT) * h) / SLOPE);
    this.lookFrom(0);
  }

  lookFrom(jolt) {
    this.camera.position.copy(this.focus).add(this.camOffset);
    this.camera.lookAt(this.focus);
    this.camera.position.addScaledVector(this.up, jolt);
    this.camera.updateMatrixWorld();
  }

  // Where a spot is on the screen, in CSS pixels.
  project(x, y, d) {
    const v = put(this.v, x, y, d).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * this.canvas.clientHeight };
  }

  onEvent(e) {
    if (e.type === 'throw') {
      this.knight.onRelease();
      this.knight.onLand(false);
    }
    if (e.type === 'miss') {
      this.stuck.push({ x: e.x, d: e.d, left: 1.1 });
      const p = put(this.v, e.x, 0, e.d);
      this.effects.puff(p.x, 0.05, p.z, '#7E9B5C', 6, 1.2, 0.1, 0.9, 0.45);
    }
    if (e.type === 'hit') {
      const p = put(this.v, e.x, 0, e.d);
      const { x, z } = p;
      this.effects.puff(x, 0.4, z, '#FFA63A', 7, 2.6, 0.15, 2.2, 0.5);
      this.effects.puff(x, 0.3, z, '#8A5230', 7, 2, 0.12, 1.6, 0.6);
      if (e.perfect) this.effects.perfect({ x, z, r: 1.7 }, '#FFFFFF');
      for (const way of [-1, 1]) {
        const c = this.chips.find((q) => q.left <= 0);
        if (!c) break;
        c.left = 0.75;
        put(c.mesh.position, e.x + way * 0.5, 0.45, e.d);
        put(c.v, way * 3.4, 4.6, 1.5);
        put(c.spin, 1, way * 0.6, way * 0.8).normalize();
        c.mesh.quaternion.setFromUnitVectors(UP, put(this.w, 1, 0, 0));
      }
    }
    if (e.type === 'burn') {
      const p = put(this.v, VILLAGE.huts[e.hut], 0, 0).addScaledVector(this.near, 1);
      this.effects.puff(p.x, p.y + 0.6, p.z, '#FFA63A', 9, 2.6, 0.2, 2.4, 0.6);
      this.effects.puff(p.x, p.y + 0.8, p.z, '#5A4E4A', 7, 1.6, 0.24, 2, 0.8);
      this.shake = 1;
    }
  }

  lick(f, now, seed) {
    const beat = 1 + 0.16 * Math.sin(now * 13 + seed * 2.1) + 0.08 * Math.sin(now * 23 + seed);
    f.mesh.scale.set(f.size * 0.62 * (2 - beat), f.size * beat, 1);
  }

  drawLogs(run, now) {
    for (const slot of this.logs) if (!run.logs.some((l) => l.id === slot.id)) slot.id = -1;
    for (const log of run.logs) {
      let slot = this.logs.find((s) => s.id === log.id);
      if (!slot) {
        slot = this.logs.find((s) => s.id < 0);
        if (!slot) break;
        slot.id = log.id;
      }
      const gone = VILLAGE.top - log.d;
      // It bumps over the turf as it rolls.
      const hop = 0.22 * Math.abs(Math.sin(gone * 0.85 + log.id));
      put(slot.group.position, log.x, LOG.r + hop, log.d);
      const way = put(this.v, (log.hut.x - log.from) / VILLAGE.top, 0, -1).normalize();
      const axis = this.w.copy(UP).cross(way).normalize();
      slot.mesh.quaternion.setFromUnitVectors(UP, axis).premultiply(this.q.setFromAxisAngle(axis, gone / LOG.r));
      for (const f of slot.flames) {
        f.mesh.position.copy(axis).multiplyScalar(f.at).addScaledVector(this.near, 0.5).addScaledVector(this.up, 0.02);
        this.lick(f, now, log.id * 3 + f.i);
      }
      put(slot.shade.position, log.x + 0.1, 0.02, log.d - 0.1);
      slot.shade.scale.set(2.2, 1, 2.2);
    }
    for (const s of this.logs) s.group.visible = s.shade.visible = s.id >= 0;
  }

  // With the point at `at`, flying the way `dir`.
  pose(lance, at, dir) {
    lance.group.visible = true;
    lance.group.quaternion.setFromUnitVectors(UP, dir);
    lance.group.position.copy(at).addScaledVector(dir, -lance.long);
  }

  drawLances(run, dt) {
    for (const l of this.quiver) l.group.visible = false;
    let n = 0;
    const from = new THREE.Vector3();
    const at = new THREE.Vector3();
    const next = new THREE.Vector3();
    put(from, 0, 1.5, VILLAGE.stand);
    for (const l of run.lances) {
      if (n >= LANCES) break;
      const end = put(this.v, l.x, 0.25, l.d);
      const high = 0.7 + 0.07 * (l.d - VILLAGE.stand);
      const along = (out, u) => {
        out.lerpVectors(from, end, u);
        out.y += 4 * high * u * (1 - u);
        return out;
      };
      const u = Math.min(1, 1 - l.left / l.flight);
      along(at, u);
      along(next, u + 0.02).sub(at).normalize();
      this.pose(this.quiver[n++], at, next);
    }
    this.stuck = this.stuck.filter((s) => (s.left -= dt) > 0);
    for (const s of this.stuck) {
      if (n >= LANCES) break;
      put(at, s.x, -0.25 - Math.max(0, 0.25 - s.left) * 6, s.d);
      put(next, 0.45, -1, -0.1).normalize();
      this.pose(this.quiver[n++], at, next);
    }
  }

  drawAim(run) {
    const on = run.reach !== null;
    this.aim.visible = this.dots.visible = on;
    if (!on) return;
    const { x, d } = run.aim();
    put(this.aim.position, x, 0.04, d);
    const long = d - VILLAGE.stand;
    for (let i = 0; i < DOTS; i++) {
      const u = (i + 1) * 1.15 + 0.2;
      const shown = u < long - 1.1;
      put(this.v, (x * u) / Math.max(0.1, long), shown ? 0.04 : -5, VILLAGE.stand + u);
      this.dots.setMatrixAt(i, this.m.makeTranslation(this.v));
    }
    this.dots.instanceMatrix.needsUpdate = true;
  }

  render(run, dt, now) {
    for (const s of this.standing) s.mesh.scale.set(s.w, s.w * s.look.aspect, 1);
    run.huts.forEach((h, i) => {
      const hut = this.huts[i];
      hut.burning = h.stands ? 0 : Math.min(1, hut.burning + dt * 2.5);
      hut.mesh.material.color.setRGB(1 - 0.8 * hut.burning, 1 - 0.86 * hut.burning, 1 - 0.88 * hut.burning);
      for (const f of hut.flames) {
        f.mesh.visible = !h.stands;
        this.lick({ mesh: f.mesh, size: f.size * (0.4 + 0.6 * hut.burning) }, now, i * 5 + f.i);
      }
    });
    this.drawLogs(run, now);

    const aiming = run.reach !== null;
    const to = aiming && run.target ? run.target : { x: 0, d: VILLAGE.top };
    this.stub.mode = aiming ? 'charging' : 'idle';
    this.stub.charge = aiming ? run.reach / VILLAGE.far : 0;
    put(this.stub.facing, to.x, 0, to.d - VILLAGE.stand).normalize();
    this.knight.update(this.stub, put(new THREE.Vector3(), 0, 0, VILLAGE.stand), dt, now);
    this.knight.setRally(worth(run.streak) === VILLAGE.pay.most ? 1 : 0, dt);
    this.knight.lance.visible = run.armed;
    put(this.heroShade.position, 0, 0.02, VILLAGE.stand);
    this.heroShade.scale.set(1.5, 1, 1.5);

    this.drawAim(run);
    this.drawLances(run, dt);
    for (const c of this.chips) {
      c.left -= dt;
      c.mesh.visible = c.left > 0;
      if (c.left <= 0) continue;
      c.v.y -= 15 * dt;
      c.mesh.position.addScaledVector(c.v, dt);
      if (c.mesh.position.y < 0.3) {
        c.mesh.position.y = 0.3;
        c.v.multiplyScalar(0.6);
        c.v.y = Math.abs(c.v.y) * 0.4;
      }
      c.mesh.quaternion.premultiply(this.q.setFromAxisAngle(c.spin, dt * 11));
      c.mesh.scale.setScalar(Math.min(1, c.left * 4));
    }
    this.knight.lanceTip(this.w);
    this.effects.update(dt, this.w, false);
    this.shake *= Math.exp(-dt * 9);
    this.lookFrom(this.shake > 0.01 ? 0.2 * this.shake * Math.sin(now * 74) : 0);
    this.renderer.render(this.scene, this.camera);
  }
}
