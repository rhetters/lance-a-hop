import * as THREE from 'three';

const FLAKES = 150;
const STREAKS = 9;
const WIDE = 15;
const HIGH = 26;

function flakeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(16, 16, 2, 16, 16, 15);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.55, 'rgba(255,255,255,0.9)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

const wrap = (v, span) => ((((v + span / 2) % span) + span) % span) - span / 2;

// Falling snow and a gust now and then. It is only for show: no hop is ever blown about.
export class Weather {
  constructor(scene, facing) {
    this.group = new THREE.Group();
    this.group.quaternion.copy(facing);
    this.group.visible = false;
    scene.add(this.group);
    this.flakes = Array.from({ length: FLAKES }, () => ({
      x: (Math.random() - 0.5) * WIDE, y: (Math.random() - 0.5) * HIGH, v: 0.8 + Math.random() * 1.1, sway: Math.random() * 6,
    }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.snowMat = new THREE.PointsMaterial({ map: flakeTexture(), size: 9, sizeAttenuation: false, transparent: true, depthTest: false, depthWrite: false, color: '#FFFFFF', fog: false });
    this.snow = new THREE.Points(geo, this.snowMat);
    this.snow.frustumCulled = false;
    this.snow.renderOrder = 8;
    this.lineMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false });
    const line = new THREE.PlaneGeometry(1, 0.035);
    this.streaks = Array.from({ length: STREAKS }, () => {
      const m = new THREE.Mesh(line, this.lineMat);
      m.renderOrder = 8;
      m.frustumCulled = false;
      m.position.set((Math.random() - 0.5) * WIDE, (Math.random() - 0.5) * HIGH, 0);
      m.scale.x = 1.6 + Math.random() * 2.4;
      this.group.add(m);
      return m;
    });
    this.group.add(this.snow);
    this.next = 4;
    this.gustT = -1;
    this.onGust = () => {};
  }

  // Returns how hard it blows just now, 0 to 1.
  update(weight, focus, toEye, dt, calm, pixels) {
    this.group.visible = weight > 0.02;
    if (!this.group.visible) {
      this.next = 3;
      this.gustT = -1;
      return 0;
    }
    if (this.gustT < 0 && !calm && weight > 0.8) {
      this.next -= dt;
      if (this.next <= 0) {
        this.gustT = 0;
        this.next = 7 + Math.random() * 6;
        this.onGust();
      }
    } else if (this.gustT >= 0) {
      this.gustT += dt;
      if (this.gustT > 2.2) this.gustT = -1;
    }
    const blow = this.gustT < 0 ? 0 : Math.sin((this.gustT / 2.2) * Math.PI) ** 1.4;
    this.group.position.copy(focus).addScaledVector(toEye, 20);
    const a = this.snow.geometry.attributes.position;
    const step = calm ? dt * 0.4 : dt;
    this.flakes.forEach((f, i) => {
      f.sway += step;
      f.x = wrap(f.x - step * (0.35 + 0.3 * Math.sin(f.sway * 1.3) + blow * 11 * (0.6 + f.v * 0.4)), WIDE);
      f.y = wrap(f.y - step * f.v * (1 + blow), HIGH);
      a.setXYZ(i, f.x, f.y, 0);
    });
    a.needsUpdate = true;
    this.snowMat.size = 6.5 * pixels;
    this.snowMat.opacity = 0.9 * weight;
    this.lineMat.opacity = 0.55 * blow * weight;
    for (const s of this.streaks) {
      s.visible = blow > 0.01;
      s.position.x -= dt * 17;
      if (s.position.x < -WIDE / 2 - 2) s.position.set(WIDE / 2 + 2, (Math.random() - 0.5) * HIGH, 0);
    }
    return blow * weight;
  }
}
