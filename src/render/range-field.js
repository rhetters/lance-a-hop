import * as THREE from 'three';
import { RANGE } from '../data/dailies.js';
import { mulberry32 } from '../sim/rng.js';
import { Field, SLOPE, put } from './field.js';
import { Knight } from './knight.js';
import { Quiver } from './quiver.js';

// How far up the screen the line is that the heroes stand on, and how much of it the panel covers for whoever looks on.
const FOOT = 0.13;
const WEAPONS = 4;
// How high a weapon leaves the hand.
const HAND = 1.3;
const SHOW = 0.9;
// The painted board, measured in the radius of its rings: how wide it is, how far its feet are under their middle, and how far
// the wood reaches to the side, down and up.
const BOARD = { wide: 2.5, foot: 2.43, wood: [1.19, -1.5, 1.52] };
// So far towards the eye, nothing is hidden behind a board. It does not move anything on the screen.
const FRONT = 24;

// The Targets: four rails across a meadow, a painted board sliding upright on each, and the heroes side by side before them.
// Friends throw at the same targets, and nobody's hit takes anything from another. It answers to the words of CourseField.
export class RangeField extends Field {
  constructor(view) {
    super(view);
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
    this.aim.scale.setScalar(0.3);
    this.dots.position.copy(this.near).multiplyScalar(FRONT);
    // It faces the eye, as the boards do.
    this.aim.quaternion.copy(this.facing).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    // How a weapon sticks in a board: from the hero, up and in.
    this.into = this.up.clone().multiplyScalar(0.8).addScaledVector(this.near, -0.6).normalize();
    this.resize();
  }

  dress() {
    const rng = mulberry32(31);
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
    this.boards = RANGE.tracks.map(({ d, r }) => {
      // Its feet, on the two rails.
      const foot = d - (BOARD.foot * r) / SLOPE;
      for (const at of [0.12, 0.62]) box(2 * RANGE.wide + 2, 0.08, 0.1, 0, 0.04, foot + at * r, wood);
      for (let x = -RANGE.wide - 0.6; x <= RANGE.wide + 0.6; x += 0.85) box(0.16, 0.04, r * 0.95, x, 0.02, foot + 0.37 * r, dark);
      const { mesh } = this.stand('target', 0, foot, BOARD.wide * r);
      const shade = this.shade();
      shade.scale.set(r * 3.4, 1, r * 1.5);
      return { mesh, shade, foot, x: 0, jolt: 0, riders: [] };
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
      if (this.boards.some((b) => Math.abs(b.foot + 0.3 - d) < 0.9)) continue;
      this.stand(rng.chance(0.5) ? 'd-daisy' : 'd-daisy2', rng.range(-5, 5), d, rng.range(0.32, 0.46));
    }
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

  // Where the points of the last throw are told, or the hero.
  spot() {
    const { x, d } = this.hit || { x: this.run?.x || 0, d: RANGE.stand };
    return this.project(x, 0.9, d);
  }

  levelUp() {
    const { x, z } = this.at;
    this.effects.levelUp({ x, z, r: 1 });
  }

  // Which board a throw is seen to strike, on the rings or on the wood about them, or -1.
  boardAt({ x, d }) {
    const [side, down, up] = BOARD.wood;
    return RANGE.tracks.findIndex((t, i) => {
      const over = ((d - t.d) * SLOPE) / t.r;
      return Math.abs(x - this.boards[i].x) < side * t.r && over > down && over < up;
    });
  }

  // A weapon that has struck goes along with its board, also where it wins nothing.
  struck(quiver, e, much) {
    const i = e.type === 'land' ? e.track : this.boardAt(e);
    if (i < 0) {
      const p = put(new THREE.Vector3(), e.x, -0.2, e.d);
      quiver.stick(p, SHOW);
      this.effects.puff(p.x, 0.05, p.z, '#7E9B5C', 6, 1.2, 0.1, 0.9, 0.45);
      return;
    }
    const board = this.boards[i];
    const spot = new THREE.Vector3();
    board.riders = board.riders.filter((r) => r.until > this.time);
    board.riders.push({ spot, off: e.off ?? e.x - board.x, up: BOARD.foot * RANGE.tracks[i].r + (e.d - RANGE.tracks[i].d) * SLOPE, until: this.time + SHOW });
    this.place(board);
    quiver.stick(spot, SHOW, this.into);
    board.jolt = 1;
    const p = this.v.copy(spot).addScaledVector(this.near, 1);
    this.effects.puff(p.x, p.y, p.z, '#C99A5B', much ? 8 : 5, 1.6, 0.08, 1.2, 0.4);
    if (e.kind === 'perfect' && much) this.effects.puff(p.x, p.y, p.z, '#FFE173', 14, 2.6, 0.12, 2, 0.6);
  }

  // Where a board stands now, shaken by a hit, and the weapons in it.
  place({ mesh, shade, foot, x, jolt, riders }) {
    const at = x + (jolt > 0.02 ? 0.09 * jolt * Math.sin(jolt * 22) : 0);
    put(mesh.position, at, 0.02, foot);
    put(shade.position, at, 0.03, foot + 0.2);
    for (const r of riders) put(r.spot, at + r.off, 0.02, foot).addScaledVector(this.up, r.up).addScaledVector(this.near, 0.1);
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
    put(this.from, run.x, HAND, RANGE.stand).addScaledVector(this.near, FRONT);
    for (const t of run.thrown) quiver.fly(this.from, put(this.v, run.x, 0, t.d).addScaledVector(this.near, FRONT), 1 - t.left / t.long, 0.6 + 0.08 * (t.d - RANGE.stand));
    quiver.rest(dt);
  }

  render(run, dt, now, alpha = 1) {
    this.run = run;
    this.time = now;
    this.shape();
    this.boards.forEach((board, i) => {
      board.x = run.at(run.tracks[i], run.over ? 0 : (alpha - 1) / 60);
      board.jolt *= Math.exp(-dt * 7);
      this.place(board);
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
    this.aim.position.addScaledVector(this.near, FRONT);
    this.finish(dt, now);
  }
}
