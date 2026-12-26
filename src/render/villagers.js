import * as THREE from 'three';

// The people who watch in the stands, drawn here: each once with the arms down and once cheering. All of them are one
// mesh, and the graphics chip moves them, so a crowd costs next to nothing.
const CELL = 160;
const INK = '#4a2812';
// Tunic, trim, skin, what is on the head and its colour, and hair.
const FOLK = [
  ['#c43a26', '#f3d9a0', '#f2c196', 'hood', '#8e2417', '#5b3417'],
  ['#3f6fb0', '#f3e6c4', '#eeb48a', 'straw', '#e3b34a', '#7a4a20'],
  ['#5c9a3c', '#f0d27a', '#c98d5e', 'cap', '#2f6a2a', '#2b1a10'],
  ['#e0a030', '#8a4a1a', '#f5cba4', 'veil', '#f7efdc', '#a8602a'],
  ['#8a5aa8', '#f3e6c4', '#f0bd92', 'braids', '#d9a441', '#d9a441'],
  ['#a86a3a', '#f3d9a0', '#dfa274', 'bald', '#ddd3c2', '#ddd3c2'],
  ['#2f8f8a', '#f6e3b0', '#8d5a38', 'cap', '#c43a26', '#1f130c'],
  ['#d8708a', '#fff1d6', '#f7d0ac', 'flowers', '#f2c84b', '#6b3a1c'],
];

function person(g, [tunic, trim, skin, wears, cover, hair], cheers) {
  const draw = (fill, path, line = 5) => {
    g.beginPath();
    path();
    g.strokeStyle = INK;
    g.lineWidth = line;
    g.stroke();
    g.fillStyle = fill;
    g.fill();
  };
  const ball = (fill, x, y, rx, ry = rx, line = 5) => draw(fill, () => g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2), line);
  const arm = (points) => {
    for (const [colour, width] of [[INK, 21], [tunic, 14]]) {
      g.strokeStyle = colour;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(...points[0]);
      g.quadraticCurveTo(...points[1], ...points[2]);
      g.stroke();
    }
    ball(skin, ...points[2], 8.5, 8.5, 4);
  };
  g.lineCap = g.lineJoin = 'round';
  if (wears === 'braids') for (const s of [-1, 1]) draw(hair, () => g.ellipse(80 + s * 27, 88, 8, 22, s * -0.15, 0, Math.PI * 2));
  if (cheers) for (const s of [-1, 1]) arm([[80 + s * 24, 106], [80 + s * 50, 84], [80 + s * 46, 40]]);
  draw(tunic, () => {
    g.moveTo(46, 164);
    g.bezierCurveTo(44, 112, 54, 96, 80, 96);
    g.bezierCurveTo(106, 96, 116, 112, 114, 164);
    g.closePath();
  });
  g.fillStyle = trim;
  g.fillRect(48, 138, 64, 8);
  draw(trim, () => {
    g.moveTo(66, 98);
    g.lineTo(80, 118);
    g.lineTo(94, 98);
    g.closePath();
  }, 3);
  if (!cheers) for (const s of [-1, 1]) arm([[80 + s * 26, 110], [80 + s * 40, 130], [80 + s * 15, 136]]);

  if (wears === 'hood') draw(cover, () => g.ellipse(80, 68, 34, 37, 0, 0, Math.PI * 2));
  else if (wears === 'veil') draw(cover, () => {
    g.moveTo(48, 104);
    g.bezierCurveTo(40, 30, 120, 30, 112, 104);
    g.closePath();
  });
  else ball(hair, 80, 65, 30, 31);
  ball(skin, 80, 72, 25, 26, 4);
  // The fringe, or a beard for whoever has no hair.
  g.fillStyle = hair;
  if (wears === 'bald') {
    ball(skin, 80, 56, 22, 17, 0.01);
    g.beginPath();
    g.ellipse(80, 86, 21, 15, 0, 0, Math.PI);
    g.fill();
  } else if (wears !== 'hood') {
    g.beginPath();
    g.ellipse(80, 56, 25, 12, 0, Math.PI, Math.PI * 2);
    g.fill();
  }
  if (wears === 'straw') {
    draw(cover, () => g.ellipse(80, 40, 20, 17, 0, Math.PI, Math.PI * 2));
    ball(cover, 80, 46, 40, 8.5);
    g.fillStyle = '#a3331f';
    g.fillRect(61, 35, 38, 6);
  }
  if (wears === 'cap') {
    draw(cover, () => {
      g.moveTo(50, 54);
      g.bezierCurveTo(48, 20, 104, 20, 110, 54);
      g.closePath();
    });
    draw('#f7efdc', () => g.ellipse(106, 28, 5, 17, 0.6, 0, Math.PI * 2), 3);
  }
  if (wears === 'flowers') for (let i = 0; i < 6; i++) ball(i % 2 ? cover : '#fff6e6', 55 + i * 10, 51 - 9 * Math.sin(((i + 0.5) / 6) * Math.PI), 6.5, 6.5, 2.5);
  g.fillStyle = 'rgba(226, 98, 74, 0.45)';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(80 + s * 15, 80, 5.5, 4, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#2b1a10';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(80 + s * 9.5, 71, 3.4, 4.6, 0, 0, Math.PI * 2);
    g.fill();
  }
  if (cheers) {
    g.fillStyle = '#7a2416';
    g.beginPath();
    g.ellipse(80, 82, 9, 9, 0, 0, Math.PI);
    g.fill();
  } else {
    g.strokeStyle = '#7a3a1c';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(80, 79, 7, 0.25, Math.PI - 0.25);
    g.stroke();
  }
}

