import * as THREE from 'three';
import { DRAGON } from '../data/side-quests.js';
import { mulberry32 } from '../sim/rng.js';
import { Castle } from './castle.js';
import { Dragon, bolt } from './dragon.js';
import { Field, SLOPE, put } from './field.js';
import { texture } from './painted.js';

// The field of Slay a Dragon: the courtyard at the foot of the screen, the wall across it, and the dragon beyond.
const BOLTS = 8;
const STONES = 26;
const BURSTS = 5;
// How much of the world is in sight from top to bottom, and how far up the screen its foot is: from the towers, and at the
// dragon's feet. On a wide screen there is no need for more.
const FAR = { tall: 25.5, foot: -3 };
const NEAR = { tall: 18.5, foot: 2.6 };
// The least across the screen, so that both towers stay in sight.
const ACROSS = 11.8;

function burstTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const star = (r, inner, colour, turn) => {
    g.fillStyle = colour;
    g.beginPath();
    for (let i = 0; i < 20; i++) {
      const k = i % 2 ? inner : r * (i % 4 ? 0.82 : 1);
      const a = (i / 20) * Math.PI * 2 + turn;
      g.lineTo(64 + Math.cos(a) * k, 64 + Math.sin(a) * k);
    }
    g.fill();
  };
  star(62, 34, '#8a1f0a', 0);
  star(56, 30, '#ff7a1c', 0);
  star(43, 23, '#ffcf3f', 0.1);
  star(27, 15, '#fffbe2', 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255, 246, 190, 1)');
  fade.addColorStop(0.35, 'rgba(255, 178, 50, 0.85)');
  fade.addColorStop(1, 'rgba(255, 80, 10, 0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class DragonField extends Field {
  constructor(view) {
    super(view);
    this.still = () => view.reduceMotion;
    // Across the screen is x here, and up the field is -z.
    this.yard = new THREE.Group();
    this.yard.rotation.y = -Math.PI / 4;
    this.scene.add(this.yard);
    this.castle = new Castle(this.shade);
    this.yard.add(this.castle.group);
    this.dragon = new Dragon();
    this.dragon.root.position.set(0, 0, -DRAGON.at);
    this.yard.add(this.dragon.root);
    this.dragonShade = this.shade();
    put(this.dragonShade.position, 0.3, 0.03, DRAGON.at);
    this.dragonShade.scale.set(9, 1, 7);
    this.scene.fog.near += 14;
    this.scene.fog.far += 30;

    const flying = (map, order) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
      mesh.quaternion.copy(this.facing);
      mesh.renderOrder = order;
      mesh.visible = false;
      this.scene.add(mesh);
      return mesh;
    };
    this.bursts = Array.from({ length: BURSTS }, () => ({ mesh: flying(this.star ||= burstTexture(), 7), t: 1, size: 1, long: 1 }));
    this.glow = flying(glowTexture(), 5);
    this.breath = [0, 1, 2].map(() => this.flame(this.scene));
    this.ball = new THREE.Group();
    const halo = flying(this.glow.material.map, 5);
    halo.scale.setScalar(4.2);
    halo.visible = true;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 16), new THREE.MeshBasicMaterial({ color: '#ffe07a', fog: false }));
    const crust = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 16), new THREE.MeshBasicMaterial({ color: '#ff7a1c', transparent: true, opacity: 0.75, fog: false }));
    this.tongues = Array.from({ length: 9 }, () => this.flame(this.ball));
    this.ball.add(halo, core, crust);
    this.scene.add(this.ball);
    this.bolts = Array.from({ length: BOLTS }, () => {
      const mesh = bolt();
      const fire = this.flame(this.scene);
      this.yard.add(mesh);
      return { mesh, fire };
    });
    this.makeStones();
    this.fires = [-1, 1].flatMap((side) => [[-0.9, 0.7, 1.5], [0.2, 1.1, 2], [1, 0.5, 1.3]].map(([dx, dy, size], i) => {
      const mesh = this.flame(this.scene);
      put(mesh.position, side * 4 + dx, dy, 9.2).addScaledVector(this.near, 4);
      return { mesh, size, side, i };
    }));
    this.dress();
    this.focus = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.zoom = 0;
    this.side = 0;
    this.veil = 1;
    this.resize();
  }

  dress() {
    const rng = mulberry32(93);
    for (const side of [-1, 1]) {
      // Charred trees near the dragon, green ones farther off.
      for (const [x, d, w] of [[6.1, 15.2, 1.9], [7.6, 20.5, 2.3], [5.3, 25.5, 2.1]]) this.stand('c-tree', side * x + rng.range(-0.4, 0.4), d, w);
      for (let n = 0; n < 26; n++) {
        const name = ['d-tree', 'd-rock', 'd-tree', 'd-hut'][rng.int(0, 3)];
        this.stand(name, side * rng.range(9, 24), rng.range(12, 40), { 'd-tree': 1.9, 'd-rock': 1.1, 'd-hut': 1.9 }[name]);
      }
      for (let n = 0; n < 9; n++) this.stand(rng.chance(0.5) ? 'd-daisy' : 'd-daisy2', side * rng.range(3, 9), rng.range(11.5, 15), rng.range(0.32, 0.46));
      for (let n = 0; n < 10; n++) this.stand(['d-tree', 'd-rock'][rng.int(0, 1)], side * rng.range(9.5, 22), rng.range(-6, 7), 1.8);
    }
    for (let n = 0; n < 16; n++) this.stand(rng.chance(0.7) ? 'd-tree' : 'd-rock', rng.range(-6, 6), rng.range(27, 40), 1.9);
  }

  // What flies about when a tower goes: blocks of stone, and a few planks.
  makeStones() {
    const cube = new THREE.BoxGeometry(1, 1, 1);
    const uv = cube.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.55 + uv.getX(i) * 0.12, 0.62 + uv.getY(i) * 0.14);
    const map = texture('wall-walk');
    const stone = new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.35 });
    const plank = new THREE.MeshLambertMaterial({ color: '#a5682f', emissive: '#a5682f', emissiveIntensity: 0.25 });
    const rng = mulberry32(8);
    this.stones = [0, 1].map(() => Array.from({ length: STONES / 2 }, (_, i) => {
      const wood = i % 4 === 3;
      const mesh = new THREE.Mesh(cube, wood ? plank : stone);
      if (wood) mesh.scale.set(0.16, 0.12, rng.range(0.7, 1.1));
      else mesh.scale.set(rng.range(0.45, 0.8), rng.range(0.35, 0.55), rng.range(0.45, 0.7));
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, v: new THREE.Vector3(), spin: new THREE.Vector3(), low: mesh.scale.y / 2, flies: false };
    }));
  }

  fresh(hero) {
    if (this.heroId !== hero.id) {
      this.away();
      this.heroId = hero.id;
      this.knight.setSkin(hero.skin, hero.id);
    }
    this.away();
    this.knight.onReset();
    this.effects.stars();
    this.dragon.reset();
    this.laid = null;
    this.shake = 0;
    this.zoom = 0;
    this.side = 0;
    this.veil = 1;
    for (const b of this.bursts) b.t = 1;
    for (const s of this.stones.flat()) s.mesh.visible = s.flies = false;
    this.starred = 0;
    this.sooty = 0;
  }

  // The hero's paint is shared with every other scene, and must not stay sooty.
  away() {
    this.soot(0);
  }

  soot(u) {
    const { model } = this.knight;
    if (model) model.material.color.setScalar(1 - 0.82 * u);
    if (model && u) model.material.emissiveIntensity = 0.02;
  }

  // Between how it looks from the towers, 0, and at the dragon's feet, 1.
  frame() {
    const u = this.zoom * this.zoom * (3 - 2 * this.zoom);
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    const mix = (k) => FAR[k] + (NEAR[k] - FAR[k]) * u;
    this.tall = Math.max(mix('tall'), (ACROSS * (1 - 0.2 * u)) / aspect);
    const w = this.tall * aspect;
    Object.assign(this.camera, { left: -w / 2, right: w / 2, top: this.tall / 2, bottom: -this.tall / 2 });
    this.camera.updateProjectionMatrix();
    put(this.focus, 0, 0, (mix('foot') + this.tall / 2) / SLOPE);
  }

  resize() {
    if (!this.focus) return;
    this.frame();
    this.lookFrom(0);
  }

  burst(at, size, long = 0.22) {
    const b = this.bursts.reduce((a, c) => (c.t / c.long > a.t / a.long ? c : a));
    b.t = 0;
    b.size = size;
    b.long = long;
    b.mesh.position.copy(at).addScaledVector(this.near, 6);
    b.mesh.rotateZ(1.3);
  }

  // Where a blow lands on the belly: somewhere else each time.
  belly(n) {
    const [a, b] = [Math.sin(n * 2.4), Math.cos(n * 3.7)];
    return put(this.w, a * 0.7, DRAGON.chest + b * 0.75, DRAGON.at - 1.4);
  }

  rumble(by) {
    this.shake = this.still() ? 0 : Math.max(this.shake, by);
  }

  // A tower flies apart, thrown back from the fire.
  topple(i) {
    this.castle.fall(i);
    const rng = mulberry32(77 + i);
    const x = i ? 4 : -4;
    for (const s of this.stones[i]) {
      s.mesh.visible = s.flies = true;
      const a = rng.range(0, Math.PI * 2);
      put(s.mesh.position, x + Math.cos(a) * 1.1, rng.range(1.6, 3.8), 9.6 + Math.sin(a) * 1.1);
      // Mostly away from the way to the gate.
      put(s.v, (i ? 1 : -1) * rng.range(-0.6, 4.5), rng.range(4, 9), Math.sin(a) * 2.2 - rng.range(0.5, 4));
      s.spin.set(rng.range(-9, 9), rng.range(-9, 9), rng.range(-9, 9));
    }
  }

  onEvent(e) {
    const { effects } = this;
    if (e.type === 'release') this.knight.onRelease();
    if (e.type === 'landed') {
      const perfect = e.kind === 'perfect';
      this.knight.onLand(perfect);
      const p = put(this.v, e.x, e.y, e.z);
      effects.puff(p.x, p.y, p.z, '#CFC8BC', 6, 1.3, 0.07, 0.5, 0.35);
      if (perfect) {
        effects.perfect({ x: p.x, z: p.z, r: e.r }, '#FFFFFF');
        effects.rings.at((effects.nextRing + effects.rings.length - 1) % effects.rings.length).mesh.position.y = p.y + 0.04;
        effects.puff(p.x, p.y + 0.3, p.z, '#FFA63A', 9, 2.2, 0.11, 2.6, 0.6);
      }
    }
    if (e.type === 'back') this.knight.onRelease();
    if (e.type === 'step') {
      this.knight.onLand(false);
      const p = put(this.v, e.x, e.y, e.z);
      effects.puff(p.x, p.y, p.z, '#CFC8BC', 4, 1.1, 0.06, 0.5, 0.3);
    }
    if (e.type === 'splash') {
      // Dust goes up from the middle of the body, and the stars come out round the head.
      effects.puff(e.x + e.hx * 0.7, 0.05, e.z + e.hz * 0.7, '#C9B183', 9, 1.6, 0.13, 1.1, 0.6);
      effects.stars(e.x + e.hx * 1.05, e.kind === 'edge' ? 0.62 : 0.72, e.z + e.hz * 1.05);
      this.rumble(1);
    }
    if (e.type === 'rise' || e.type === 'up') {
      effects.stars();
      this.knight.onReset();
      this.knight.onLand(false);
    }
    if (e.type === 'shot') {
      if (e.part < 2) this.castle.towers[e.part].since = 0;
      else this.knight.onStrike();
      if (e.part < 2) this.knight.onLand(false);
    }
    if (e.type === 'hit') {
      this.dragon.onHit(e.burns);
      const at = this.belly(this.blows = (this.blows || 0) + 1);
      this.burst(at, e.burns ? 2.6 : 1.7);
      effects.puff(at.x, at.y, at.z, e.burns ? '#FF9A2A' : '#FFE07A', e.burns ? 6 : 3, 2.8, 0.1, 2.2, 0.4);
      this.rumble(e.burns ? 0.45 : 0.22);
    }
    if (e.type === 'blow') {
      this.dragon.onBlow();
      this.rumble(0.8);
    }
    if (e.type === 'blast') {
      const p = e.part < 2 ? put(this.w, e.part ? 4 : -4, 2.8, 9.6) : put(this.w, e.x, 1, e.z);
      this.burst(p, 9, 0.42);
      this.burst(put(this.v, 0, 0, 0).add(p).addScaledVector(this.up, 1), 5.5, 0.55);
      effects.puff(p.x, p.y, p.z, '#FFA63A', 12, 5, 0.3, 4, 0.8);
      effects.puff(p.x, p.y, p.z, '#5A4E4A', 12, 3.2, 0.36, 3.4, 1.2);
      if (e.part < 2) this.topple(e.part);
      this.shake = this.still() ? 0 : 2.4;
    }
    if (e.type === 'crash') {
      const p = put(this.v, e.x, e.y, e.z);
      effects.puff(p.x, p.y, p.z, '#C9B183', 10, 2, 0.14, 1.2, 0.6);
      effects.stars(p.x, p.y + 0.75, p.z);
      this.rumble(1);
    }
    if (e.type === 'slain') {
      this.dragon.slain = 0;
      this.burst(put(this.w, 0, DRAGON.chest, DRAGON.at - 1.4), 8, 0.4);
      this.rumble(1.2);
      this.fell = false;
    }
  }

  drawHero(run, dt, now, alpha) {
    const { stub, at } = this;
    const { x, y, z } = run.pos;
    const { prev } = run;
    const a = run.mode === 'playing' ? alpha : 1;
    put(at, prev.x + (x - prev.x) * a, prev.y + (y - prev.y) * a, prev.z + (z - prev.z) * a);
    put(stub.facing, run.facing.x, 0, run.facing.z);
    stub.charge = run.charge;
    stub.modeTime = run.moveTime;
    stub.hop = run.hop;
    stub.fall = null;
    stub.mode = run.move;
    const back = stub.facing.clone().negate();
    if (run.move === 'falling') stub.fall = run.fall;
    if (run.move === 'leaving') stub.mode = 'flying';
    if (run.move === 'thrown' || run.move === 'burnt') {
      stub.mode = 'falling';
      stub.fall = { t: run.moveTime, hang: 0, thud: run.move === 'thrown' ? DRAGON.thrown : 0.5, kind: 'edge', face: put(new THREE.Vector3(), 0, 0, 1), head: back };
    }
    if (run.move === 'won') stub.mode = 'grail';
    this.knight.update(stub, at, dt, now);
    // Head over heels on the way.
    if (run.move === 'thrown') this.knight.root.rotation.z += Math.PI * 2 * Math.min(1, run.moveTime / DRAGON.thrown);
    this.knight.setRally(Math.min(1, (run.score.rallyLeft ? 1 : 0) + run.burning / 4 + run.combo / 30), dt);
    // Whoever is hit is black with soot, and it comes off once they are up again.
    const burnt = ['burnt', 'thrown'].includes(run.move);
    this.sooty = burnt ? Math.min(1, run.moveTime * 8) : Math.max(0, this.sooty - dt * 2);
    this.soot(this.sooty);
    if (run.move === 'burnt' && run.moveTime > 0.5 && !this.starred) {
      this.starred = 1;
      this.effects.stars(at.x, at.y + 0.7, at.z);
    }
    if (burnt && Math.floor(now * 14) !== this.smoked) {
      this.smoked = Math.floor(now * 14);
      this.effects.puff(at.x, at.y + 0.5, at.z, '#5A4E4A', 1, 0.3, 0.16, 2.4, 0.9);
    }
    // On whatever is under the feet.
    const list = run.ways[run.part];
    const under = list.find((p) => Math.hypot(p.x - x, p.z - z) < p.r);
    const floor = under ? under.h : 0;
    put(this.heroShade.position, x, floor + 0.03, z);
    // Under the body of one who lies there.
    if (run.fall?.down) this.heroShade.position.set(at.x + run.fall.head.x * 0.65, 0.03, at.z + run.fall.head.z * 0.65);
    this.heroShade.scale.setScalar(run.fall?.down ? 1.9 : 1.25);
    this.heroShade.material.opacity = 0.7 * Math.max(0.25, 1 - Math.max(0, y - floor) * 0.3);
    this.heroShade.renderOrder = 3;
  }

  drawBolts(run) {
    this.bolts.forEach(({ mesh, fire }, i) => {
      const shot = run.part < 2 && run.shots[i];
      mesh.visible = !!shot;
      fire.visible = !!shot && shot.burns;
      if (!shot) return;
      const u = 1 - shot.left / shot.whole;
      const side = run.part ? 4 : -4;
      const from = this.v.set(side, DRAGON.ways[0].at(-1).h + 0.85, -10.6);
      const to = this.w.set(0, DRAGON.chest + 0.2, -DRAGON.at + 1.3);
      mesh.position.lerpVectors(from, to, u);
      mesh.position.y += 0.9 * 4 * u * (1 - u);
      mesh.rotation.set(0.35 * (1 - 2 * u), Math.atan2(from.x - to.x, from.z - to.z), 0, 'YXZ');
      if (!fire.visible) return;
      this.yard.localToWorld(fire.position.copy(mesh.position)).addScaledVector(this.up, -0.35).addScaledVector(this.near, 0.6);
      fire.scale.set(1.1, 1.6, 1);
    });
  }

  drawFire(run, dt, now) {
    const flame = this.drawn;
    const mouth = this.dragon.mouth(this.v).addScaledVector(this.near, 1.2);
    const glows = flame > 0.02;
    this.glow.visible = glows;
    this.glow.position.copy(mouth);
    this.glow.scale.setScalar((0.6 + 3.4 * flame ** 1.6) * (1 + 0.08 * Math.sin(now * 21)));
    this.breath.forEach((mesh, i) => {
      const size = Math.max(0, flame - 0.25 - i * 0.12) * 2.4;
      mesh.visible = glows && size > 0.05;
      mesh.position.copy(mouth).addScaledVector(this.near, 0.3).addScaledVector(this.up, -0.25);
      put(this.w, [0, -0.42, 0.42][i], 0, 0);
      mesh.position.add(this.w);
      this.lick({ mesh, size }, now, i * 2.3);
    });
    if (glows && flame > 0.35 && Math.floor(now * 5) !== this.sparked) {
      this.sparked = Math.floor(now * 5);
      this.effects.puff(mouth.x, mouth.y, mouth.z, flame > 0.75 ? '#FF9A2A' : '#7a6a62', 2, 0.8, 0.08 + 0.09 * flame, 2.2, 0.6);
    }

    this.ball.visible = run.ball !== null;
    if (this.ball.visible) {
      const u = Math.min(1, run.ball / DRAGON.ball);
      // It takes a moment to leave the mouth, and then comes fast.
      const go = Math.max(0, (u - 0.18) / 0.82) ** 1.35;
      const to = run.part < 2 ? put(this.w, run.part ? 4 : -4, 2.9, 9.8) : this.w.copy(this.at).addScaledVector(this.up, 0.5);
      this.ball.position.copy(mouth).lerp(to, go);
      this.ball.position.y += (run.part < 2 ? 1.7 : 0.4) * 4 * go * (1 - go);
      this.ball.position.addScaledVector(this.near, 3);
      this.ball.scale.setScalar(0.35 + 0.85 * Math.min(1, u * 2.4));
      this.tongues.forEach((mesh, i) => {
        const a = (i / this.tongues.length) * Math.PI * 2 + now * 3;
        mesh.position.copy(this.up).multiplyScalar(-0.55 + 0.5 * Math.sin(a)).addScaledVector(this.near, 0.8);
        put(this.w, Math.cos(a) * 0.6, 0, 0);
        mesh.position.add(this.w);
        this.lick({ mesh, size: 1.5 + 0.4 * (i % 3) }, now, i * 1.7);
      });
      if (Math.floor(now * 40) !== this.trailed) {
        this.trailed = Math.floor(now * 40);
        const p = this.ball.position;
        this.effects.puff(p.x, p.y, p.z, this.trailed % 2 ? '#FFA63A' : '#6b5a52', 2, 0.7, 0.2, 0.8, 0.5);
      }
    }
    for (const f of this.fires) {
      const burnt = !this.castle.towers[f.side < 0 ? 0 : 1].whole.visible;
      f.mesh.visible = burnt;
      if (burnt) this.lick(f, now, f.i * 2 + f.side);
    }
  }

  drawStones(dt) {
    for (const s of this.stones.flat()) {
      if (!s.flies) continue;
      s.v.y -= 19 * dt;
      s.mesh.position.addScaledVector(s.v, dt);
      s.mesh.rotation.x += s.spin.x * dt;
      s.mesh.rotation.y += s.spin.y * dt;
      s.mesh.rotation.z += s.spin.z * dt;
      if (s.mesh.position.y > s.low) continue;
      s.mesh.position.y = s.low;
      if (Math.abs(s.v.y) < 2.4) {
        s.flies = false;
        s.mesh.rotation.x = s.mesh.rotation.z = 0;
      }
      s.v.multiplyScalar(0.45);
      s.v.y = Math.abs(s.v.y) * 0.7;
      s.spin.multiplyScalar(0.5);
    }
  }

  render(run, dt, now, alpha = 1) {
    if (this.laid !== run) {
      this.laid = run;
      this.castle.fresh(run.ways);
    }
    this.shape();
    // The eye comes nearer on the way to the dragon, and the gate is left behind.
    const out = run.part === 2 && run.move !== 'thrown';
    const want = out ? THREE.MathUtils.clamp((run.pos.z - 1) / 13, 0, 1) : 0;
    this.zoom += (want - this.zoom) * (1 - Math.exp(-dt * 3));
    this.frame();
    this.veil += ((out && run.pos.z > 7 ? 0 : 1) - this.veil) * (1 - Math.exp(-dt * 9));
    this.castle.fade(this.veil > 0.985 ? 1 : this.veil);
    this.castle.update(dt, run.part, this.veil < 0.6);

    this.drawHero(run, dt, now, alpha);
    const flame = run.mode === 'playing' && run.ball === null && !['leaving', 'thrown'].includes(run.move) ? run.flame() : 0;
    this.drawn = flame;
    this.dragon.update(dt, now, { flame, side: THREE.MathUtils.clamp(run.pos.x / 4, -1, 1) * (run.pos.z > 4 ? 1 : 0.5), still: this.still() });
    if (this.dragon.slain > 1.25 && !this.fell) {
      this.fell = true;
      this.rumble(2.4);
      for (const x of [-2.4, 0, 2.4]) {
        const p = put(this.v, x, 0.2, DRAGON.at + 1.5);
        this.effects.puff(p.x, p.y, p.z, '#C9B183', 9, 4, 0.34, 1.8, 1);
      }
      const p = put(this.v, 0, 3, DRAGON.at + 4.5);
      this.effects.stars(p.x, p.y, p.z);
    }
    this.drawBolts(run);
    this.drawFire(run, dt, now);
    this.drawStones(dt);
    for (const b of this.bursts) {
      b.t += dt;
      const u = b.t / b.long;
      b.mesh.visible = u < 1;
      b.mesh.scale.setScalar(b.size * (0.45 + 0.55 * Math.min(1, u * 3)));
      b.mesh.material.opacity = Math.min(1, (1 - u) * 2.2);
    }
    if (flame > 0.85 && !this.still()) this.shake = Math.max(this.shake, (flame - 0.85) * 2);
    this.finish(dt, now);
  }

  // Where a blow lands, on the screen.
  spot() {
    return this.project(0, DRAGON.chest + 0.9, DRAGON.at - 1.4);
  }
}
