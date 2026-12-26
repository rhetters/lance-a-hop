import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// What the knights ride in the lists: a horse's head on a stick. Made in code like the weapons, and
// facing +X like the heroes.
const COATS = [['#7a4a28', '#2e1a0f'], ['#e9e2d2', '#8d8474'], ['#3a332f', '#d8c9a6'], ['#b9773a', '#f3e4c0']];
const REIN = '#c8321f';
const GOLD = '#e2a93a';

// The stick runs up between the legs, from the turf behind to the head in front.
const STICK = { long: 1.12, tilt: 0.27, middle: [0.0, 0.2] };
const HEAD = { size: [0.8, 0.8, 0.8], at: [0.18, 0.04] };

const color = new THREE.Color();
export function paint(geo, shade) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const out = new Float32Array(n * 3);
  color.set(shade);
  for (let i = 0; i < n; i++) out.set([color.r, color.g, color.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

function plate(points, depth, shade, round = 0.03) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  shape.splineThru(points.slice(1).map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelSegments: 3, curveSegments: 20 });
  return paint(g.translate(0, 0, -depth / 2), shade);
}

const made = new Map();
let mat = null;

export function hobbyHorse(n) {
  const k = n % COATS.length;
  if (!made.has(k)) {
    const [coat, mane] = COATS[k];
    const ball = (r, x, y, z, shade) => paint(new THREE.SphereGeometry(r, 10, 8).translate(x, y, z), shade);
    const stick = paint(new THREE.CylinderGeometry(0.028, 0.028, STICK.long, 10).rotateZ(STICK.tilt - Math.PI / 2).translate(...STICK.middle, 0), '#a8703c');
    const head = plate([[0.36, 0.34], [0.34, 0.58], [0.4, 0.8], [0.52, 0.86], [0.68, 0.74], [0.86, 0.6], [0.87, 0.5], [0.78, 0.46], [0.64, 0.54], [0.58, 0.44], [0.56, 0.34], [0.36, 0.34]], 0.13, coat, 0.05);
    const hair = plate([[0.3, 0.36], [0.24, 0.56], [0.3, 0.8], [0.44, 0.95], [0.54, 0.88], [0.42, 0.8], [0.37, 0.6], [0.38, 0.38], [0.3, 0.36]], 0.07, mane);
    const ears = [-1, 1].map((s) => paint(new THREE.ConeGeometry(0.045, 0.15, 6).translate(0.49, 0.99, s * 0.075), coat));
    const eyes = [-1, 1].map((s) => ball(0.032, 0.62, 0.73, s * 0.115, '#1c120c'));
    const strap = paint(new THREE.TorusGeometry(0.125, 0.018, 6, 18).scale(1, 1, 0.95).rotateY(Math.PI / 2).rotateZ(-0.62).translate(0.73, 0.6, 0), REIN);
    const rings = [-1, 1].map((s) => ball(0.032, 0.7, 0.57, s * 0.13, GOLD));
    const rein = paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.7, 0.57, 0.14], [0.45, 0.42, 0.2], [0.18, 0.42, 0.16]].map((p) => new THREE.Vector3(...p))), 12, 0.014, 5), REIN);
    const top = [head, hair, ...ears, ...eyes, strap, ...rings, rein].map((g) => (g.index ? g.toNonIndexed() : g).scale(...HEAD.size).translate(...HEAD.at, 0));
    const parts = [stick.index ? stick.toNonIndexed() : stick, ...top];
    made.set(k, mergeGeometries(parts, false));
  }
  mat ||= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  return new THREE.Mesh(made.get(k), mat);
}