function sheet() {
  const c = document.createElement('canvas');
  c.width = CELL * FOLK.length;
  c.height = CELL * 2;
  const g = c.getContext('2d');
  FOLK.forEach((one, i) => [false, true].forEach((cheers, row) => {
    g.save();
    g.beginPath();
    g.rect(i * CELL, row * CELL, CELL, CELL);
    g.clip();
    g.translate(i * CELL, row * CELL);
    person(g, one, cheers);
    g.restore();
  }));
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

let shared = null;

// `seats` are places in the world: [x, y, z]. `facing` turns a picture to the eye.
export function crowd(seats, facing, rng, size = 0.98) {
  shared ||= sheet();
  const quad = new THREE.PlaneGeometry(size, size).translate(0, size / 2, 0).applyQuaternion(facing);
  const geometry = new THREE.InstancedBufferGeometry().copy(quad);
  geometry.instanceCount = seats.length;
  geometry.setAttribute('seat', new THREE.InstancedBufferAttribute(new Float32Array(seats.flat()), 3));
  geometry.setAttribute('folk', new THREE.InstancedBufferAttribute(new Float32Array(seats.flatMap(() => [rng.int(0, FOLK.length - 1), rng.next(), rng.range(0.92, 1.08)])), 3));
  const uniforms = { map: { value: shared }, uTime: { value: 0 }, uCheer: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute vec3 seat, folk;
uniform float uTime, uCheer;
varying vec2 vUv;
void main() {
  // Each has a beat of their own. The louder the crowd, the more of them have their arms up, and the higher they jump.
  float beat = uTime * (4.5 + folk.y * 2.5) + folk.y * 40.0;
  float up = step(0.72 - 1.1 * uCheer, sin(uTime * (0.7 + folk.y) + folk.y * 90.0));
  vUv = vec2((folk.x + uv.x) / ${FOLK.length}.0, (uv.y + 1.0 - up) * 0.5);
  vec3 p = position * folk.z + seat;
  p.y += abs(sin(beat)) * (0.02 + up * (0.07 + 0.12 * uCheer));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: `uniform sampler2D map;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(map, vUv);
  if (gl_FragColor.a < 0.5) discard;
  // A little quieter than the riders.
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.42, 0.24, 0.12), 0.16);
  #include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
