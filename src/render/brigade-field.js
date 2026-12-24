import * as THREE from 'three';
import { RALLY } from '../data/config.js';
import { BRIGADE } from '../data/side-quests.js';
import { mulberry32 } from '../sim/rng.js';
import { Field, SLOPE, put } from './field.js';
import { texture } from './painted.js';
import { logGeometry } from './village-field.js';

// The village green of Bucket Brigade: huts all round, and the hero beside a water butt at the foot.
const FOOT = 0.09;
const HUT = 2.6;
const WATER = '#5bb8ea';
const DROPS = 14;
const SPLASHES = 3;

export class BrigadeField extends Field {
  constructor(view) {
    super(view);
    this.dress();
    const whole = this.painted.look('d-hut').mat;
    this.huts = BRIGADE.huts.map(([x, d]) => {
      const it = this.stand('d-hut', x, d, HUT, whole.clone());
      const shade = this.shade();
      put(shade.position, x + 0.2, 0.015, d + 0.3);
      shade.scale.set(3, 1, 3);
      return { ...it, x, d, flames: this.hutFire(x, d), smoke: 0 };
    });
    this.makeAim();
    this.mark = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.34, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d6', transparent: true, depthWrite: false, fog: false }));
    this.mark.renderOrder = 2;
    this.scene.add(this.mark);
    this.makeWater();
    this.resize();
  }

  dress() {
    const rng = mulberry32(23);
    for (const side of [-1, 1]) {
      for (let d = 1; d < 40; d += rng.range(2.6, 4.2)) {
        const name = ['d-tree', 'd-rock', 'd-tree', 'd-fence'][rng.int(0, 3)];
        this.stand(name, side * rng.range(5, 5.6), d, { 'd-tree': 1.7, 'd-rock': 1, 'd-fence': 1.4 }[name]);
      }
      for (let n = 0; n < 14; n++) this.stand(rng.chance(0.7) ? 'd-tree' : 'd-rock', side * rng.range(7.5, 26), rng.range(-2, 40), rng.range(1, 1.8));
    }
    for (let x = -4; x <= 4; x += 2.1) this.stand('d-tree', x + rng.range(-0.4, 0.4), rng.range(18.5, 21), 1.8);
    for (let n = 0; n < 30; n++) this.stand(rng.chance(0.5) ? 'd-daisy' : 'd-daisy2', rng.range(-5, 5), rng.range(-1, 18), rng.range(0.32, 0.46));
  }

