import * as THREE from 'three';
import { POSE, JUMP, KNIGHT_SCALE } from '../config.js';
import { Kit, box, cyl, cone, blob, dome } from './kit.js';
import { mulberry32 } from '../sim/rng.js';
import { TABARD } from '../worlds.js';

const WHITE = '#FFFFFF';
const LANCE_LEN = 1.34;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function easeOutBack(t, s = 1.6) {
  const u = t - 1;
  return 1 + u * u * ((s + 1) * u + s);
}

export class Knight {
  constructor() {
    const rng = mulberry32(1701);
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);

    this.armorMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.42, metalness: 0.35 });
    this.tabardMat = new THREE.MeshStandardMaterial({ color: TABARD, flatShading: true, roughness: 0.9 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: '#1C1B1D', roughness: 0.8 });
    this.plumeMat = new THREE.MeshStandardMaterial({ color: '#B5503F', flatShading: true, roughness: 1 });

    const a = new Kit(rng);
    for (const z of [-0.08, 0.08]) a.add(box(0.12, 0.2, 0.12), WHITE, { y: 0.1, z, vary: 0.06 });
    a.add(cyl(0.165, 0.17, 0.3, 10), WHITE, { y: 0.35 });
    for (const z of [-0.2, 0.2]) {
      a.add(blob(0.09, 0), WHITE, { y: 0.45, z });
      a.add(box(0.08, 0.18, 0.08), WHITE, { y: 0.35, z: z * 1.1, x: 0.03 });
    }
    this.body.add(new THREE.Mesh(a.build(), this.armorMat));

    const tabard = new THREE.Mesh(cyl(0.19, 0.235, 0.27, 10), this.tabardMat);
    tabard.position.y = 0.29;
    this.body.add(tabard);
    const belt = new THREE.Mesh(cyl(0.2, 0.2, 0.035, 10), this.darkMat);
    belt.position.y = 0.4;
    this.body.add(belt);

    this.helm = new THREE.Group();
    this.helm.position.y = 0.5;
    this.body.add(this.helm);
    const h = new Kit(rng);
    h.add(cyl(0.2, 0.205, 0.38, 12), WHITE, { y: 0.19, vary: 0.05 });
    h.add(dome(0.2, 0.38, 0.25), WHITE);
    h.add(box(0.03, 0.16, 0.05), WHITE, { x: 0.2, y: 0.12 });
    this.helm.add(new THREE.Mesh(h.build(), this.armorMat));
    const slit = new THREE.Mesh(box(0.03, 0.035, 0.27), this.darkMat);
    slit.position.set(0.195, 0.25, 0);
    this.helm.add(slit);
    const p = new Kit(rng);
    p.add(blob(0.075, 0), WHITE, { x: -0.04, y: 0.45 });
    p.add(blob(0.065, 0), WHITE, { x: -0.12, y: 0.47 });
    p.add(blob(0.05, 0), WHITE, { x: -0.19, y: 0.43 });
    this.helm.add(new THREE.Mesh(p.build(), this.plumeMat));
    this.plumeMat.vertexColors = true;

    const l = new Kit(rng);
    l.add(cyl(0.024, 0.028, 0.3, 6), '#5E3E24', { y: 0.15 });
    l.add(cone(0.085, 0.1, 10), '#9AA2AA', { y: 0.33, rx: Math.PI });
    l.add(cyl(0.016, 0.036, 0.92, 7), '#B98A55', { y: 0.84 });
    l.add(cone(0.02, 0.06 + 0.06, 6), '#C8CED4', { y: 1.36 - 0.06 });
    this.lanceMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6, metalness: 0.1 });
    this.lance = new THREE.Mesh(l.build(), this.lanceMat);
    this.root.add(this.lance);

    this.lanceDir = new THREE.Vector3(0.25, 1, 0.05).normalize();
    this.lanceButt = new THREE.Vector3(0.02, 0.05, 0.21);
    this.plantPoint = new THREE.Vector3(0.6, 0.01, 0.22);
    this.tmpDir = new THREE.Vector3();
    this.tmpButt = new THREE.Vector3();
    this.hand = new THREE.Vector3();
    this.tipWorld = new THREE.Vector3();
    this.armorColor = new THREE.Color('#DDE2E7');
    this.tabardBase = new THREE.Color(TABARD);
    this.tabardBright = new THREE.Color('#F2643F');
    this.rallyGlow = 0;

    this.landT = 10;
    this.landPerfect = false;
    this.releaseT = 10;
    this.fallT = -1;
    this.facingAngle = 0;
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

  onFall() {
    this.fallT = 0;
  }

  onReset() {
    this.fallT = -1;
    this.landT = 10;
    this.releaseT = 10;
    this.root.rotation.set(0, this.facingAngle, 0);
  }

  update(sim, pos, dt, now) {
    this.root.position.copy(pos);
    this.root.scale.setScalar(KNIGHT_SCALE);
    const target = Math.atan2(-sim.facing.z, sim.facing.x);
    let diff = target - this.facingAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turnRate = sim.mode === 'flying' ? 1 : 1 - Math.exp(-dt * 18);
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
    } else if (sim.mode === 'flying') {
      const st = JUMP.launchStretchTime;
      if (this.releaseT < st) {
        sy = POSE.launchStretchY + (1 - POSE.launchStretchY) * (this.releaseT / st) * (this.releaseT / st);
        sxz = 1 / Math.sqrt(sy);
      }
      const s = Math.min(1, sim.hop.t / sim.hop.T);
      lean = 0.22 * (s - 0.35);
    } else if (this.landT < 0.4 && sim.mode !== 'falling') {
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

    if (sim.mode === 'falling' || (sim.mode === 'results' && this.fallT >= 0)) {
      this.fallT += dt;
      const spin = Math.min(this.fallT, 0.6) * 9;
      this.root.rotation.set(0, this.facingAngle, -spin);
    } else {
      this.root.rotation.set(0, this.facingAngle, 0);
    }

    this.updateLance(sim, sy, dt, now);
  }

  updateLance(sim, sy, dt, now) {
    this.hand.set(0.08, 0.3 * sy, 0.22);
    const d = this.tmpDir;
    const b = this.tmpButt;
    let rate = 16;
    if (sim.mode === 'charging') {
      d.copy(this.plantPoint).sub(this.hand).normalize();
      b.copy(this.plantPoint).addScaledVector(d, -LANCE_LEN);
      rate = 40;
    } else if (sim.mode === 'flying' || sim.mode === 'falling') {
      d.set(1, 0.1, -0.04).normalize();
      b.copy(this.hand).addScaledVector(d, -0.36);
      rate = this.releaseT < 0.12 ? 30 : 18;
    } else {
      const sway = Math.sin(now * 0.9) * 0.06 + Math.sin(now * 0.37) * 0.04;
      d.set(0.26 + sway, 1, 0.06).normalize();
      b.copy(this.hand).addScaledVector(d, -0.26);
      rate = 9;
    }
    const k = 1 - Math.exp(-dt * rate);
    this.lanceDir.lerp(d, k).normalize();
    this.lanceButt.lerp(b, k);
    this.lance.position.copy(this.lanceButt);
    this.lance.quaternion.setFromUnitVectors(Y_AXIS, this.lanceDir);
  }

  setRally(amount, dt) {
    this.rallyGlow += (amount - this.rallyGlow) * (1 - Math.exp(-dt * 8));
    this.tabardMat.color.copy(this.tabardBase).lerp(this.tabardBright, this.rallyGlow);
  }

  lanceTip(out) {
    out.copy(this.lanceDir).multiplyScalar(LANCE_LEN).add(this.lanceButt);
    return this.root.localToWorld(out);
  }
}
