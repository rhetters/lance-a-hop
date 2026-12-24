import * as THREE from 'three';
import { art } from '../assets/art.js';

const TALL = 1.15;
const ASPECT = 360 / 460;

function lightTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  for (let i = 0; i < 12; i++) {
    const wide = i % 2 ? 0.07 : 0.13;
    const reach = i % 2 ? 96 : 126;
    const ray = g.createRadialGradient(0, 0, 10, 0, 0, reach);
    ray.addColorStop(0, 'rgba(255, 240, 170, 0.75)');
    ray.addColorStop(1, 'rgba(255, 232, 150, 0)');
    g.fillStyle = ray;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, reach, (i / 12) * Math.PI * 2 - wide, (i / 12) * Math.PI * 2 + wide);
    g.fill();
  }
  const glow = g.createRadialGradient(0, 0, 4, 0, 0, 78);
  glow.addColorStop(0, 'rgba(255, 250, 215, 0.95)');
  glow.addColorStop(0.5, 'rgba(255, 226, 120, 0.4)');
  glow.addColorStop(1, 'rgba(255, 220, 110, 0)');
  g.fillStyle = glow;
  g.fillRect(-128, -128, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// The Holy Grail, floating over the last platform. Once reached it rises above the hero.
export class Grail {
  constructor(scene, facing, viewDir) {
    this.group = new THREE.Group();
    this.group.quaternion.copy(facing);
    this.group.visible = false;
    this.toEye = viewDir;
    const map = new THREE.TextureLoader().load(art('grail'));
    map.colorSpace = THREE.SRGBColorSpace;
    this.cup = new THREE.Mesh(new THREE.PlaneGeometry(TALL * ASPECT, TALL), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    this.light = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: lightTexture(), transparent: true, depthWrite: false }));
    this.light.position.z = -0.05;
    this.light.renderOrder = 4;
    this.cup.renderOrder = 5;
    this.group.add(this.light, this.cup);
    scene.add(this.group);
    this.found = -1;
  }

  reset() {
    this.found = -1;
    this.group.visible = false;
  }

  reach() {
    this.found = 0;
  }

  // `p` is the platform it waits on, or null while that is still far off.
  update(p, y, dt, now, calm) {
    this.group.visible = !!p;
    if (!p) return;
    if (this.found >= 0) this.found += dt;
    const u = Math.min(1, Math.max(0, this.found) / 1.3);
    const rise = 1 - (1 - u) ** 3;
    const bob = calm ? 0 : 0.07 * Math.sin(now * 2);
    this.group.position.set(p.x, y + 1.15 + 2.15 * rise + bob, p.z).addScaledVector(this.toEye, 0.5);
    this.group.scale.setScalar(1 + 0.35 * rise);
    const pulse = calm ? 1 : 1 + 0.05 * Math.sin(now * 3.1);
    this.light.scale.setScalar((2.3 + 2.6 * rise) * pulse);
    this.light.rotation.z = calm ? 0 : now * 0.22;
  }
}