  makeWater() {
    const wood = new THREE.MeshLambertMaterial({ map: texture('wood-barrel'), emissive: '#ffb27a', emissiveMap: texture('wood-barrel'), emissiveIntensity: 0.45, side: THREE.DoubleSide });
    const wet = new THREE.MeshBasicMaterial({ color: WATER });
    const pool = (r, y) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), wet);
      m.position.y = y;
      return m;
    };
    const butt = new THREE.Group();
    const cask = new THREE.Mesh(logGeometry(1.15, 0.72), wood);
    cask.position.y = 0.575;
    butt.add(cask, pool(0.6, 1.165));
    put(butt.position, 1.75, 0, BRIGADE.stand - 0.5);
    this.scene.add(butt);
    const shade = this.shade();
    put(shade.position, 1.85, 0.015, BRIGADE.stand - 0.6);
    shade.scale.set(2.1, 1, 2.1);

    this.bucket = new THREE.Group();
    const side = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.24, 0.44, 18, 1, true), new THREE.MeshLambertMaterial({ color: '#b87a3e', side: THREE.DoubleSide }));
    const iron = new THREE.MeshLambertMaterial({ color: '#59616b' });
    const hoops = [[0.32, 0.14], [0.27, -0.12]].map(([r, y]) => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.026, 6, 24).rotateX(Math.PI / 2), iron);
      m.position.y = y;
      return m;
    });
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.022, 6, 18, Math.PI), iron);
    handle.position.y = 0.2;
    this.fill = pool(0.3, 0.13);
    this.bucket.add(side, ...hoops, handle, this.fill);
    this.scene.add(this.bucket);

    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshLambertMaterial({ color: WATER, emissive: WATER, emissiveIntensity: 0.45 }), DROPS * SPLASHES);
    this.drops.frustumCulled = false;
    this.scene.add(this.drops);
    this.scale = new THREE.Vector3();
  }

  fresh(hero) {
    this.knight.setSkin(hero.skin, hero.id);
    this.knight.onReset();
    this.shake = 0;
    this.effects.stars();
  }

  resize() {
    super.resize();
    this.focus = put(new THREE.Vector3(), 0, 0, ((0.5 - FOOT) * this.tall) / SLOPE);
    this.lookFrom(0);
  }

  onEvent(e) {
    const at = (x, d) => put(this.v, x, 0, d);
    if (e.type === 'throw') {
      this.knight.onRelease();
      this.knight.onLand(false);
    }
    if (e.type === 'hit' || e.type === 'miss') {
      const { x, z } = at(e.x, e.d);
      this.effects.puff(x, 0.3, z, WATER, 9, 2.8, 0.13, 2, 0.45);
      this.effects.puff(x, 0.2, z, '#E8F8FF', 6, 1.8, 0.1, 1.4, 0.4);
      if (e.type === 'miss') return;
      // Steam.
      if (e.out) this.effects.puff(x + this.near.x, 1, z + this.near.z, '#F4F4F0', 9, 1.5, 0.26, 2.2, 0.9);
      if (e.perfect) this.effects.perfect({ x, z, r: 1.7 }, '#FFFFFF');
    }
    if (e.type === 'burn') {
      const { x, d } = this.huts[e.hut];
      const p = at(x, d).addScaledVector(this.near, 1);
      this.effects.puff(p.x, p.y + 0.6, p.z, '#FFA63A', 9, 2.6, 0.2, 2.4, 0.6);
      this.effects.puff(p.x, p.y + 0.8, p.z, '#5A4E4A', 7, 1.6, 0.24, 2, 0.8);
      this.shake = 1;
    }
  }

  drawHuts(run, dt, now) {
    run.huts.forEach((h, i) => {
      const hut = this.huts[i];
      this.char(hut, h.stands ? 0.45 * h.fire : 1);
      // The last seconds of a hut can be seen from anywhere on the green.
      const shiver = h.stands && h.fire > 0.7 ? 0.05 * Math.sin(now * 46) : 0;
      put(hut.mesh.position, h.x + shiver, 0.02, h.d);
      for (const f of hut.flames) {
        f.mesh.visible = h.stands && h.fire > 0 && (f.i === 1 || h.fire > 0.3 + 0.12 * f.i);
        this.lick({ mesh: f.mesh, size: f.size * (0.5 + 0.95 * h.fire) }, now, i * 5 + f.i);
      }
      if (h.stands) return;
      hut.smoke -= dt;
      if (hut.smoke > 0) return;
      hut.smoke = 0.5;
      const p = put(this.v, h.x, 1.2, h.d).addScaledVector(this.near, 1);
      this.effects.puff(p.x, p.y, p.z, '#6B625E', 1, 0.3, 0.2, 1.6, 1);
    });
  }

  // A gulp of water, longer the farther it has flown.
  drawWater(run) {
    const from = put(new THREE.Vector3(), 0, 1, BRIGADE.stand);
    const end = new THREE.Vector3();
    for (let k = 0; k < SPLASHES; k++) {
      const w = run.water[k];
      if (w) put(end, w.x, 0.2, w.d);
      const high = w ? 0.8 + 0.1 * from.distanceTo(end) : 0;
      for (let i = 0; i < DROPS; i++) {
        const u = w ? 1 - w.left / BRIGADE.flight - i * 0.022 : -1;
        this.w.lerpVectors(from, end, Math.max(0, u));
        this.w.y += 4 * high * u * (1 - u) + 0.13 * Math.sin(i * 2.4);
        this.w.x += 0.16 * Math.sin(i * 4.1);
        this.w.z += 0.16 * Math.cos(i * 3.3);
        this.scale.setScalar(u > 0 ? 0.27 * (1 - (0.7 * i) / DROPS) : 0);
        this.drops.setMatrixAt(k * DROPS + i, this.m.compose(this.w, this.q.identity(), this.scale));
      }
    }
    this.drops.instanceMatrix.needsUpdate = true;
  }

  render(run, dt, now) {
    this.shape();
    this.drawHuts(run, dt, now);
    const aiming = run.reach !== null;
    const to = run.target || { x: 0, d: 12 };
    this.stub.mode = aiming ? 'charging' : 'idle';
    this.stub.charge = aiming ? run.reach / BRIGADE.far : 0;
    const face = put(this.w, to.x, 0, to.d - BRIGADE.stand).normalize();
    this.stub.facing.lerp(face, 1 - Math.exp(-dt * 18)).normalize();
    this.knight.update(this.stub, put(new THREE.Vector3(), 0, 0, BRIGADE.stand), dt, now);
    this.knight.setRally(run.streak >= RALLY.trigger ? 1 : 0, dt);
    this.knight.lance.visible = false;
    put(this.heroShade.position, 0, 0.02, BRIGADE.stand);
    this.heroShade.scale.set(1.5, 1, 1.5);

    this.knight.root.updateMatrixWorld(true);
    this.bucket.position.copy(this.knight.hand);
    this.knight.root.localToWorld(this.bucket.position);
    this.bucket.position.addScaledVector(this.stub.facing, 0.2);
    this.bucket.position.y += 0.06;
    this.fill.visible = run.armed;

    this.mark.visible = !!run.target;
    if (run.target) {
      put(this.mark.position, run.target.x, 0.05, run.target.d);
      this.mark.scale.setScalar(1 + 0.05 * Math.sin(now * 7));
    }
    this.drawAim(aiming ? run.aim() : null, BRIGADE.stand);
    this.drawWater(run);
    this.finish(dt, now);
  }
}
