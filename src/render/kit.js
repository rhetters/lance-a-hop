// Shared low-poly building blocks and a cached toon material palette.
import * as THREE from 'three';

let gradientMap = null;
function getGradient() {
  if (gradientMap) return gradientMap;
  const data = new Uint8Array([90, 170, 230, 255]);
  gradientMap = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  gradientMap.minFilter = gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.needsUpdate = true;
  return gradientMap;
}

const cache = new Map();
/** Cached toon material for a colour. opts: {emissive, transparent, opacity, side, flat} */
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: getGradient(), ...opts });
  cache.set(key, m);
  return m;
}
export function basic(color, opts = {}) {
  return new THREE.MeshBasicMaterial({ color, ...opts });
}

export function mesh(geo, material, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, shadow = true } = {}) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(s[0], s[1], s[2]);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  return m;
}

export const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, seg = 20) => new THREE.CylinderGeometry(rt, rb, h, seg),
  sphere: (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h),
  cone: (r, h, seg = 16) => new THREE.ConeGeometry(r, h, seg),
  torus: (r, t, rs = 8, ts = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, rs, ts, arc),
  capsule: (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14),
  rounded: (w, h, d, r = 0.06) => roundedBox(w, h, d, r),
};

// Cheap rounded box: a box whose vertices are pushed toward a superellipsoid.
function roundedBox(w, h, d, r) {
  const geo = new THREE.BoxGeometry(w, h, d, 4, 4, 4);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const c = new THREE.Vector3(
      Math.max(-hw, Math.min(hw, v.x)), Math.max(-hh, Math.min(hh, v.y)), Math.max(-hd, Math.min(hd, v.z)));
    const n = v.clone().sub(c);
    if (n.lengthSq() > 0) { n.normalize().multiplyScalar(r); v.copy(c).add(n); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A waving cloth: plane hung from its top edge. Call cloth.userData.wave(t, strength). */
export function cloth(w, h, color, { segX = 6, segY = 4, side = THREE.DoubleSide, pinTop = true, pinLeft = false } = {}) {
  const geo = new THREE.PlaneGeometry(w, h, segX, segY);
  geo.translate(pinLeft ? w / 2 : 0, pinTop ? -h / 2 : 0, 0);
  const base = Float32Array.from(geo.attributes.position.array);
  const m = new THREE.Mesh(geo, mat(color, { side }));
  m.castShadow = true;
  m.userData.wave = (t, strength = 1, phase = 0) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const bx = base[i * 3], by = base[i * 3 + 1];
      const k = pinLeft ? bx / w : (pinTop ? -by / h : 0.5);
      p.array[i * 3 + 2] = Math.sin(t * 6 + phase + (pinLeft ? bx : -by) * 5) * 0.06 * k * strength;
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  };
  return m;
}

export function hexToColor(hex) { return new THREE.Color(hex); }
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp01 = (t) => Math.max(0, Math.min(1, t));
export const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Damped spring helper for squish/bounce effects. */
export function spring(k = 180, damp = 12) {
  return { x: 0, v: 0, target: 0, step(dt) {
    const a = -k * (this.x - this.target) - damp * this.v;
    this.v += a * dt; this.x += this.v * dt; return this.x;
  } };
}
