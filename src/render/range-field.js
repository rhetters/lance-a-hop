import * as THREE from 'three';
import { SCENE } from '../data/config.js';
import { RANGE } from '../data/dailies.js';
import { mulberry32 } from '../sim/rng.js';
import { targetMaterial } from './course-road.js';
import { Field, SLOPE, put } from './field.js';
import { Knight } from './knight.js';
import { paintedPlatform } from './painted.js';
import { Quiver } from './quiver.js';

// How far up the screen the line is that the heroes stand on, and how much of it the panel covers for whoever looks on.
const FOOT = 0.13;
const WEAPONS = 4;
// How high a weapon leaves the hand.
const HAND = 1.3;
const SHOW = 0.9;

// The Targets: four rails across a meadow, a drum of straw sliding on each, and the heroes side by side before them.
// Friends throw at the same targets, and nobody's hit takes anything from another. It answers to the words of CourseField.
export class RangeField extends Field {
  constructor(view) {
    super(view);
    this.grass.position.y = SCENE.hazardY;
    this.others = [];
    this.company = [];
    this.watch = null;
    this.run = null;
    this.hit = null;
    this.focus = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.from = new THREE.Vector3();
    this.quiver = new Quiver(this, WEAPONS);
    this.dress();
    this.makeAim();
    // The gold is small, so the ring that aims at it is, too.
    this.aim.scale.setScalar(0.42);
    this.resize();
  }

