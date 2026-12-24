import * as THREE from 'three';
import { POSE, JUMP, FALL, KNIGHT_SCALE } from '../config.js';
import { Kit, box, cyl, cone, blob, dome } from './kit.js';
import { mulberry32 } from '../sim/rng.js';
import { HEROES } from '../heroes.js';
import { hasModel, heroModel, wavePennon } from './hero-model.js';
import { weaponFor } from './weapons.js';

const WHITE = '#FFFFFF';
const SKIN = '#E8C3A0';
const GOLD = '#D9A93A';
// How far the free arm swings back in the air, and out from the side, in degrees.
const SWING = [46, 18];
// The plain figure's lance: its length, and where the hand holds it, measured from the butt.
const PLAIN = { length: 1.34, hold: 0.26, rest: [0.26, 1, 0.06] };
// Once the lance is level the upper
// arm hangs down and back, the elbow tucks in, and the wrist gives a little.
const UPPER_ARM = new THREE.Vector3(-0.45, -0.85, 0.28).normalize();
const TUCK = 0.3;
const WRIST = 0.42;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function easeOutBack(t, s = 1.6) {
  const u = t - 1;
  return 1 + u * u * ((s + 1) * u + s);
}

function disposeTree(group) {
  for (let i = group.children.length - 1; i >= 0; i--) {
    const c = group.children[i];
    if (c.isMesh && !c.userData.shared) c.geometry.dispose();
    disposeTree(c);
    group.remove(c);
  }
}

// One figure for every hero. Proportions, poses and timings are shared; only the
// costume, the headwear and the tool change, so every hero moves like the first knight.
const inAir = (sim) => sim.mode === 'flying' || sim.mode === 'joining';

