import * as THREE from 'three';
import { KNIGHT_SCALE } from '../data/config.js';
import { JOUST } from '../data/side-quests.js';
import { mulberry32 } from '../sim/rng.js';
import { heroModel } from './hero-model.js';
import { Field, SLOPE, put } from './field.js';
import { hobbyHorse } from './hobby-horse.js';
import { HORSE, Knight } from './knight.js';
import { texture } from './painted.js';
import { weaponFor } from './weapons.js';

// The lists of The Joust: a long rail with a rider on either side, going up the screen for ever. What
// stands beside it is set out once and moved ahead as the hero passes.
const LANE = 1.1;
// How far up the screen the hero rides.
const FOOT = 0.24;
// The scenery repeats after this much.
const SPAN = 56;
const POST = 4;
const GREEN = '#4fd04a';
// Up to this far from the rail nothing stands.
const EDGE = 3.55;
// There is less to see at once than on the road, so the eye comes nearer.
const CLOSE = 1.24;

export class JoustField extends Field {
  constructor(view) {
    super(view);
    this.moving = [];
    this.rail();
    this.dress();
    this.makeRing();
    this.riders = [0, 1].map((i) => this.rider(new Knight(), i));
    this.me = this.rider(this.knight, 0, this.heroShade);
    this.camD = 0;
    this.focus = new THREE.Vector3();
    this.resize();
  }

  rider(knight, coat, shade = this.shade()) {
    knight.viewDir.copy(this.near);
    knight.tilting = knight.riding = true;
    this.scene.add(knight.root);
    const horse = hobbyHorse(coat);
    horse.scale.setScalar(HORSE);
    this.scene.add(horse);
    const stub = { mode: 'idle', charge: 0, facing: new THREE.Vector3(), fall: null, hop: { t: 0, T: 1 }, modeTime: 0, score: {} };
    return { knight, horse, shade, stub, d: 0, x: 0, fallen: -1, from: 0, shown: false };
  }

  // Anything that comes round again further up the lists.
  roll(mesh, x, y, d) {
    this.scene.add(mesh);
    this.moving.push({ mesh, x, y, d });
    return mesh;
  }

