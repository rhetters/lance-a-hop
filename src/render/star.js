import * as THREE from 'three';

// The platforms of space: plump yellow stars. The points reach a little past the round that can be landed on, and the
// dips between them stay close to it.
const POINTS = 5;
const DEEP = 0.62;
const around = 80;
const LIGHT = new THREE.Vector3(-0.62, 0.72, -0.2).normalize();

const edge = (a) => 1.04 + 0.13 * Math.cos(POINTS * (a - Math.PI / 4)) + 0.02 * Math.cos(2 * POINTS * (a - Math.PI / 4));
// From the middle of the top, over the plump rim, to the middle below: how far out, and how low.
const PROFILE = [[0, 0], [0.45, 0], [0.72, 0], [0.84, -0.02], [0.93, -0.08], [0.985, -0.18], [1, -0.3], [0.97, -0.42], [0.86, -0.53], [0.6, -DEEP], [0, -DEEP]];

export function starPlatform(hex) {
  const pos = [];
  const index = [];
  for (const [r, y] of PROFILE) {
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      // Round in the middle, a star at the rim.
      const out = r * (1 + (edge(a) - 1) * Math.min(1, r * r * 1.1));
      pos.push(Math.cos(a) * out, y, Math.sin(a) * out);
    }
  }
  for (let k = 0; k < PROFILE.length - 1; k++) {
    for (let i = 0; i < around; i++) {
      const [a, b] = [k * around + i, k * around + ((i + 1) % around)];
      index.push(a, b, a + around, b, b + around, a + around);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const base = new THREE.Color(hex);
  const dark = base.clone().multiply(new THREE.Color('#C9743A'));
  const pale = new THREE.Color('#FFF6C8');
  const n = new THREE.Vector3();
  const c = new THREE.Color();
  const tint = [];
  for (let i = 0; i < pos.length / 3; i++) {
    n.fromBufferAttribute(g.attributes.normal, i);
    const lit = Math.max(0, n.dot(LIGHT));
    const r = Math.hypot(pos[i * 3], pos[i * 3 + 2]);
    c.copy(dark).lerp(base, Math.min(1, 0.12 + lit * 1.35));
    // A glow in the middle, where a landing is perfect.
    if (pos[i * 3 + 1] > -0.05) c.lerp(pale, 0.75 * Math.max(0, 1 - r / 0.62) + 0.2 * Math.max(0, lit - 0.7));
    tint.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  g.computeBoundingSphere();
  return { geometry: g, material: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }) };
}
