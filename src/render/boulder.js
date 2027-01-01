import * as THREE from 'three';

// Platforms of rock and of ice in Endless Mode: a flat top on a lump that hangs in space. What can be landed on is as round
// as everywhere, and the rim strays from it only a little. The sheet has the top on its left half and the side on its right.
const AROUND = 40;
// Going down: how far out, and how deep. Ice is a ball with its top cut off.
const ROCK = [[1, -0.13], [1.06, -0.46], [0.94, -0.92], [0.64, -1.38], [0.3, -1.68], [0.02, -1.78]];
const BALL = 1.16;
const ICE = Array.from({ length: 9 }, (_, i) => {
  const a = Math.asin(1 / BALL) + ((i + 1) / 9) * (Math.PI - Math.asin(1 / BALL));
  return [BALL * Math.sin(a) + 0.01, BALL * (Math.cos(a) - Math.cos(Math.asin(1 / BALL)))];
});

export function boulderPlatform(map, { tint, turn, icy }) {
  const pos = [];
  const uv = [];
  const col = [];
  const put = (x, y, z, u, v, c) => {
    pos.push(x, y, z);
    uv.push(u, v);
    col.push(c, c, c);
  };
  const rough = icy ? 0.25 : 1;
  const out = (a, k) => 1.03 + rough * (0.045 * Math.sin(2 * a + turn) + 0.035 * Math.sin(3 * a + turn * 2.3 + k * 0.7) + 0.03 * Math.sin(5 * a - turn + k * 1.9));
  // Light comes from the upper left of the screen, as on all that is painted.
  const lit = (a) => 0.84 + 0.24 * Math.cos(a - Math.PI * 1.02);
  const top = (a, r) => put(Math.cos(a) * r, 0, -Math.sin(a) * r, 0.25 + Math.cos(a) * r * 0.235, 0.5 + Math.sin(a) * r * 0.47, 1);
  const rings = [[0.94, 0], ...(icy ? ICE : ROCK)];
  for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * Math.PI * 2;
    const b = ((i + 1) / AROUND) * Math.PI * 2;
    top(0, 0);
    top(a, 0.94 * out(a, 0));
    top(b, 0.94 * out(b, 0));
    for (let k = 0; k < rings.length - 1; k++) {
      const at = (t, along, n) => {
        const r = rings[n][0] * out(t, n);
        const under = 1 - 0.5 * Math.max(0, (n - 2) / (rings.length - 3));
        put(Math.cos(t) * r, rings[n][1], -Math.sin(t) * r, 0.503 + along * 0.494, 1 - (0.004 + 0.99 * (n / (rings.length - 1))), lit(t) * under);
      };
      const [u, v] = [i / AROUND, (i + 1) / AROUND];
      at(a, u, k);
      at(a, u, k + 1);
      at(b, v, k + 1);
      at(a, u, k);
      at(b, v, k + 1);
      at(b, v, k);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return { geometry: g, material: new THREE.MeshBasicMaterial({ map, color: tint, vertexColors: true }) };
}
