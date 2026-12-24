import * as THREE from 'three';
import { SCENE } from '../data/config.js';
import { Kit, box, cyl, cone, blob, shade } from './kit.js';
import { mulberry32 } from '../sim/rng.js';

const B = SCENE.hazardY - 0.4;
const STONE = '#D4CBB8';
const GOLD = '#D9A93A';
const RED = '#C23B2A';
const ARCH_TOP = 2.55;

function easeOutBack(t, s = 1.4) {
  const u = t - 1;
  return 1 + u * u * ((s + 1) * u + s);
}

function bannerGeometry() {
  const g = new THREE.PlaneGeometry(0.56, 1.2, 2, 6);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const red = new THREE.Color(RED);
  const gold = new THREE.Color(GOLD);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // Swallowtail: the bottom middle vertex rides up to cut the notch.
    if (y < -0.59 && Math.abs(x) < 0.01) pos.setY(i, -0.38);
    const c = y < -0.36 || y > 0.5 ? gold : red;
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.translate(0, -0.6, 0);
  g.rotateY(-Math.PI / 2);
  return g;
}

function postGeometry(rng) {
  const k = new Kit(rng);
  k.add(box(0.36, ARCH_TOP - B, 0.36), STONE, { y: (ARCH_TOP + B) / 2, vary: 0.06 });
  for (let y = -0.9; y < ARCH_TOP - 0.2; y += 0.42) k.add(box(0.38, 0.035, 0.38), shade(STONE, 0.86), { y });
  k.add(box(0.5, 0.16, 0.5), shade(STONE, 0.92), { y: ARCH_TOP + 0.02 });
  k.add(box(0.46, 0.14, 0.46), shade(STONE, 0.9), { y: 0.07 });
  return k.build();
}

// Nine cut stones on a unit half circle. The mesh is stretched to the platform's width.
function arcGeometry(rng) {
  const k = new Kit(rng);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI;
    const tone = i % 2 ? 0.93 : 1.03;
    k.add(box(0.32, 0.36, (Math.PI / n) * 0.97), shade(STONE, tone), { z: Math.cos(a), y: Math.sin(a), rx: Math.PI / 2 - a, vary: 0.05 });
  }
  return k.build();
}

function trumpetGeometry(rng) {
  const k = new Kit(rng);
  k.add(cyl(0.022, 0.022, 0.42, 6), GOLD, { y: 0.21 });
  k.add(cone(0.09, 0.14, 10), GOLD, { y: 0.47, rx: Math.PI });
  k.add(box(0.12, 0.08, 0.002), RED, { y: 0.24, x: 0.06 });
  return k.build();
}

