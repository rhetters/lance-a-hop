import * as THREE from 'three';

// The platforms of space: carved golden stars. What can be landed on is as round as everywhere: the points reach a little
// past it, and the dips stay a little short of it. The same numbers are in art/tools/space.py, which paints the sheet.
const OUTER = 1.26;
const INNER = 0.8;
const TURN = -Math.PI / 4 + 0.2;
const FAR = 1.3;
const DEEP = 0.62;
const LIGHT = new THREE.Vector2(-0.8, -0.6);

export function starPlatform(map, tint) {
  const pos = [];
  const uv = [];
  const col = [];
  const put = (x, y, z, u, v, c) => {
    pos.push(x, y, z);
    uv.push(u, v);
    col.push(c, c, c);
  };
  const corner = (i) => {
    const a = TURN + (i * Math.PI) / 5;
    const r = i % 2 ? INNER : OUTER;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const top = (x, z) => put(x, 0, z, 0.25 + (x / FAR) * 0.249, 0.5 - (z / FAR) * 0.498, 1);
  for (let i = 0; i < 10; i++) {
    const [ax, az] = corner(i);
    const [bx, bz] = corner(i + 1);
    top(0, 0);
    top(bx, bz);
    top(ax, az);
    // Each side is flat, and lit from the upper left of the screen like all that is painted.
    const long = Math.hypot(bx - ax, bz - az);
    const c = 0.8 + 0.26 * (((bz - az) / long) * LIGHT.x - ((bx - ax) / long) * LIGHT.y);
    const [u0, u1] = [0.504, 0.996];
    const at = (x, z, u, low) => put(x * (low ? 0.93 : 1), low ? -DEEP : 0, z * (low ? 0.93 : 1), u, low ? 0.004 : 0.996, c);
    at(ax, az, u0);
    at(bx, bz, u1);
    at(bx, bz, u1, true);
    at(ax, az, u0);
    at(bx, bz, u1, true);
    at(ax, az, u0, true);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return { geometry: g, material: new THREE.MeshBasicMaterial({ map, color: tint, vertexColors: true, side: THREE.DoubleSide }) };
}

// The light and the sparks round a star, on a sheet that stands behind it.
const sheet = new THREE.PlaneGeometry(4.1, 4.1);
let shine = null;
export function starGlow(map, facing, away, size) {
  shine ??= new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false });
  const m = new THREE.Mesh(sheet, shine);
  m.quaternion.copy(facing);
  // A platform is only made wider or narrower, never higher, and this has to come out straight behind it.
  m.position.copy(away).multiplyScalar(3);
  m.position.x /= size;
  m.position.z /= size;
  m.position.y -= 0.25;
  m.renderOrder = -1;
  return m;
}
