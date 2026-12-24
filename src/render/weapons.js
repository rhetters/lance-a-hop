import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintedLance } from './hero-model.js';

// What each sculpted hero carries. Every piece stands with its butt at the origin and its
// point up. `hold` is where the fist sits, measured from the butt. `low` and `fly` are how far
// the point is raised at full charge and in the air, in radians; `strike` the same for a blow in the lists, and `aside`
// how far that goes to the right; `rest` is where it points at ease.
const STEEL = '#c3c9d1';
const STEEL_DARK = '#8f98a5';
const BLADE = '#dbe6ee';
const BLADE_DARK = '#9fb1c0';
const WOOD = '#8a5230';
const GOLD = '#e2a93a';
const GOLD_DARK = '#b9802a';

const color = new THREE.Color();

// Colours a piece, either all one shade or by a function of each point.
function paint(geo, shade, flat = false) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  if (flat) g.computeVertexNormals();
  const p = g.attributes.position;
  const out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const t = i - (i % 3);
    const face = (k) => (p.getComponent(t, k) + p.getComponent(t + 1, k) + p.getComponent(t + 2, k)) / 3;
    color.set(typeof shade === 'function' ? shade(p.getX(i), p.getY(i), p.getZ(i), face) : shade);
    out.set([color.r, color.g, color.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

const turned = (rows, seg = 12) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), seg);

// A run of turned sections: [colour, [radius, height], ...].
const sections = (...list) => list.map(([c, ...rows]) => paint(turned(rows), c));

// Four-sided and thin, light on one side of the ridge and dark on the other.
function blade(rows, thin = 0.32) {
  return paint(turned(rows, 4).scale(1, 1, thin), (x, y, z, face) => (face(0) < 0 ? BLADE : BLADE_DARK), true);
}

function plate(points, depth, shade) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return paint(g, shade);
}

const mirrored = (points) => [...points, ...points.slice().reverse().map(([x, y]) => [-x, y])];

function stripedLance() {
  const rows = [];
  for (let i = 0; i <= 56; i++) rows.push([0.062 - 0.054 * (i / 56), 0.46 + 0.86 * (i / 56)]);
  const twist = (x, y) => {
    const turn = (Math.atan2(y.x, y.z) / (Math.PI * 2) + x * 4.2) % 1;
    return x > 1.13 ? STEEL : (turn + 1) % 1 < 0.5 ? '#2f9a4f' : '#eef0ee';
  };
  return [
    paint(new THREE.SphereGeometry(0.045, 10, 8).translate(0, 0.045, 0), STEEL),
    ...sections([WOOD, [0.024, 0.07], [0.024, 0.34]], [STEEL, [0.02, 0.34], [0.115, 0.34], [0.118, 0.36], [0.07, 0.46], [0.0, 0.47]]),
    paint(turned(rows, 20), (x, y, z) => twist(y, { x, z })),
  ];
}

function blueLance() {
  return sections(
    [GOLD, [0, 0], [0.045, 0.05], [0.02, 0.09]],
    ['#35589b', [0.024, 0.08], [0.024, 0.34]],
    [GOLD, [0.02, 0.34], [0.112, 0.34], [0.116, 0.365], [0.064, 0.46], [0, 0.47]],
    ['#2c5fc0', [0.056, 0.46], [0.03, 1.12]],
    [GOLD_DARK, [0.03, 1.12], [0.042, 1.13], [0.042, 1.155], [0.028, 1.165]],
    [GOLD, [0.028, 1.165], [0.055, 1.21], [0, 1.36]],
  );
}

function queenSpear() {
  const curl = mirrored([[0, 0.99], [0.05, 0.985], [0.1, 0.945], [0.115, 0.9], [0.15, 0.95], [0.135, 1.02], [0.09, 1.045], [0.05, 1.03]]);
  return [
    ...sections(
      [GOLD, [0, 0], [0.045, 0.07], [0.024, 0.1]],
      [WOOD, [0.024, 0.09], [0.024, 0.8]],
      ['#2f9cc4', [0.026, 0.78], [0.036, 0.8], [0.036, 0.85], [0.03, 0.86], [0.037, 0.875], [0.036, 0.94], [0.026, 0.95]],
      [GOLD, [0.03, 0.94], [0.042, 0.95], [0.042, 0.975], [0.03, 1.0]],
      [GOLD, [0.03, 1.0], [0.036, 1.05], [0, 1.2]],
    ),
    plate(curl, 0.03, GOLD),
    blade([[0, 1.02], [0.085, 1.11], [0, 1.4]]),
  ];
}

