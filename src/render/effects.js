import * as THREE from 'three';
import { SCENE } from '../data/config.js';

const PUFF_SLOTS = 48;
const RINGS = 4;
const TRAIL = 18;

const LANDING_COLOR = {
  straw: '#E9D9A0', wood: '#C9A97C', stone: '#CFC8BC', cloth: '#D8CCA6', ice: '#F6FAFC',
};

const HAZARD_EFFECT = {
  grass: { kind: 'puff', color: '#7E9B5C' },
  water: { kind: 'ring', color: '#E8F3F2' },
  soil: { kind: 'puff', color: '#7D6243' },
  mud: { kind: 'both', color: '#6F7A66' },
  shaft: { kind: 'puff', color: '#5A4E4A' },
  leaves: { kind: 'puff', color: '#8A9A4E' },
  snow: { kind: 'puff', color: '#FFFFFF' },
  ash: { kind: 'puff', color: '#8E8580' },
  cloud: { kind: 'puff', color: '#FFFFFF' },
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export class Effects {
  constructor(scene, viewDir) {
    this.puffMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshLambertMaterial({ flatShading: true }),
      PUFF_SLOTS,
    );
    this.puffMesh.frustumCulled = false;
    this.puffMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.puffs = [];
    for (let i = 0; i < PUFF_SLOTS; i++) {
      this.puffs.push({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0 });
      this.puffMesh.setColorAt(i, _c.set('#ffffff'));
      this.puffMesh.setMatrixAt(i, _m.makeScale(0, 0, 0));
    }
    this.nextPuff = 0;
    scene.add(this.puffMesh);

    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.82, 1, 48);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < RINGS; i++) {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, opacity: 0 });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      this.rings.push({ mesh, life: 0, max: 1, from: 0, to: 1, alpha: 0.6 });
    }
    this.nextRing = 0;

    // Five gold stars that go round a dazed head.
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 0.46 : 1;
      if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const starGeo = new THREE.ShapeGeometry(shape);
    const gold = new THREE.MeshBasicMaterial({ color: '#FFD24A', side: THREE.DoubleSide });
    const rim = new THREE.MeshBasicMaterial({ color: '#7A4312', side: THREE.DoubleSide });
    this.starFacing = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(viewDir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));
    this.starRing = new THREE.Group();
    this.starRing.visible = false;
    for (let i = 0; i < 5; i++) {
      const star = new THREE.Group();
      const back = new THREE.Mesh(starGeo, rim);
      back.scale.setScalar(1.42);
      back.position.z = -0.12;
      star.add(back, new THREE.Mesh(starGeo, gold));
      this.starRing.add(star);
    }
    scene.add(this.starRing);
    this.starT = 0;

    // A shaft of light round a hero who gains a level, fading out at the top.
    const glow = document.createElement('canvas');
    glow.width = 1;
    glow.height = 64;
    const g = glow.getContext('2d');
    const fade = g.createLinearGradient(0, 0, 0, 64);
    fade.addColorStop(0, 'rgba(255, 226, 120, 0)');
    fade.addColorStop(1, 'rgba(255, 214, 80, 1)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 1, 64);
    const light = new THREE.CanvasTexture(glow);
    light.colorSpace = THREE.SRGBColorSpace;
    this.shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial({ map: light, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    );
    this.shaft.visible = false;
    this.shaft.renderOrder = 3;
    this.shaftT = 0;
    scene.add(this.shaft);

    const pos = new Float32Array(TRAIL * 2 * 3);
    const idx = [];
    for (let i = 0; i < TRAIL - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    tg.setIndex(idx);
    this.trailMat = new THREE.MeshBasicMaterial({ color: '#F4C24F', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    this.trail = new THREE.Mesh(tg, this.trailMat);
    this.trail.frustumCulled = false;
    scene.add(this.trail);
    this.trailPts = Array.from({ length: TRAIL }, () => new THREE.Vector3());
    this.trailActive = 0;
    this.trailPrimed = false;
  }

  puff(x, y, z, color, count, spread, size, rise = 0.6, life = 0.45) {
    _c.set(color);
    for (let n = 0; n < count; n++) {
      const i = this.nextPuff;
      this.nextPuff = (this.nextPuff + 1) % PUFF_SLOTS;
      const p = this.puffs[i];
      const a = (n / count) * Math.PI * 2 + Math.random() * 0.6;
      const sp = spread * (0.7 + Math.random() * 0.6);
      p.x = x + Math.cos(a) * 0.15;
      p.z = z - Math.sin(a) * 0.15;
      p.y = y + 0.05;
      p.vx = Math.cos(a) * sp;
      p.vz = -Math.sin(a) * sp;
      p.vy = rise * (0.6 + Math.random() * 0.8);
      p.size = size * (0.7 + Math.random() * 0.6);
      p.life = 0;
      p.max = life * (0.8 + Math.random() * 0.4);
      this.puffMesh.setColorAt(i, _c);
    }
    this.puffMesh.instanceColor.needsUpdate = true;
  }

  ring(x, y, z, color, from, to, life, alpha) {
    const r = this.rings[this.nextRing];
    this.nextRing = (this.nextRing + 1) % RINGS;
    r.mesh.position.set(x, y, z);
    r.mesh.material.color.set(color);
    r.mesh.visible = true;
    r.life = 0;
    r.max = life;
    r.from = from;
    r.to = to;
    r.alpha = alpha;
  }

  landing(x, z, material) {
    this.puff(x, 0, z, LANDING_COLOR[material] || '#DDD', 6, 1.3, 0.07, 0.5, 0.35);
  }

  perfect(platform, color) {
    this.ring(platform.x, 0.035, platform.z, color, platform.r * 0.25, platform.r * 1.12, 0.34, 0.75);
  }

  // A hero has gained a level on this platform.
  levelUp(platform) {
    const { x, z, r } = platform;
    this.ring(x, 0.04, z, '#FFD65A', r * 0.3, r * 1.9, 0.7, 0.95);
    this.ring(x, 0.05, z, '#FFF3B8', r * 0.2, r * 1.3, 0.5, 0.9);
    this.puff(x, 0.1, z, '#FFD65A', 14, 1.9, 0.1, 3.4, 0.8);
    this.shaft.position.set(x, 0.02, z);
    this.shaft.visible = true;
    this.shaftT = 0;
  }

  splash(x, z, hazardKind, hazardColor) {
    const fx = HAZARD_EFFECT[hazardKind] || HAZARD_EFFECT.grass;
    const y = SCENE.hazardY + 0.02;
    if (fx.kind === 'ring' || fx.kind === 'both') {
      this.ring(x, y, z, fx.color, 0.3, 1.5, 0.7, 0.8);
      this.ring(x, y, z, fx.color, 0.15, 0.9, 0.55, 0.6);
    }
    if (fx.kind !== 'ring') this.puff(x, y, z, fx.color, 9, 1.6, 0.13, 1.1, 0.6);
    else {
      this.puff(x, y, z, hazardColor, 5, 0.6, 0.08, 2.2, 0.4);
    }
  }

  // With no place given, puts them away.
  stars(x, y, z) {
    this.starRing.visible = x !== undefined;
    this.starT = 0;
    if (x !== undefined) this.starRing.position.set(x, y, z);
  }

  update(dt, tipWorld, rallyOn) {
    if (this.shaft.visible) {
      this.shaftT += dt / 0.95;
      const u = Math.min(1, this.shaftT);
      const wide = 0.72 - 0.25 * u;
      this.shaft.scale.set(wide, 2.5 * (1 - (1 - u) ** 3), wide);
      this.shaft.material.opacity = 0.8 * (1 - u);
      this.shaft.visible = u < 1;
    }
    if (this.starRing.visible) {
      this.starT += dt;
      const grow = Math.min(1, Math.max(0, this.starT - 0.12) / 0.2);
      this.starRing.children.forEach((star, i) => {
        const a = this.starT * 3.4 + (i / 5) * Math.PI * 2;
        star.position.set(Math.cos(a) * 0.6 * grow, 0.07 * Math.sin(a * 2 + i), Math.sin(a) * 0.6 * grow);
        star.quaternion.copy(this.starFacing);
        star.rotateZ(0.35 * Math.sin(this.starT * 5 + i * 2));
        star.scale.setScalar(Math.max(0.001, 0.125 * grow));
      });
    }
    for (let i = 0; i < PUFF_SLOTS; i++) {
      const p = this.puffs[i];
      if (p.life >= p.max) continue;
      p.life += dt;
      const u = Math.min(1, p.life / p.max);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 1 - dt * 5;
      p.vz *= 1 - dt * 5;
      p.vy *= 1 - dt * 3;
      const s = u >= 1 ? 0 : p.size * (1 - u * u) * (0.6 + u);
      _v.set(p.x, p.y, p.z);
      _s.set(s, s, s);
      _m.compose(_v, _q, _s);
      this.puffMesh.setMatrixAt(i, _m);
    }
    this.puffMesh.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.life += dt;
      const u = Math.min(1, r.life / r.max);
      const e = 1 - (1 - u) * (1 - u) * (1 - u);
      const s = r.from + (r.to - r.from) * e;
      r.mesh.scale.set(s, 1, s);
      r.mesh.material.opacity = r.alpha * (1 - u);
      if (u >= 1) r.mesh.visible = false;
    }

    const target = rallyOn ? 0.85 : 0;
    this.trailActive += (target - this.trailActive) * (1 - Math.exp(-dt * 10));
    this.trailMat.opacity = this.trailActive;
    this.trail.visible = this.trailActive > 0.01;
    if (!this.trailPrimed || !this.trail.visible) {
      for (const p of this.trailPts) p.copy(tipWorld);
      this.trailPrimed = true;
    } else {
      for (let i = TRAIL - 1; i > 0; i--) this.trailPts[i].copy(this.trailPts[i - 1]);
      this.trailPts[0].copy(tipWorld);
    }
    const arr = this.trail.geometry.attributes.position.array;
    for (let i = 0; i < TRAIL; i++) {
      const w = 0.05 * (1 - i / TRAIL);
      const p = this.trailPts[i];
      arr[i * 6] = p.x;
      arr[i * 6 + 1] = p.y + w;
      arr[i * 6 + 2] = p.z;
      arr[i * 6 + 3] = p.x;
      arr[i * 6 + 4] = p.y - w;
      arr[i * 6 + 5] = p.z;
    }
    this.trail.geometry.attributes.position.needsUpdate = true;
  }
}
