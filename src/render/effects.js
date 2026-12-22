// Particle-ish effects: dust puffs, confetti, perfect ripples, music notes and wind-borne ambience.
import * as THREE from 'three';
import { mat } from './kit.js';

export function createEffects(scene) {
  const items = [];
  const puffGeo = new THREE.IcosahedronGeometry(0.1, 0);
  const confGeo = new THREE.PlaneGeometry(0.09, 0.05);
  const ringGeo = new THREE.RingGeometry(0.85, 1, 40);
  const noteTex = makeNoteTexture();

  function add(obj, life, step) { scene.add(obj); items.push({ obj, life, age: 0, step }); }

  return {
    dust(x, y, z, n = 8, color = '#ffffff') {
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.5;
        const v = new THREE.Vector3(Math.cos(a) * 1.4, 0.4 + Math.random() * 0.4, Math.sin(a) * 1.4);
        m.position.set(x, y + 0.05, z);
        add(m, 0.5 + Math.random() * 0.2, (it, dt) => {
          v.multiplyScalar(1 - dt * 5);
          m.position.addScaledVector(v, dt);
          const k = it.age / it.life;
          m.scale.setScalar(0.6 + k * 1.8);
          m.material.opacity = 0.85 * (1 - k);
        });
      }
    },
    ripple(x, y, z, color = '#ffffff', size = 0.6) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, y + 0.02, z);
      add(m, 0.6, (it) => { const k = it.age / it.life; m.scale.setScalar(size * (0.3 + k * 1.4)); m.material.opacity = 0.9 * (1 - k); });
    },
    confetti(x, y, z, n = 40, colors = ['#ff5d6c', '#ffd34d', '#3f6fd1', '#7ed957', '#ff8fc0']) {
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(confGeo, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide, transparent: true }));
        m.position.set(x, y, z);
        const v = new THREE.Vector3((Math.random() - 0.5) * 3, 2.5 + Math.random() * 2.5, (Math.random() - 0.5) * 3);
        const spin = new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10);
        add(m, 1.6 + Math.random() * 0.6, (it, dt) => {
          v.y -= 6 * dt; v.multiplyScalar(1 - dt * 1.6);
          m.position.addScaledVector(v, dt);
          m.rotation.x += spin.x * dt; m.rotation.y += spin.y * dt; m.rotation.z += spin.z * dt;
          m.material.opacity = Math.min(1, (it.life - it.age) * 3);
        });
      }
    },
    sparkle(x, y, z, color = '#fff7a8', n = 10) {
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color, transparent: true }));
        m.position.set(x, y, z);
        const v = new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 1.5, (Math.random() - 0.5) * 2);
        add(m, 0.7, (it, dt) => { v.y -= 3 * dt; m.position.addScaledVector(v, dt); m.rotation.y += dt * 8; m.material.opacity = 1 - it.age / it.life; });
      }
    },
    note(pos) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex, transparent: true, depthWrite: false }));
      s.scale.setScalar(0.35); s.position.copy(pos);
      const drift = (Math.random() - 0.5) * 0.8;
      add(s, 1.2, (it, dt) => { s.position.y += dt * 0.9; s.position.x += drift * dt; s.material.opacity = 1 - it.age / it.life; s.material.rotation = Math.sin(it.age * 8) * 0.3; });
    },
    update(dt) {
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        it.age += dt;
        if (it.age >= it.life) { scene.remove(it.obj); it.obj.material.dispose(); items.splice(i, 1); continue; }
        it.step(it, dt);
      }
    },
    clear() { for (const it of items) { scene.remove(it.obj); it.obj.material.dispose(); } items.length = 0; },
  };
}

function makeNoteTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffd34d'; g.strokeStyle = '#7a4b00'; g.lineWidth = 3;
  g.beginPath(); g.ellipse(22, 46, 11, 8, -0.4, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillRect(30, 10, 5, 38); g.strokeRect(30, 10, 5, 38);
  g.beginPath(); g.moveTo(33, 10); g.quadraticCurveTo(52, 16, 48, 32); g.lineWidth = 6; g.strokeStyle = '#ffd34d'; g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Drifting ambience (petals, leaves, snow, fireflies...) that follows the camera target. */
export function createAmbience(scene) {
  const N = 70;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * 3);
  const seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 22; pos[i * 3 + 1] = Math.random() * 6; pos[i * 3 + 2] = (Math.random() - 0.5) * 22;
    seeds[i] = Math.random() * 100;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const textures = {};
  // Orthographic camera: point size is in pixels, so scale by device pixel ratio.
  const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const material = new THREE.PointsMaterial({ size: 12 * dpr, transparent: true, depthWrite: false, sizeAttenuation: false });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  scene.add(points);
  let kind = null;
  const center = new THREE.Vector3();

  function setKind(k) {
    if (k === kind) return;
    kind = k;
    material.map = textures[k] || (textures[k] = particleTexture(k));
    material.size = dpr * (k === 'snow' ? 9 : k === 'firefly' || k === 'mote' || k === 'sparkle' || k === 'ember' ? 10 : 14);
    material.blending = k === 'firefly' || k === 'sparkle' || k === 'ember' || k === 'mote' ? THREE.AdditiveBlending : THREE.NormalBlending;
    material.needsUpdate = true;
  }

  return {
    setKind, points,
    update(t, dt, target, wind = 1, reduced = false) {
      center.lerp(target, 0.05);
      points.position.set(center.x, 0, center.z);
      const fall = kind === 'snow' ? 0.5 : kind === 'leaf' || kind === 'petal' ? 0.35 : kind === 'ember' ? -0.3 : 0.02;
      for (let i = 0; i < N; i++) {
        const s = seeds[i];
        let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
        const speed = reduced ? 0.3 : 1;
        x += (0.6 * wind + Math.sin(t * 0.7 + s) * 0.4) * dt * speed;
        z += Math.cos(t * 0.5 + s) * 0.3 * dt * speed;
        y += (-fall + Math.sin(t * 1.3 + s) * 0.25) * dt * speed;
        if (y < 0) y += 6; if (y > 6) y -= 6;
        if (x > 11) x -= 22; if (x < -11) x += 22;
        if (z > 11) z -= 22; if (z < -11) z += 22;
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      }
      geo.attributes.position.needsUpdate = true;
      if (kind === 'firefly' || kind === 'sparkle') material.opacity = 0.65 + Math.sin(t * 3) * 0.3;
      else material.opacity = 0.9;
    },
  };
}

function particleTexture(kind) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  g.translate(32, 32);
  const glow = (col) => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30); gr.addColorStop(0, col); gr.addColorStop(0.35, col); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-32, -32, 64, 64); };
  switch (kind) {
    case 'petal': g.fillStyle = '#ffb3cb'; g.rotate(0.6); g.beginPath(); g.ellipse(0, 0, 24, 12, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#ffd6e3'; g.beginPath(); g.ellipse(-6, -3, 10, 5, 0, 0, Math.PI * 2); g.fill(); break;
    case 'leaf': g.fillStyle = '#e8963c'; g.rotate(-0.5); g.beginPath(); g.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#b8621e'; g.lineWidth = 3; g.beginPath(); g.moveTo(-24, 0); g.lineTo(24, 0); g.stroke(); break;
    case 'snow': glow('rgba(255,255,255,1)'); break;
    case 'spray': glow('rgba(220,245,255,0.9)'); break;
    case 'firefly': glow('rgba(255,240,140,1)'); break;
    case 'mote': glow('rgba(200,255,250,1)'); break;
    case 'sparkle': g.fillStyle = '#fff3b0'; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 28, a = (i / 8) * Math.PI * 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); break;
    case 'ember': glow('rgba(255,160,80,1)'); break;
    default: glow('#fff');
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