  rail() {
    const bark = new THREE.MeshLambertMaterial({ map: this.stripe(), emissive: '#ffffff', emissiveMap: this.stripe(), emissiveIntensity: 0.3 });
    const plank = new THREE.BoxGeometry(POST, 0.34, 0.12);
    const wood = new THREE.MeshLambertMaterial({ map: texture('wood-stump'), emissive: '#ffb27a', emissiveMap: texture('wood-stump'), emissiveIntensity: 0.5 });
    const post = new THREE.CylinderGeometry(0.11, 0.13, 1, 10);
    const uv = post.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.52 + uv.getX(i) * 0.3, uv.getY(i));
    const along = put(new THREE.Vector3(), 0, 0, 1);
    for (let d = 0; d < SPAN; d += POST) {
      const p = this.roll(new THREE.Mesh(plank, bark), 0, 0.68, d + POST / 2);
      p.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), along);
      this.roll(new THREE.Mesh(post, wood), 0, 0.5, d);
    }
  }

  // Cloth over the rail, in the red and cream of the hero's tabard.
  stripe() {
    if (this.cloth) return this.cloth;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 32;
    const g = c.getContext('2d');
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#f3e6c4' : '#c43a26';
      g.fillRect(i * 32, 0, 32, 32);
    }
    g.fillStyle = 'rgba(70, 36, 12, 0.55)';
    g.fillRect(0, 0, 256, 2);
    g.fillRect(0, 28, 256, 4);
    this.cloth = new THREE.CanvasTexture(c);
    this.cloth.colorSpace = THREE.SRGBColorSpace;
    return this.cloth;
  }

  dress() {
    const rng = mulberry32(41);
    const add = (name, x, d, w) => {
      const it = this.stand(name, x, d, w);
      this.moving.push({ mesh: it.mesh, x, y: 0.02, d });
    };
    for (const side of [-1, 1]) {
      // Lances planted in the turf, each with its pennon.
      for (let d = 2; d < SPAN; d += 8) {
        const { shaft, pennon } = weaponFor('lance');
        const flag = new THREE.Group();
        flag.add(shaft, pennon);
        pennon.rotation.y = Math.atan2(-this.near.x, -this.near.z);
        flag.scale.setScalar(1.7);
        this.roll(flag, side * (EDGE - 0.25), 0, d);
      }
      for (let d = 0; d < SPAN; d += rng.range(3, 5)) {
        const name = ['d-tree', 'd-rock', 'd-hut', 'd-tree'][rng.int(0, 3)];
        add(name, side * rng.range(EDGE + 0.5, EDGE + 1), d, { 'd-tree': 1.7, 'd-rock': 0.95, 'd-hut': 1.8 }[name]);
      }
      for (let n = 0; n < 22; n++) {
        const name = ['d-tree', 'd-rock', 'd-hut', 'd-tree'][rng.int(0, 3)];
        add(name, side * rng.range(6, 26), rng.range(0, SPAN), { 'd-tree': 1.8, 'd-rock': 1, 'd-hut': 1.9 }[name]);
      }
      for (let n = 0; n < 18; n++) add(rng.chance(0.5) ? 'd-daisy' : 'd-daisy2', side * rng.range(0.6, 7), rng.range(0, SPAN), rng.range(0.32, 0.46));
    }
  }

  // Where to strike. It fills with gold as the lance gathers force.
  makeRing() {
    const flat = (geo, colour, opacity, order) => {
      const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, fog: false }));
      m.renderOrder = order;
      return m;
    };
    this.ring = new THREE.Group();
    this.fill = flat(new THREE.CircleGeometry(1, 48), '#ffcf3f', 0.75, 3);
    this.rim = flat(new THREE.RingGeometry(0.93, 1.1, 48), '#fff1c4', 1, 4);
    this.ring.add(flat(new THREE.RingGeometry(0.88, 1.18, 48), '#4a240b', 0.8, 2), this.rim, this.fill);
    this.scene.add(this.ring);
  }

  resize() {
    super.resize(CLOSE);
    if (this.focus) this.follow(0);
  }

  follow(jolt) {
    put(this.focus, 0, 0, this.camD + ((0.5 - FOOT) * this.tall) / SLOPE);
    this.lookFrom(jolt);
  }

  fresh(hero, rivals) {
    this.rivals = rivals;
    for (const r of rivals) heroModel(r.id);
    this.knight.setSkin(hero.skin, hero.id);
    for (const r of [this.me, ...this.riders]) {
      r.fallen = -1;
      r.shown = r === this.me;
      r.stub.fall = null;
      r.knight.onReset();
    }
    this.now = null;
    this.me.x = -LANE;
    this.effects.stars();
    this.shake = 0;
    this.camD = 0;
  }

  topple(rider, way) {
    rider.fallen = 0;
    rider.from = rider.d;
    rider.way = way;
    const back = put(new THREE.Vector3(), 0, 0, way);
    const face = back.clone().negate();
    rider.stub.mode = 'falling';
    rider.stub.fall = { t: 0, hang: 0, thud: 0.42, kind: 'edge', face, head: back, drop: false, wet: false };
    rider.starred = false;
  }

  puffAt(x, y, d, ...rest) {
    const p = put(this.v, x, y, d);
    this.effects.puff(p.x, p.y, p.z, ...rest);
  }

  onEvent(e) {
    if (e.type === 'rival') {
      const rider = this.riders[e.round % 2];
      const hero = this.rivals[e.round % this.rivals.length];
      rider.knight.setSkin(hero.skin, hero.id);
      this.scene.remove(rider.horse);
      rider.horse = hobbyHorse(e.round + 1);
      rider.horse.scale.setScalar(HORSE);
      this.scene.add(rider.horse);
      rider.knight.onReset();
      rider.stub.fall = null;
      rider.fallen = -1;
      rider.shown = true;
      rider.x = LANE;
      this.now = rider;
      if (this.me.fallen >= 0) {
        this.me.fallen = -1;
        this.me.stub.fall = null;
        this.knight.onReset();
        this.knight.onLand(true);
        this.effects.stars();
      }
    }
    if (e.type === 'thrust') this.knight.onStrike();
    if (e.type === 'hit') {
      this.topple(this.now, 1);
      this.puffAt(LANE * 0.6, 0.9, e.d, '#C9A97C', 8, 2.6, 0.11, 1.6, 0.5);
      if (e.perfect) {
        const p = put(this.v, LANE, 0, e.d);
        this.effects.perfect({ x: p.x, z: p.z, r: 1.7 }, '#FFFFFF');
        this.puffAt(LANE * 0.6, 1, e.d, '#FFD65A', 9, 3.2, 0.1, 2.4, 0.6);
      }
      this.shake = 0.5;
    }
    if (e.type === 'graze' || e.type === 'fall') this.now.knight.onStrike();
    if (e.type === 'graze') this.puffAt(0.4, 0.9, e.d, '#CFC8BC', 5, 1.8, 0.07, 1, 0.3);
    if (e.type === 'fall') {
      this.me.d = e.d;
      this.topple(this.me, -1);
      this.puffAt(-LANE * 0.6, 0.9, e.d, '#C9A97C', 9, 2.6, 0.12, 1.6, 0.5);
      this.shake = 1;
    }
  }

  // In the saddle it goes in bounds. Thrown, over the back of the horse and down.
  draw(rider, toward, dt, now, pace) {
    const { knight, horse, shade, stub } = rider;
    knight.root.visible = horse.visible = shade.visible = rider.shown;
    if (!rider.shown) return;
    put(stub.facing, 0, 0, toward);
    const at = this.w;
    if (rider.fallen >= 0) {
      const before = rider.fallen;
      rider.fallen += dt;
      const t = rider.fallen;
      stub.fall.t = t;
      const u = Math.min(1, t / 0.42);
      const d = rider.from + rider.way * 2.8 * (1 - (1 - u) ** 2);
      put(at, rider.x, 1.1 * 4 * u * (1 - u) * 0.7, d);
      put(shade.position, rider.x, 0.02, d + rider.way * 0.7);
      if (before < 0.42 && t >= 0.42) {
        this.puffAt(rider.x, 0.05, d + rider.way * 0.8, '#7E9B5C', 9, 1.7, 0.13, 1.1, 0.6);
        const p = put(this.v, rider.x, 0.62, d + rider.way * 1.05);
        this.effects.stars(p.x, p.y, p.z);
        put(at, rider.x, 0, d);
      }
      // The horse goes on a little without its rider, and lies down.
      const far = rider.from + toward * 3.2 * (1 - Math.exp(-t * 2.6));
      put(horse.position, rider.x + toward * 0.15, 0.12, far);
      horse.rotation.set(Math.min(1, t * 2.4) * 1.45, Math.atan2(-stub.facing.z, stub.facing.x), 0, 'YXZ');
    } else {
      const beat = Math.abs(Math.sin(rider.d * 0.62));
      const high = Math.min(0.42, pace * 0.05) * beat;
      put(at, rider.x, high, rider.d);
      put(shade.position, rider.x, 0.02, rider.d);
      horse.position.copy(at);
      horse.position.y += (knight.skin.lift || 0) * KNIGHT_SCALE;
      horse.rotation.set(0, Math.atan2(-stub.facing.z, stub.facing.x), 0.1 * (beat - 0.5), 'YXZ');
    }
    shade.scale.set(1.7, 1, 1.7);
    knight.update(stub, at.clone(), dt, now);
  }

  render(run, dt, now) {
    this.shape();
    this.me.d = run.d;
    this.camD += (run.d - this.camD) * (1 - Math.exp(-dt * 14));
    if (Math.abs(run.d - this.camD) > 6) this.camD = run.d;
    for (const m of this.moving) {
      const d = m.d + SPAN * Math.round((this.camD + 12 - m.d) / SPAN);
      put(m.mesh.position, m.x, m.y, d);
    }
    if (this.me.fallen < 0) {
      this.me.stub.mode = run.held !== null ? 'charging' : 'idle';
      this.me.stub.charge = run.force();
    }
    this.draw(this.me, 1, dt, now, run.speed);
    this.knight.setRally(run.streak >= JOUST.pay.most ? 1 : 0, dt);
    for (const r of this.riders) {
      if (r === this.now && run.rival) {
        r.d = run.rival.d;
        // His lance comes down as he nears.
        if (r.fallen < 0) {
          r.stub.mode = 'charging';
          r.stub.charge = THREE.MathUtils.clamp(1 - (run.rival.d - run.d - 4) / 9, 0, 1) * (run.rival.past ? 0 : 1);
        }
      } else if (r.shown && r.fallen < 0) r.d -= 6 * dt;
      if (r.shown && r.d < this.camD - 14 && r.fallen < 0) r.shown = false;
      this.draw(r, -1, dt, now, 7);
    }

    const { rival } = run;
    this.ring.visible = !!rival && !rival.past && this.me.fallen < 0;
    if (this.ring.visible) {
      put(this.ring.position, LANE, 0.04, run.d + JOUST.mark);
      const force = run.force();
      const off = Math.abs(rival.d - run.d - JOUST.mark);
      const perfect = off <= JOUST.perfect && force >= JOUST.least;
      // It beats while a learner is to let go.
      this.ring.scale.setScalar(run.how() === 'now' ? 1.12 + 0.12 * Math.sin(now * 11) : 1);
      this.fill.scale.setScalar(Math.max(0.001, force * 0.92));
      this.fill.material.color.set(perfect ? GREEN : force >= JOUST.least ? '#ffcf3f' : '#f3e6c4');
      this.rim.material.color.set(perfect ? GREEN : off <= JOUST.hit ? '#ffcf3f' : '#fff1c4');
    }
    this.follow(0);
    this.finish(dt, now);
  }
}