  dress() {
    const rng = mulberry32(31);
    const { geometry } = paintedPlatform(0, 'shieldStand');
    const material = targetMaterial();
    const wood = new THREE.MeshLambertMaterial({ color: '#8a5a30', emissive: '#8a5a30', emissiveIntensity: 0.25 });
    const dark = new THREE.MeshLambertMaterial({ color: '#5f3a1c', emissive: '#5f3a1c', emissiveIntensity: 0.2 });
    // Along the rails, which run across the screen.
    const turn = -Math.PI / 4;
    const box = (w, h, long, x, y, d, m) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, long), m);
      mesh.rotation.y = turn;
      put(mesh.position, x, y, d);
      this.scene.add(mesh);
    };
    this.drums = RANGE.tracks.map(({ d, r }) => {
      for (const side of [-0.4, 0.4]) box(2 * RANGE.wide + 2, 0.1, 0.12, 0, SCENE.hazardY + 0.07, d + side * r, wood);
      for (let x = -RANGE.wide - 0.6; x <= RANGE.wide + 0.6; x += 0.85) box(0.2, 0.05, r * 1.5, x, SCENE.hazardY + 0.03, d, dark);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.scale.set(r, 0.8, r);
      const shade = this.shade();
      shade.scale.set(r * 3, 1, r * 3);
      this.scene.add(mesh);
      return { mesh, shade, dip: 0 };
    });
    // The line to stand behind.
    box(2 * RANGE.wide + 1, 0.05, 0.14, 0, 0.0, RANGE.stand + 0.8, wood);
    for (const side of [-1, 1]) {
      for (let d = 0; d < 30; d += rng.range(2.4, 3.6)) {
        const [name, w] = [['d-tree', 1.9], ['f-hay', 1.4], ['d-fence', 1.5], ['d-rock', 1]][rng.int(0, 3)];
        this.stand(name, side * rng.range(6.6, 9.5), d, w);
      }
    }
    for (let n = 0; n < 30; n++) {
      const d = rng.range(3.5, 28);
      if (RANGE.tracks.some((t) => Math.abs(t.d - d) < t.r + 0.6)) continue;
      this.stand(rng.chance(0.5) ? 'd-daisy' : 'd-daisy2', rng.range(-5, 5), d, rng.range(0.32, 0.46));
    }
    for (const it of this.standing) it.mesh.position.y = SCENE.hazardY + 0.02;
  }

  bring(heroes) {
    while (this.others.length < heroes.length) {
      const knight = new Knight();
      knight.viewDir.copy(this.near);
      this.scene.add(knight.root);
      this.others.push({ knight, shade: this.shade(), quiver: new Quiver(this, WEAPONS), at: new THREE.Vector3(), id: null, stub: { ...this.stub, facing: new THREE.Vector3() } });
    }
    this.others.forEach((o, i) => {
      const hero = heroes[i];
      if (hero && o.id !== hero.id) {
        o.id = hero.id;
        o.knight.setSkin(hero.skin, hero.id);
        o.quiver.arm(hero.id);
      }
      o.quiver.clear();
      o.knight.onReset();
    });
  }

  fresh(hero) {
    if (this.heroId !== hero.id) {
      this.heroId = hero.id;
      this.knight.setSkin(hero.skin, hero.id);
      this.quiver.arm(hero.id);
    }
    this.knight.onReset();
    this.quiver.clear();
    this.effects.stars();
    this.shake = 0;
    this.run = null;
  }

  resize() {
    super.resize();
    this.focus = put(this.focus || new THREE.Vector3(), 0, 0, RANGE.stand + ((0.5 - FOOT) * this.tall) / SLOPE);
    this.lookFrom(0);
  }

  lookFrom(jolt) {
    super.lookFrom(jolt);
    this.grass.position.y = SCENE.hazardY;
  }

  // Where the points of the last throw are told, or the hero.
  spot() {
    const { x, d } = this.hit || { x: this.run?.x || 0, d: RANGE.stand };
    return this.project(x, 0.9, d);
  }

  levelUp() {
    const { x, z } = this.at;
    this.effects.levelUp({ x, z, r: 1 });
  }

  // A weapon that has struck goes along with its target.
  struck(quiver, e, much) {
    if (e.type === 'miss') {
      const p = put(new THREE.Vector3(), e.x, SCENE.hazardY - 0.2, e.d);
      quiver.stick(p, SHOW);
      this.effects.puff(p.x, SCENE.hazardY + 0.05, p.z, '#7E9B5C', 6, 1.2, 0.1, 0.9, 0.45);
      return;
    }
    const drum = this.drums[e.track];
    const { d } = RANGE.tracks[e.track];
    const spot = new THREE.Vector3();
    drum.riders = (drum.riders || []).filter((r) => r.until > this.time);
    drum.riders.push({ spot, off: e.off, up: e.d - d, until: this.time + SHOW });
    quiver.stick(spot, SHOW);
    drum.dip = 0.16;
    const p = put(this.v, e.x, 0, e.d);
    this.effects.puff(p.x, 0.1, p.z, '#E5C06A', much ? 9 : 5, 1.8, 0.09, 1.6, 0.45);
    if (e.kind === 'perfect' && much) this.effects.perfect({ x: p.x, z: p.z, r: 0.9 }, '#FFFFFF');
  }

  onEvent(e) {
    if (e.type === 'throw') {
      this.knight.onRelease();
      this.knight.onLand(false);
    }
    if (e.type !== 'land' && e.type !== 'miss') return;
    this.hit = e;
    this.struck(this.quiver, e, true);
  }

  onRival(i, e) {
    const o = this.others[i];
    if (e.type === 'throw') {
      o.knight.onRelease();
      o.knight.onLand(false);
    }
    if (e.type === 'land' || e.type === 'miss') this.struck(o.quiver, e, false);
  }

  over(i) {
    const o = this.others[i];
    if (!o?.knight.root.visible) return null;
    const v = this.w.copy(o.at).addScaledVector(this.up, 1.75).project(this.camera);
    const wide = this.canvas.clientWidth;
    return { x: Math.max(62, Math.min(wide - 62, (v.x * 0.5 + 0.5) * wide)), y: (-v.y * 0.5 + 0.5) * this.canvas.clientHeight };
  }

  drawHero(run, { knight, shade, quiver, stub, at }, dt, now) {
    const aiming = run.mode === 'charging';
    stub.mode = run.over ? run.mode : aiming ? 'charging' : 'idle';
    stub.charge = run.charge;
    stub.modeTime = run.modeTime;
    if (run.finished) put(stub.facing, 0, 0, -1);
    else put(stub.facing, 0, 0, 1);
    put(at, run.x, 0, RANGE.stand);
    knight.update(stub, at, dt, now);
    knight.lance.visible = run.mode !== 'landing';
    shade.position.set(at.x, 0.02, at.z);
    shade.scale.set(1.3, 1, 1.3);
    quiver.begin();
    put(this.from, run.x, HAND, RANGE.stand);
    for (const t of run.thrown) quiver.fly(this.from, put(this.v, run.x, 0.1, t.d), 1 - t.left / t.long, 0.6 + 0.08 * (t.d - RANGE.stand));
    quiver.rest(dt);
  }

  render(run, dt, now, alpha = 1) {
    this.run = run;
    this.time = now;
    this.shape();
    this.drums.forEach((drum, i) => {
      const { d } = RANGE.tracks[i];
      const x = run.at(run.tracks[i], run.over ? 0 : (alpha - 1) / 60);
      drum.dip *= Math.exp(-dt * 11);
      put(drum.mesh.position, x, -drum.dip, d);
      put(drum.shade.position, x + 0.12, SCENE.hazardY + 0.02, d - 0.1);
      for (const r of drum.riders || []) put(r.spot, x + r.off, -0.2 - drum.dip, d + r.up);
    });
    this.drawHero(run, { knight: this.knight, shade: this.heroShade, quiver: this.quiver, stub: this.stub, at: this.at }, dt, now);
    this.others.forEach((o, i) => {
      const it = this.company[i];
      o.knight.root.visible = o.shade.visible = !!it && !it.hidden;
      if (o.knight.root.visible) this.drawHero(it.run, o, dt, now);
      else o.quiver.begin();
    });
    const d = run.reach();
    this.drawAim(d === null ? null : { x: run.x, d }, RANGE.stand, run.x);
    this.finish(dt, now);
  }
}