export class Knight {
  constructor(skin = HEROES[0].skin) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.armorMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.42, metalness: 0.35 });
    this.tabardMat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: '#1C1B1D', roughness: 0.8 });
    this.plumeMat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 });
    this.clothMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
    this.lanceMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.1 });
    this.helm = new THREE.Group();
    this.helm.position.y = 0.5;
    this.body.add(this.helm);
    this.lance = new THREE.Group();
    this.root.add(this.lance);
    this.lanceDir = new THREE.Vector3(0.25, 1, 0.05).normalize();
    this.lanceButt = new THREE.Vector3();
    this.tmpDir = new THREE.Vector3();
    this.hand = new THREE.Vector3();
    this.grip = new THREE.Vector3();
    // Shoulder, elbow, wrist.
    this.joints = [0, 1, 2].map(() => new THREE.Vector3());
    this.turns = [0, 1, 2].map(() => new THREE.Quaternion());
    this.weapon = PLAIN;
    this.rest = new THREE.Vector3(...PLAIN.rest).normalize();
    this.lowerFrom = new THREE.Vector3();
    this.lowering = false;
    this.shoulderDown = new THREE.Quaternion();
    this.wristAxis = new THREE.Vector3();
    this.viewDir = new THREE.Vector3(0, 0, 1);
    this.tmpQuat = new THREE.Quaternion();
    this.tabardBase = new THREE.Color();
    this.tabardBright = new THREE.Color();
    this.rallyGlow = 0;
    this.landT = 10;
    this.landPerfect = false;
    this.releaseT = 10;
    this.facingAngle = 0;
    this.down = 0;
    this.yOffset = 0;
    this.setSkin(skin, HEROES[0].id);
  }

  setSkin(skin, id) {
    this.skin = skin;
    this.id = id;
    disposeTree(this.helm);
    for (let i = this.body.children.length - 1; i >= 0; i--) {
      const c = this.body.children[i];
      if (c === this.helm) continue;
      if (c.isMesh && !c.userData.shared) c.geometry.dispose();
      disposeTree(c);
      this.body.remove(c);
    }
    disposeTree(this.lance);
    this.plume = null;
    this.flutter = [];
    this.cape = null;
    this.pennon = null;
    this.tabard = null;
    this.model = null;
    this.grip.set(0.08, 0.3, 0.22);
    this.weapon = PLAIN;
    this.rest.set(...PLAIN.rest).normalize();
    if (hasModel(id)) {
      const model = heroModel(id, () => {
        if (this.id === id) this.setSkin(skin, id);
      });
      if (model) {
        this.wearModel(model);
        return;
      }
    }
    const rng = mulberry32(1701);
    this.tabardBase.set(skin.tabard);
    this.tabardBright.set(skin.tabard).offsetHSL(0, 0.08, 0.1);
    this.tabardMat.color.copy(this.tabardBase);
    this.plumeMat.color.set(skin.plume);
    if (skin.body === 'armor') this.buildArmor(rng);
    else this.buildGown(rng, skin.body === 'robe');
    if (skin.head === 'hat') this.buildHat(rng);
    else if (skin.head === 'circlet') this.buildCirclet(rng);
    else this.buildHelm(rng, skin.head);
    this.buildTool(rng, skin.tool, skin.head === 'crown');
  }

  // A sculpted figure takes the place of the plain one. Poses and timings stay the same.
  wearModel(model) {
    this.model = model;
    const mesh = new THREE.Mesh(model.geometry, model.material);
    mesh.userData.shared = true;
    this.body.add(mesh);
    this.grip.set(...this.skin.grip);
    const { uJoint } = model.sway;
    this.joints.forEach((j, i) => uJoint.value[i].copy(j.set(...this.skin.arm[i])));
    const upper = this.tmpDir.copy(this.joints[1]).sub(this.joints[0]).normalize();
    this.shoulderDown.setFromUnitVectors(upper, UPPER_ARM);
    this.weapon = weaponFor(this.id);
    this.rest.set(...this.weapon.rest).normalize();
    this.wristAxis.copy(this.rest).cross(this.tmpDir.copy(this.joints[2]).sub(this.joints[1])).normalize();
    model.sway.uShoulder.value.set(...this.skin.shoulder);
    if (this.skin.tail) model.sway.uTail.value.set(...this.skin.tail);
    const { shaft, pennon } = this.weapon;
    shaft.userData.shared = true;
    this.pennon = pennon;
    this.lance.add(shaft);
    if (pennon) this.lance.add(pennon);
  }

  buildArmor(rng) {
    const a = new Kit(rng);
    for (const z of [-0.08, 0.08]) a.add(box(0.12, 0.2, 0.12), WHITE, { y: 0.1, z, vary: 0.06 });
    a.add(cyl(0.165, 0.17, 0.3, 10), WHITE, { y: 0.35 });
    for (const z of [-0.2, 0.2]) {
      a.add(blob(0.09, 0), WHITE, { y: 0.45, z });
      a.add(box(0.08, 0.18, 0.08), WHITE, { y: 0.35, z: z * 1.1, x: 0.03 });
    }
    this.body.add(new THREE.Mesh(a.build(), this.armorMat));
    this.tabard = new THREE.Mesh(cyl(0.19, 0.235, 0.27, 10), this.tabardMat);
    this.tabard.position.y = 0.29;
    this.body.add(this.tabard);
    const belt = new THREE.Mesh(cyl(0.2, 0.2, 0.035, 10), this.darkMat);
    belt.position.y = 0.4;
    this.body.add(belt);
    if (this.skin.cape) {
      // A short cape hinged at the shoulders, behind the figure.
      const capeGeo = new THREE.PlaneGeometry(0.42, 0.42, 1, 3);
      capeGeo.translate(0, -0.21, 0);
      capeGeo.rotateY(Math.PI / 2);
      this.cape = new THREE.Mesh(capeGeo, new THREE.MeshStandardMaterial({ color: this.skin.cape, roughness: 0.95, side: THREE.DoubleSide, flatShading: true }));
      this.cape.position.set(-0.17, 0.5, 0);
      this.body.add(this.cape);
    }
    if (this.skin.head === 'crown') {
      const trim = new THREE.Mesh(cyl(0.21, 0.21, 0.05, 12), new THREE.MeshStandardMaterial({ color: '#F1ECE2', roughness: 1 }));
      trim.position.y = 0.5;
      this.body.add(trim);
    }
  }

  // Robe for the wizard, bell gown for the princess. Both hide the legs and swing a little.
  buildGown(rng, robe) {
    const k = new Kit(rng);
    k.add(box(0.1, 0.08, 0.1), '#3A2A22', { y: 0.04, z: -0.07 });
    k.add(box(0.1, 0.08, 0.1), '#3A2A22', { y: 0.04, z: 0.07 });
    this.body.add(new THREE.Mesh(k.build(), this.clothMat));
    this.tabard = new THREE.Mesh(robe ? cyl(0.16, 0.25, 0.44, 12) : cyl(0.15, 0.3, 0.4, 14), this.tabardMat);
    this.tabard.position.y = robe ? 0.25 : 0.23;
    this.body.add(this.tabard);
    const s = new Kit(rng);
    for (const z of [-0.19, 0.19]) {
      s.add(blob(0.085, 0), this.skin.tabard, { y: 0.4, z });
      s.add(blob(0.045, 0), SKIN, { y: 0.31, z: z * 1.05, x: 0.05 });
    }
    s.add(cyl(0.165, 0.165, 0.03, 12), robe ? GOLD : '#F1ECE2', { y: 0.38 });
    this.body.add(new THREE.Mesh(s.build(), this.clothMat));
  }

  buildHelm(rng, head) {
    const h = new Kit(rng);
    h.add(cyl(0.2, 0.205, 0.38, 12), WHITE, { y: 0.19, vary: 0.05 });
    h.add(dome(0.2, 0.38, 0.25), WHITE);
    h.add(box(0.03, 0.16, 0.05), WHITE, { x: 0.2, y: 0.12 });
    this.helm.add(new THREE.Mesh(h.build(), this.armorMat));
    const slit = new THREE.Mesh(box(0.03, 0.035, 0.27), this.darkMat);
    slit.position.set(0.195, 0.25, 0);
    this.helm.add(slit);
    if (head === 'crown') {
      const c = new Kit(rng);
      c.add(cyl(0.215, 0.215, 0.06, 14), GOLD, { y: 0.4, vary: 0.02 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        c.add(cone(0.035, 0.09, 5), GOLD, { x: Math.cos(a) * 0.2, z: Math.sin(a) * 0.2, y: 0.47 });
      }
      c.add(blob(0.03, 0), '#C4553B', { x: 0.215, y: 0.4 });
      this.helm.add(new THREE.Mesh(c.build(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.35, metalness: 0.6 })));
      return;
    }
    const p = new Kit(rng);
    if (head === 'crest') {
      p.add(box(0.36, 0.16, 0.035), WHITE, { x: -0.04, y: 0.48 });
      p.add(cone(0.05, 0.14, 4), WHITE, { x: 0.15, y: 0.5, rz: -0.9 });
    } else {
      p.add(blob(0.075, 0), WHITE, { x: -0.04, y: 0.45 });
      p.add(blob(0.065, 0), WHITE, { x: -0.12, y: 0.47 });
      p.add(blob(0.05, 0), WHITE, { x: -0.19, y: 0.43 });
    }
    const geo = p.build();
    geo.translate(0.04, -0.42, 0);
    this.plume = new THREE.Mesh(geo, this.plumeMat);
    this.plume.position.set(-0.04, 0.42, 0);
    this.plumeMat.vertexColors = true;
    this.helm.add(this.plume);
  }

  buildHat(rng) {
    const f = new Kit(rng);
    f.add(blob(0.17, 1), SKIN, { y: 0.16, sy: 1.05 });
    f.add(box(0.02, 0.035, 0.03), '#1C1B1D', { x: 0.16, y: 0.2, z: -0.06 });
    f.add(box(0.02, 0.035, 0.03), '#1C1B1D', { x: 0.16, y: 0.2, z: 0.06 });
    this.helm.add(new THREE.Mesh(f.build(), this.clothMat));
    const b = new Kit(rng);
    b.add(cone(0.15, 0.3, 8), '#F1ECE2', { x: 0.1, y: 0.0, rx: Math.PI, sz: 1.2 });
    const beard = b.build();
    beard.translate(0, -0.12, 0);
    this.beard = new THREE.Mesh(beard, this.clothMat);
    this.beard.position.set(0, 0.12, 0);
    this.helm.add(this.beard);
    const hat = new Kit(rng);
    hat.add(cyl(0.29, 0.3, 0.035, 16), this.skin.tabard, { y: 0.3 });
    hat.add(cyl(0.16, 0.2, 0.06, 12), GOLD, { y: 0.34 });
    hat.add(cone(0.18, 0.34, 12), this.skin.tabard, { y: 0.52 });
    this.helm.add(new THREE.Mesh(hat.build(), this.clothMat));
    const tip = new Kit(rng);
    tip.add(cone(0.075, 0.2, 8), this.skin.tabard, { y: 0.1 });
    tip.add(blob(0.03, 0), GOLD, { y: 0.21 });
    this.plume = new THREE.Mesh(tip.build(), this.clothMat);
    this.plume.position.set(0, 0.62, 0);
    this.helm.add(this.plume);
  }

  buildCirclet(rng) {
    const f = new Kit(rng);
    f.add(blob(0.18, 1), SKIN, { y: 0.17 });
    f.add(box(0.02, 0.035, 0.03), '#1C1B1D', { x: 0.17, y: 0.2, z: -0.06 });
    f.add(box(0.02, 0.035, 0.03), '#1C1B1D', { x: 0.17, y: 0.2, z: 0.06 });
    f.add(dome(0.2, 0.17, 0.9), this.skin.plume, { x: -0.03 });
    f.add(cyl(0.195, 0.195, 0.035, 14), GOLD, { y: 0.29 });
    f.add(cone(0.03, 0.08, 5), GOLD, { x: 0.18, y: 0.34 });
    this.helm.add(new THREE.Mesh(f.build(), this.clothMat));
    // The two plaits hang from one pivot so they can swing together.
    const p = new Kit(rng);
    for (const z of [-0.17, 0.17]) {
      p.add(blob(0.065, 0), this.skin.plume, { x: -0.06, y: -0.04, z });
      p.add(blob(0.05, 0), this.skin.plume, { x: -0.07, y: -0.12, z });
    }
    this.plume = new THREE.Mesh(p.build(), this.clothMat);
    this.plume.position.set(0, 0.2, 0);
    this.helm.add(this.plume);
  }

  buildTool(rng, tool, royal) {
    const l = new Kit(rng);
    if (tool === 'staff') {
      l.add(cyl(0.026, 0.03, 1.24, 6), '#6B4A2F', { y: 0.62 });
      l.add(blob(0.075, 0), '#5A3E26', { y: 1.27 });
      l.add(blob(0.035, 0), '#4F7A3A', { y: 1.3, x: 0.06, z: 0.02 });
    } else {
      l.add(cyl(0.024, 0.028, 0.3, 6), '#5E3E24', { y: 0.15 });
      l.add(cone(0.085, 0.1, 10), royal ? GOLD : '#9AA2AA', { y: 0.33, rx: Math.PI });
      l.add(cyl(0.016, 0.036, 0.92, 7), tool === 'pennon' ? '#E9DCC0' : '#B98A55', { y: 0.84 });
      l.add(cone(0.02, 0.12, 6), royal ? GOLD : '#C8CED4', { y: 1.3 });
    }
    this.lance.add(new THREE.Mesh(l.build(), this.lanceMat));
    if (tool === 'pennon') {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.12, 0, 0.26, -0.06, 0], 3));
      g.computeVertexNormals();
      this.pennon = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: this.skin.tabard, side: THREE.DoubleSide, roughness: 1 }));
      this.pennon.position.y = 1.18;
      this.lance.add(this.pennon);
    }
  }

  setArmor(color) {
    this.armorMat.color.copy(color);
  }

  onLand(perfect) {
    this.landT = 0;
    this.landPerfect = perfect;
  }

  onRelease() {
    this.releaseT = 0;
  }

  onReset() {
    this.fade(1);
    this.landT = 10;
    this.releaseT = 10;
    this.root.rotation.set(0, this.facingAngle, 0);
  }

  update(sim, pos, dt, now) {
    this.root.position.copy(pos);
    this.root.position.y += this.yOffset;
    this.root.scale.setScalar(KNIGHT_SCALE);
    const fall = sim.mode === 'falling' || sim.mode === 'results' ? sim.fall : null;
    const toward = fall && fall.t >= fall.hang ? fall.face : sim.facing;
    const target = Math.atan2(-toward.z, toward.x);
    let diff = target - this.facingAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turnRate = inAir(sim) ? 1 : fall ? 1 - Math.exp(-dt * 24) : 1 - Math.exp(-dt * 18);
    this.facingAngle += diff * turnRate;
    this.landT += dt;
    this.releaseT += dt;

    let sy = 1;
    let sxz = 1;
    let lean = 0;
    if (sim.mode === 'charging') {
      const c = sim.charge;
      sy = 1 - (1 - POSE.chargeSquashY) * c;
      sxz = 1 + (POSE.chargeStretchXZ - 1) * c;
      lean = -0.12 * c;
    } else if (inAir(sim)) {
      const st = JUMP.launchStretchTime;
      if (this.releaseT < st) {
        sy = POSE.launchStretchY + (1 - POSE.launchStretchY) * (this.releaseT / st) * (this.releaseT / st);
        sxz = 1 / Math.sqrt(sy);
      }
      const s = Math.min(1, sim.hop.t / sim.hop.T);
      lean = 0.22 * (s - 0.35);
    } else if (this.landT < 0.4 && !fall) {
      const down = this.landPerfect ? POSE.perfectSquashTime : POSE.landSquashTime;
      const depth = this.landPerfect ? POSE.perfectSquashY : POSE.landSquashY;
      const settle = this.landPerfect ? 0.16 : 0.26;
      if (this.landT < down) {
        const u = this.landT / down;
        sy = 1 - (1 - depth) * Math.sin(u * Math.PI * 0.5);
      } else {
        const u = Math.min(1, (this.landT - down) / settle);
        sy = depth + (1 - depth) * easeOutBack(u, this.landPerfect ? 1.2 : 2.0);
      }
      sxz = 1 / Math.sqrt(sy);
    } else if (sim.mode === 'idle' || sim.mode === 'landing') {
      sy = 1 + 0.018 * Math.sin(now * 2.1);
      sxz = 1 - 0.008 * Math.sin(now * 2.1);
    }
    this.body.scale.set(sxz, sy, sxz);
    this.body.rotation.z = -lean;

    const tiltPhase = (now % 5.3) / 5.3;
    const tilt = tiltPhase > 0.82 ? Math.sin(((tiltPhase - 0.82) / 0.18) * Math.PI) * 0.16 : 0;
    this.helm.rotation.x = sim.mode === 'idle' ? tilt : 0;

    this.root.rotation.set(0, this.facingAngle, 0);
    if (sim.mode === 'grail') this.rejoice(sim.modeTime);
    if (fall && fall.drop && fall.t >= fall.hang) this.poseDrop(fall, -pos.y);
    else if (fall) this.poseFall(fall, dt, now);
    this.updateCloth(sim, dt, now);
    this.updateLance(sim, dt, now);
  }

  // Two glad little hops before the Grail, then the hero stands and looks.
  rejoice(t) {
    const u = (t - 0.5) / 0.42;
    if (u < 0 || u > 3) return;
    const s = u % 1;
    this.root.position.y += 4 * 0.42 * s * (1 - s);
    const squash = 1 - 0.14 * Math.max(0, 1 - Math.min(s, 1 - s) * 7);
    this.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
  }

  // A long way down: tips flat on the front or the back and stays so, smaller and smaller.
  poseDrop(fall, depth) {
    this.body.rotation.z = 0;
    const u = Math.min(1, (fall.t - fall.hang) / (fall.thud - fall.hang));
    const way = fall.kind === 'edge' ? 1 : -1;
    const from = fall.kind === 'edge' ? 0.22 : 0.14;
    const flat = 1.25 + 0.06 * Math.sin(fall.t * 9);
    this.root.rotation.z = way * (from + (flat - from) * (1 - Math.exp(-(fall.t - fall.hang) * 5)));
    this.body.scale.set(0.94, 1.1, 0.94);
    // Shrinks a little less than the distance would have it, to stay readable.
    const far = 1 / (1 + 0.65 * Math.max(0, depth - (fall.hang ? FALL.dangle + 0.1 : 0)) / fall.vanish);
    this.root.scale.setScalar(Math.max(0.001, KNIGHT_SCALE * far * (1 - u ** 9)));
    this.fade(u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4);
  }

  fade(a) {
    if (a === this.faded) return;
    this.faded = a;
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      o.material.transparent = a < 1;
      o.material.opacity = a;
    });
  }

  // Over the edge or flat on the face, then a hard stop, and there the hero stays.
  poseFall(fall, dt, now) {
    this.down = fall.t < fall.thud ? 0 : this.down + dt;
    const onBack = fall.kind === 'edge';
    // A face plant tips a little past level: the helm digs in and the heels stay up.
    const flat = onBack ? 1.5 : fall.wet ? -1.35 : -1.72;
    let pitch;
    let thick = 1;
    if (fall.t < fall.hang) {
      const u = fall.t / fall.hang;
      const hit = Math.exp(-fall.t * 16);
      thick = 1 - 0.34 * hit;
      // Clinging on, a slow wobble, and then the balance goes.
      pitch = -0.3 * (1 - hit) * (1 - u * u) + 0.05 * Math.sin(fall.t * 46) + 0.22 * u * u * u;
    } else if (fall.t < fall.thud) {
      const u = (fall.t - fall.hang) / (fall.thud - fall.hang);
      const from = onBack ? 0.22 : -0.14;
      pitch = from + (flat - from) * (onBack ? u * u : u * (0.4 + 0.6 * u));
    } else if (fall.wet) {
      // Head first and still tipping, or feet up last if it was over backwards.
      pitch = flat + (onBack ? 0.7 : -0.35) * Math.min(1, this.down * 1.4);
    } else {
      const t = this.down;
      // Flattened by the blow, and one small twitch of the heels.
      thick = 1 - 0.46 * Math.exp(-t * 13) * Math.cos(t * 26);
      const kick = t > 0.34 && t < 0.6 ? Math.sin(((t - 0.34) / 0.26) * Math.PI * 2) * 0.05 : 0;
      pitch = flat + (onBack ? -kick : kick);
    }
    const wide = 1 / Math.sqrt(thick);
    this.body.scale.set(thick, wide, wide);
    this.body.rotation.z = 0;
    this.root.rotation.z = pitch;
    // Rest on whatever is lowest at this angle, so nothing sinks into the ground.
    const u = fall.t < fall.hang ? 0 : Math.min(1, (fall.t - fall.hang) / (fall.thud - fall.hang));
    this.root.position.y += u * this.clearance(pitch, thick, wide) * KNIGHT_SCALE;
    if (fall.wet && fall.t >= fall.thud) {
      // In with the speed of the fall, held up for a blink, then down and gone.
      const t = Math.min(1.5, this.down);
      this.root.position.y -= 0.42 * (1 - Math.exp(-t * 16)) + 2.6 * Math.max(0, t - 0.08) ** 1.5;
    }
  }

  // How far the figure reaches below its feet when tipped over by `pitch`.
  clearance(pitch, sx, sy) {
    const g = this.model && this.model.geometry;
    if (!g) return 0.3 * Math.abs(Math.sin(pitch));
    const p = g.attributes.position;
    const soft = g.attributes.soft;
    const s = Math.sin(pitch) * sx;
    const c = Math.cos(pitch) * sy;
    let low = 0;
    // Cloth folds flat under a body, so the plume and cape do not prop it up.
    for (let i = 0; i < p.count; i += 2) {
      if (soft.getX(i) > 0.05 || soft.getY(i) > 0.05) continue;
      low = Math.min(low, p.getX(i) * s + p.getY(i) * c);
    }
    return -low - 0.02;
  }

  // Wind and inertia on the soft parts: plume, cloth, cape, pennon, beard.
  updateCloth(sim, dt, now) {
    const air = inAir(sim) || (sim.mode === 'falling' && sim.fall.drop) ? 1 : 0.8 * (this.gust || 0);
    const gust = Math.sin(now * 0.7) * 0.5 + Math.sin(now * 1.9 + 1.3) * 0.3;
    const land = this.landT < 0.5 ? Math.exp(-this.landT * 9) * Math.cos(this.landT * 30) : 0;
    if (this.model) {
      const { uTime, uAir, uLand, uArm, uOut } = this.model.sway;
      uTime.value = now % 600;
      uAir.value += (air - uAir.value) * (1 - Math.exp(-dt * 16));
      const [back, out] = this.skin.swing || SWING;
      const swing = 1 - Math.exp(-dt * 14);
      uArm.value += (-THREE.MathUtils.degToRad(back) * air - uArm.value) * swing;
      uOut.value += (Math.tan(THREE.MathUtils.degToRad(out)) * air - uOut.value) * swing;
      uLand.value = land;
      if (this.pennon) wavePennon(this.pennon, now);
      return;
    }
    if (this.plume) {
      this.plume.rotation.z = 0.07 * Math.sin(now * 3.1) + 0.05 * gust + air * 0.35 - land * 0.25;
      this.plume.rotation.x = 0.05 * Math.sin(now * 2.3 + 0.8);
    }
    if (this.beard) this.beard.rotation.z = 0.06 * Math.sin(now * 2.6) + air * 0.25;
    if (this.tabard) {
      const f = 1 + 0.025 * Math.sin(now * 5.3) * (0.4 + air) + land * 0.05;
      this.tabard.scale.set(f, 1, 2 - f);
    }
    if (this.cape) this.cape.rotation.z = -0.12 - 0.06 * Math.sin(now * 2.2) - air * 0.55 + land * 0.2;
    if (this.pennon) this.pennon.rotation.y = 0.45 * Math.sin(now * 8.5) + 0.2 * gust;
  }

  // Poses the lance arm for the way the lance points: shoulder, elbow, wrist. The fist never
  // moves along the shaft, and the hand goes wherever the arm carries it.
  poseArm() {
    const [shoulder, elbow, wrist] = this.turns;
    const aim = this.tmpDir.copy(this.lanceDir).applyQuaternion(this.tmpQuat.copy(this.body.quaternion).invert());
    // 0 at ease, 1 with the lance level. A hammer also swings the other way, up past its rest.
    const { span } = this.weapon;
    const pitch = (v) => Math.atan2(v.y, v.x);
    const level = span
      ? THREE.MathUtils.clamp((pitch(this.rest) - pitch(aim)) / span, -1, 1)
      : Math.min(1, this.rest.angleTo(aim) / 1.31);
    shoulder.identity().slerp(this.shoulderDown, Math.abs(level));
    if (level < 0) shoulder.invert();
    wrist.setFromAxisAngle(this.wristAxis, WRIST * Math.max(0, level));
    // The elbow takes up whatever the other two leave over.
    elbow.setFromUnitVectors(this.rest, aim).premultiply(this.tmpQuat.setFromAxisAngle(aim, TUCK * Math.max(0, level)));
    elbow.premultiply(this.tmpQuat.copy(shoulder).invert()).multiply(this.tmpQuat.copy(wrist).invert());
    this.hand.copy(this.grip);
    for (let i = 2; i >= 0; i--) {
      const q = this.turns[i];
      this.hand.sub(this.joints[i]).applyQuaternion(q).add(this.joints[i]);
      const s = Math.hypot(q.x, q.y, q.z);
      const turn = this.model.sway.uTurn.value[i];
      if (s < 1e-5) turn.set(0, 0, 1, 0);
      else turn.set(q.x / s, q.y / s, q.z / s, 2 * Math.atan2(s, q.w));
    }
  }

  // The hand rides on the body through every squash and lean, and the lance stays in it.
  updateLance(sim, dt, now) {
    const d = this.tmpDir;
    const { length, hold, rest, low, fly } = this.weapon;
    let rate = 9;
    if (sim.mode === 'charging') {
      // Sinks in step with the squat, from wherever it was at the press. Only a full charge
      // brings the point level with the platform top.
      if (!this.lowering) this.lowerFrom.copy(this.lanceDir);
      const c = sim.charge;
      const from = Math.atan2(this.lowerFrom.y, this.lowerFrom.x);
      const to = low ?? -Math.asin((this.hand.y - 0.02) / (length - hold));
      const pitch = from + (to - from) * c;
      d.set(Math.cos(pitch), Math.sin(pitch), this.lowerFrom.z * (1 - c));
      rate = 1000;
    } else if (sim.fall && (sim.mode === 'falling' || sim.mode === 'results')) {
      // On the back it still points at the sky. On the face it drops flat beside the hero.
      if (sim.fall.t < sim.fall.hang) d.set(-0.12, 1, 0.3).normalize();
      else if (sim.fall.kind === 'edge') d.set(1, 0.25, 0.1).normalize();
      else d.set(-0.02, 1, 0.5).normalize();
      rate = 16;
    } else if (inAir(sim)) {
      d.set(1, fly === undefined ? 0.1 : Math.tan(fly), -0.04).normalize();
      rate = 12;
    } else {
      const sway = Math.sin(now * 0.9) * 0.06 + Math.sin(now * 0.37) * 0.04;
      d.set(rest[0] + sway, rest[1], rest[2]).normalize();
    }
    this.lowering = sim.mode === 'charging';
    this.lanceDir.lerp(d, 1 - Math.exp(-dt * rate)).normalize();
    if (this.model) this.poseArm();
    else this.hand.copy(this.grip);
    this.hand.multiply(this.body.scale).applyQuaternion(this.body.quaternion);
    this.lanceButt.copy(this.hand).addScaledVector(this.lanceDir, -hold);
    this.lance.position.copy(this.lanceButt);
    this.lance.quaternion.setFromUnitVectors(Y_AXIS, this.lanceDir);
    if (this.model && this.pennon) {
      // The painted pennon turns about the shaft so its face is always toward the player.
      const v = this.tmpDir.copy(this.viewDir);
      v.applyQuaternion(this.tmpQuat.copy(this.root.quaternion).invert());
      v.applyQuaternion(this.tmpQuat.copy(this.lance.quaternion).invert());
      this.pennon.rotation.y = Math.atan2(-v.x, -v.z) + 0.3 * Math.sin(now * 0.9);
    }
  }

  setRally(amount, dt) {
    this.rallyGlow += (amount - this.rallyGlow) * (1 - Math.exp(-dt * 8));
    if (this.model) this.model.material.emissiveIntensity = 0.14 + 0.3 * this.rallyGlow;
    this.tabardMat.color.copy(this.tabardBase).lerp(this.tabardBright, this.rallyGlow);
  }

  lanceTip(out) {
    out.copy(this.lanceDir).multiplyScalar(this.weapon.length).add(this.lanceButt);
    return this.root.localToWorld(out);
  }
}