// A Royal Arch stands on an ordinary platform, posts either side of the path, open both ways.
export class RoyalArch {
  constructor(scene) {
    const rng = mulberry32(911);
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
    const brass = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.35, metalness: 0.55 });
    const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    const postGeo = postGeometry(rng);
    this.posts = [new THREE.Mesh(postGeo, stoneMat), new THREE.Mesh(postGeo, stoneMat)];
    this.arc = new THREE.Mesh(arcGeometry(rng), stoneMat);
    this.arc.position.y = ARCH_TOP + 0.08;
    const keyGeo = new Kit(rng).add(box(0.24, 0.3, 0.2), GOLD).build();
    const armGeo = new Kit(rng).add(box(0.07, 0.07, 0.78), '#6B4A2F').add(blob(0.05, 0), GOLD, { z: 0.39 }).build();
    this.arms = [new THREE.Mesh(armGeo, brass), new THREE.Mesh(armGeo, brass)];
    this.arms[0].rotation.y = Math.PI;
    this.key = new THREE.Mesh(keyGeo, brass);
    const bg = bannerGeometry();
    this.banners = [new THREE.Mesh(bg, cloth), new THREE.Mesh(bg, cloth)];
    const rollGeo = new Kit(rng).add(cyl(0.06, 0.06, 0.6, 8), RED, { rx: Math.PI / 2 }).build();
    this.rolls = [new THREE.Mesh(rollGeo, cloth), new THREE.Mesh(rollGeo, cloth)];
    const tg = trumpetGeometry(rng);
    this.trumpets = [new THREE.Mesh(tg, brass), new THREE.Mesh(tg, brass)];
    const poleGeo = new Kit(rng).add(cyl(0.018, 0.02, 0.5, 5), '#6B4A2F', { y: 0.25 }).add(blob(0.035, 0), GOLD, { y: 0.52 }).build();
    this.pole = new THREE.Mesh(poleGeo, brass);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.16, 0, 0, -0.08, 0.34], 3));
    pg.computeVertexNormals();
    this.pennant = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: GOLD, roughness: 1, side: THREE.DoubleSide }));
    this.pole.add(this.pennant);
    this.pennant.position.y = 0.48;
    this.group.add(...this.posts, ...this.arms, this.arc, this.key, ...this.banners, ...this.rolls, ...this.trumpets, this.pole);
    this.index = -1;
    this.unrollT = -1;
    this.blowT = -1;
  }

  // Where there is no ground to stand on, the posts are short and hold on to the platform's sides.
  place(p, nextAxis, y, held) {
    const w = p.r + 0.16;
    this.group.visible = true;
    this.group.position.set(p.x, y, p.z);
    this.group.rotation.set(0, nextAxis === 0 ? 0 : Math.PI / 2, 0);
    this.posts[0].position.set(0, 0, -w);
    this.posts[1].position.set(0, 0, w);
    const tall = held ? (ARCH_TOP + 0.55) / (ARCH_TOP - B) : 1;
    for (const post of this.posts) {
      post.scale.y = tall;
      post.position.y = ARCH_TOP * (1 - tall);
    }
    this.arc.scale.set(1, 0.5, w);
    this.key.position.set(0, ARCH_TOP + 0.08 + w * 0.5, 0);
    this.pole.position.set(0, ARCH_TOP + 0.2 + w * 0.5, 0);
    for (let i = 0; i < 2; i++) {
      const z = (i === 0 ? -1 : 1) * (w + 0.5);
      this.banners[i].position.set(0, ARCH_TOP - 0.05, z);
      this.rolls[i].position.set(0, ARCH_TOP - 0.05, z);
      this.trumpets[i].position.set(0, ARCH_TOP + 0.08, (i === 0 ? -1 : 1) * w);
      this.arms[i].position.set(0, ARCH_TOP - 0.03, (i === 0 ? -1 : 1) * (w + 0.37));
    }
  }

  reset(index, unrolled) {
    this.index = index;
    this.unrollT = unrolled ? 10 : -1;
    this.blowT = -1;
  }

  celebrate() {
    this.unrollT = 0;
    this.blowT = 0;
  }

  update(dt, now) {
    if (!this.group.visible) return;
    const rolled = this.unrollT < 0;
    if (!rolled) this.unrollT += dt;
    const u = rolled ? 0 : Math.min(1, this.unrollT / 0.55);
    const len = rolled ? 0.06 : 0.06 + 0.94 * easeOutBack(u, 1.6);
    for (let i = 0; i < 2; i++) {
      const b = this.banners[i];
      const phase = i * 1.7;
      b.scale.set(1 + 0.04 * Math.sin(now * 2.1 + phase), Math.max(0.04, len), 1);
      b.rotation.set(0, 0.1 * Math.sin(now * 1.6 + phase) * (rolled ? 0 : 1), 0.03 * Math.sin(now * 2.7 + phase));
      const r = this.rolls[i];
      r.position.y = ARCH_TOP - 0.05 - Math.max(0.04, len) * 1.2;
      const rs = rolled ? 1 : Math.max(0, 1 - u * 1.6);
      r.scale.setScalar(rs);
      r.visible = rs > 0.01;
    }
    let lift = 0;
    let pulse = 1;
    if (this.blowT >= 0) {
      this.blowT += dt;
      const t = this.blowT;
      lift = t < 0.15 ? t / 0.15 : t < 1.1 ? 1 : Math.max(0, 1 - (t - 1.1) / 0.3);
      pulse = 1 + 0.12 * Math.max(0, Math.sin(t * 30)) * (t < 1.1 ? 1 : 0);
      if (t > 1.5) this.blowT = -1;
    }
    this.trumpets[0].rotation.set(-0.5 - lift * 0.6, 0, 0);
    this.trumpets[1].rotation.set(0.5 + lift * 0.6, 0, 0);
    for (const t of this.trumpets) t.scale.setScalar(pulse);
    this.pennant.rotation.y = 0.5 * Math.sin(now * 6.5) + 0.2 * Math.sin(now * 2.1);
  }

  hide() {
    this.group.visible = false;
    this.index = -1;
  }

  topWorld(out) {
    out.set(0, ARCH_TOP + 0.6, 0);
    return this.group.localToWorld(out);
  }
}

export function buildPickup(material) {
  const rng = mulberry32(material === 'wood' ? 31 : 37);
  const k = new Kit(rng);
  if (material === 'wood') {
    const LOG = '#8A5A33';
    const END = '#E2BE85';
    for (const [x, y] of [[-0.075, 0.07], [0.075, 0.07], [0, 0.2]]) {
      k.add(cyl(0.07, 0.07, 0.36, 8), LOG, { x, y, rx: Math.PI / 2, vary: 0.08 });
      for (const z of [-0.181, 0.181]) k.add(cyl(0.055, 0.055, 0.004, 8), END, { x, y, z, rx: Math.PI / 2 });
    }
    k.add(cyl(0.165, 0.165, 0.035, 10), '#C9A45C', { y: 0.12, rx: Math.PI / 2, sy: 0.9 });
  } else {
    const ST = '#A9A59C';
    k.add(box(0.26, 0.16, 0.2), ST, { y: 0.08, ry: 0.2, vary: 0.07 });
    k.add(box(0.18, 0.13, 0.16), shade(ST, 1.1), { y: 0.22, x: 0.03, ry: -0.35, vary: 0.07 });
    k.add(blob(0.06, 0), shade(ST, 0.85), { x: -0.15, y: 0.04, z: 0.1 });
  }
  return k.build();
}
