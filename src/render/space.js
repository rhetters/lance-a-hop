import * as THREE from 'three';
import { QUIET, SIGHTS } from '../data/endless.js';
import { across, onward } from './ground.js';

// What Endless Mode passes on its way: the Moon and the planets, far behind the road, and the quiet things of the sky.
// All of it is only to look at.
const FAR = 60;
const WIDE = 15;
const HIGH = 26;
const MOTES = 70;
// How much slower than the road a planet goes by, and how far up the screen one hop leads.
const SLOW = 0.3;
const HOP = 2.1;

const wrap = (v, span) => ((((v + span / 2) % span) + span) % span) - span / 2;

function tailTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 16;
  const g = c.getContext('2d');
  const along = g.createLinearGradient(0, 0, 128, 0);
  along.addColorStop(0, 'rgba(255,244,214,0)');
  along.addColorStop(1, 'rgba(255,250,232,1)');
  g.fillStyle = along;
  g.beginPath();
  g.moveTo(0, 8);
  g.lineTo(122, 2);
  g.arc(121, 8, 6, -Math.PI / 2, Math.PI / 2);
  g.closePath();
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Space {
  constructor(scene, facing, viewDir, texture) {
    this.texture = texture;
    this.back = viewDir.clone().multiplyScalar(-FAR);
    this.group = new THREE.Group();
    this.group.quaternion.copy(facing);
    this.group.visible = false;
    scene.add(this.group);
    const flat = new THREE.PlaneGeometry(1, 1);
    const sheet = (map, order) => {
      const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
      m.renderOrder = order;
      m.frustumCulled = false;
      m.visible = false;
      this.group.add(m);
      return m;
    };
    this.sight = sheet(null, -1);
    const tail = tailTexture();
    this.star = sheet(tail, -1);
    this.comet = sheet(tail, -1);
    this.motes = Array.from({ length: MOTES }, () => ({ x: (Math.random() - 0.5) * WIDE, y: (Math.random() - 0.5) * HIGH, v: 0.05 + Math.random() * 0.2, near: 0.1 + Math.random() * 0.35 }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOTES * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 3, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, color: '#FFE7B0', fog: false }));
    this.dust.frustumCulled = false;
    this.dust.renderOrder = -1;
    this.group.add(this.dust);
    this.at = 0;
    this.wait = 5;
    this.flight = -1;
  }

  update(sim, focus, dt, now, calm) {
    this.group.visible = sim.endless;
    if (!sim.endless) {
      this.at = 0;
      return;
    }
    this.group.position.copy(focus).add(this.back);
    // The road goes by in hops, and the sky glides.
    if (Math.abs(this.at - sim.cur) > 20) this.at = sim.cur;
    this.at += (sim.cur - this.at) * (1 - Math.exp(-dt * 1.6));
    this.showSight();
    this.showDust(sim.cur, focus, dt, calm);
    this.showStar(sim.cur, dt, calm);
    this.showComet(sim.cur, now, calm);
  }

  // Each is in the middle of the picture when the hero gets there, and to one side of the road.
  showSight() {
    const near = SIGHTS.find((s) => Math.abs((s.at - this.at) * HOP * SLOW) < HIGH / 2 + s.w);
    this.sight.visible = !!near;
    if (!near) return;
    const map = this.texture(near.art);
    if (this.sight.material.map !== map) {
      this.sight.material.map = map;
      this.sight.material.needsUpdate = true;
    }
    if (!map.image) return void (this.sight.visible = false);
    const side = SIGHTS.indexOf(near) % 2 ? -1 : 1;
    this.sight.position.set(side * 2.4, 2.5 + (near.at - this.at) * HOP * SLOW, 0);
    this.sight.scale.set(near.w, near.w * (map.image.height / map.image.width), 1);
  }

  showDust(cur, focus, dt, calm) {
    const { material, geometry } = this.dust;
    material.opacity += ((cur >= QUIET.dust ? 0.6 : 0) - material.opacity) * (1 - Math.exp(-dt));
    const at = geometry.attributes.position;
    const [l, s] = [across(focus.x, focus.z), onward(focus.x, focus.z)];
    this.motes.forEach((m, i) => {
      if (!calm) m.x += m.v * dt;
      at.setXYZ(i, wrap(m.x - l * m.near, WIDE), wrap(m.y - s * m.near, HIGH), 0);
    });
    at.needsUpdate = true;
  }

  // One now and then, never in front of the road.
  showStar(cur, dt, calm) {
    if (cur < QUIET.shooting || calm) return void (this.star.visible = false);
    this.wait -= dt;
    if (this.wait < 0) {
      this.wait = 5 + Math.random() * 9;
      this.flight = 0;
      this.from = [(Math.random() - 0.7) * WIDE * 0.7, 2 + Math.random() * 8];
      this.star.rotation.z = -0.35 - Math.random() * 0.4;
    }
    this.star.visible = this.flight >= 0;
    if (this.flight < 0) return;
    this.flight += dt / 0.9;
    const far = this.flight * 9;
    const turn = this.star.rotation.z;
    this.star.position.set(this.from[0] + Math.cos(turn) * far, this.from[1] + Math.sin(turn) * far, 0);
    this.star.scale.set(2.6, 0.09, 1);
    this.star.material.opacity = Math.sin(Math.min(1, this.flight) * Math.PI) * 0.85;
    if (this.flight >= 1) this.flight = -1;
  }

  // Slow, and gone for a long while in between.
  showComet(cur, now, calm) {
    const u = (now % 48) / 16;
    this.comet.visible = cur >= QUIET.comet && u < 1 && !calm;
    if (!this.comet.visible) return;
    this.comet.position.set((0.5 - u) * (WIDE + 6), 7 - u * 3, 0);
    this.comet.rotation.z = Math.PI + 0.14;
    this.comet.scale.set(4.2, 0.32, 1);
    this.comet.material.opacity = 0.7 * Math.sin(u * Math.PI);
  }
}
