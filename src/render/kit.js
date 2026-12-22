import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

function upness(pa, i) {
  const o = i * 3;
  const ux = pa[o + 3] - pa[o], uy = pa[o + 4] - pa[o + 1], uz = pa[o + 5] - pa[o + 2];
  const vx = pa[o + 6] - pa[o], vy = pa[o + 7] - pa[o + 1], vz = pa[o + 8] - pa[o + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  return len < 1e-9 ? 0 : Math.abs(ny) / len;
}

// Collects primitive parts, bakes a flat colour per face pair with slight tone
// variation, and merges everything into one geometry so each object is one draw call.
export class Kit {
  constructor(rng) {
    this.rng = rng;
    this.parts = [];
  }

  add(geo, color, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    }
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0);
    _q.setFromEuler(_e);
    _s.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    _p.set(o.x || 0, o.y || 0, o.z || 0);
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    const vary = o.vary ?? 0.035;
    _c.set(color);
    const pa = g.attributes.position.array;
    for (let i = 0; i < n; i += 6) {
      // Upward faces get a much smaller tone shift so tops read as one landing surface.
      // Lathe caps contain degenerate triangles, so the larger of the two normals is used.
      const up = Math.max(upness(pa, i), i + 3 < n ? upness(pa, i + 3) : 0);
      const k = 1 + (this.rng.next() * 2 - 1) * vary * (up > 0.9 ? 0.12 : 1);
      for (let j = i; j < Math.min(n, i + 6); j++) {
        col[j * 3] = _c.r * k;
        col[j * 3 + 1] = _c.g * k;
        col[j * 3 + 2] = _c.b * k;
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }

  build() {
    const merged = mergeGeometries(this.parts, false);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    merged.computeBoundingSphere();
    return merged;
  }
}

// Solid of revolution from a bottom-to-top profile of [radius, y] pairs.
export function lathe(profile, segments = 28) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y));
  return new THREE.LatheGeometry(pts, segments);
}

// Bevelled drum: top at yTop, flat underside at yBot.
export function drum(r, yTop, yBot, bevel = 0.06, segments = 28) {
  return lathe([[0, yBot], [r, yBot], [r, yTop - bevel], [r - bevel, yTop], [0, yTop]], segments);
}

// Raised annulus sitting on a surface at y.
export function ring(rIn, rOut, y, h = 0.02, segments = 28) {
  return lathe([[rIn, y - 0.01], [rOut, y - 0.01], [rOut, y + h], [rIn, y + h], [rIn, y - 0.01]], segments);
}

export function disc(r, y, h = 0.025, segments = 18) {
  return drum(r, y + h, y - 0.01, Math.min(0.012, h / 2), segments);
}

export function dome(r, y, flat = 0.45) {
  const g = new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  g.scale(1, flat, 1);
  g.translate(0, y, 0);
  return g;
}

// Rounded square whose silhouette stays within 5 percent of the unit footprint circle.
export function squircle(half, corner, yTop, yBot, bevel = 0.04) {
  const s = new THREE.Shape();
  const h = half - bevel;
  const c = Math.min(corner, h);
  s.moveTo(-h + c, -h);
  s.lineTo(h - c, -h);
  s.quadraticCurveTo(h, -h, h, -h + c);
  s.lineTo(h, h - c);
  s.quadraticCurveTo(h, h, h - c, h);
  s.lineTo(-h + c, h);
  s.quadraticCurveTo(-h, h, -h, h - c);
  s.lineTo(-h, -h + c);
  s.quadraticCurveTo(-h, -h, -h + c, -h);
  const depth = Math.max(0.01, yTop - yBot - bevel * 2);
  const g = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 5,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, yBot + bevel, 0);
  return g;
}

export function box(w, h, d) {
  return new THREE.BoxGeometry(w, h, d);
}

export function cyl(rTop, rBot, h, segments = 10) {
  return new THREE.CylinderGeometry(rTop, rBot, h, segments);
}

export function cone(r, h, segments = 10) {
  return new THREE.ConeGeometry(r, h, segments);
}

export function blob(r, detail = 0) {
  return new THREE.IcosahedronGeometry(r, detail);
}

export function shade(hex, k) {
  return new THREE.Color(hex).multiplyScalar(k);
}

export function mix(a, b, t) {
  return new THREE.Color(a).lerp(new THREE.Color(b), t);
}