function dragonSpear() {
  const leaf = (s) => [[0, 0.98], [s * 0.05, 0.97], [s * 0.1, 0.9], [s * 0.135, 0.98], [s * 0.1, 1.06], [s * 0.05, 1.05], [0, 1.03]];
  return [
    ...sections(
      [GOLD, [0, 0], [0.045, 0.06], [0.026, 0.1]],
      [WOOD, [0.026, 0.09], [0.026, 0.88]],
      [GOLD, [0.03, 0.86], [0.046, 0.87], [0.046, 0.9], [0.034, 0.92], [0.044, 0.98], [0.03, 1.04], [0, 1.2]],
    ),
    plate(leaf(1), 0.03, '#2f9440'),
    plate(leaf(-1).reverse(), 0.03, '#3cab4d'),
    blade([[0, 1.03], [0.09, 1.13], [0, 1.38]]),
  ];
}

function starWand() {
  const star = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.062 : 0.135;
    const a = (i / 10) * Math.PI * 2 + 0.12;
    star.push([Math.sin(a) * r, 0.62 + Math.cos(a) * r]);
  }
  return [
    ...sections([GOLD_DARK, [0, 0], [0.02, 0.01], [0.015, 0.05], [0.015, 0.55]]),
    plate(star.reverse(), 0.035, (x, y) => (Math.hypot(x, y - 0.62) < 0.08 ? '#fff3b0' : '#f7cf4e')),
  ];
}

function crookedStaff() {
  const path = [[0, 0], [0.0, 0.2], [0.005, 0.42], [0.015, 0.64], [0.075, 0.78], [0.02, 0.94], [0.05, 1.04], [0.13, 1.09], [0.21, 1.02], [0.2, 0.93], [0.14, 0.92]];
  const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const wood = (x, y) => (Math.sin(y * 31 + x * 17) > 0.4 ? '#6f452b' : '#7d5033');
  return [
    paint(new THREE.TubeGeometry(curve, 52, 0.034, 8), wood),
    paint(new THREE.SphereGeometry(0.034, 8, 6), '#6f452b'),
    paint(new THREE.SphereGeometry(0.04, 8, 6).translate(0.14, 0.92, 0), '#7d5033'),
  ];
}

function kingSword() {
  const guard = mirrored([[0, 0.265], [0.12, 0.275], [0.15, 0.245], [0.2, 0.285], [0.165, 0.33], [0.12, 0.31], [0.04, 0.33], [0, 0.43]].slice(1, -1));
  return [
    paint(new THREE.OctahedronGeometry(0.055).scale(1, 1, 0.8).translate(0, 0.045, 0), GOLD, true),
    ...sections(['#6b3f28', [0.024, 0.07], [0.028, 0.17], [0.024, 0.28]]),
    plate(guard, 0.045, GOLD),
    plate([[-0.035, 0.32], [0.035, 0.32], [0, 0.44]], 0.05, GOLD_DARK),
    paint(new THREE.OctahedronGeometry(0.032).scale(1.2, 0.9, 1.5).translate(0, 0.295, 0), '#3f86d8', true),
    blade([[0.066, 0.3], [0.078, 0.95], [0, 1.12]], 0.3),
  ];
}

function forgeHammer() {
  const block = (w, h, d, x) => new THREE.BoxGeometry(w, h, d).translate(x, 0.56, 0);
  return [
    ...sections([WOOD, [0, 0], [0.036, 0.005], [0.036, 0.03], [0.027, 0.05], [0.027, 0.7], [0.036, 0.7], [0.03, 0.73], [0, 0.735]]),
    paint(block(0.26, 0.19, 0.19, 0), STEEL_DARK, true),
    paint(block(0.07, 0.225, 0.225, 0.15), '#a4adb8', true),
    paint(block(0.07, 0.225, 0.225, -0.15), '#a4adb8', true),
  ];
}

const MAKE = {
  galahop: { build: stripedLance, length: 1.32, hold: 0.24 },
  bounceivere: { build: blueLance, length: 1.36, hold: 0.24 },
  guinevault: { build: queenSpear, length: 1.4, hold: 0.36 },
  uther: { build: dragonSpear, length: 1.38, hold: 0.36 },
  lady: { build: starWand, length: 0.75, hold: 0.16, low: 0.2, fly: 0.45 },
  merlin: { build: crookedStaff, length: 1.12, hold: 0.42, low: 0.5, fly: 0.7 },
  arthur: { build: kingSword, length: 1.12, hold: 0.17 },
  percivault: { build: forgeHammer, length: 0.74, hold: 0.16, low: -0.12, fly: 0.8, strike: 0.95, aside: 0.55, rest: [1, 0.28, 0.04], span: 0.4 },
};

const REST = [0.26, 1, 0.06];
const ready = new Map();
let mat = null;

export function weaponFor(id) {
  const spec = MAKE[id];
  if (!spec) return { ...paintedLance(1.34), length: 1.34, hold: 0.26, rest: REST };
  if (!mat) mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  if (!ready.has(id)) ready.set(id, mergeGeometries(spec.build().map((g) => (g.index ? g.toNonIndexed() : g)), false));
  return { rest: REST, ...spec, shaft: new THREE.Mesh(ready.get(id), mat), pennon: null };
}
