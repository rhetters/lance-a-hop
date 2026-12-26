import * as THREE from 'three';
import { SCENE } from '../data/config.js';
import { put } from './field.js';

// The Lantern Path's trodden way, its lanterns, which all go out and come on as one, and the dark between.
const LAMP = 1.45;
// How often one flickers before it burns, and for how long.
const FLICKER = 0.24;
// How many lanterns can be in sight at once.
const NEAR = 14;
// A platform whose middle is farther than this from every light, as seen on the screen, would never be seen.
const DIM = 1.9;
// How much shorter the ground looks up the screen than across it, and how far above its foot a lantern's light sits.
const FLAT = 0.57;
const RISE = 0.6;

const VERT = `
  uniform vec2 uHalf;
  varying vec2 vAt;
  void main() {
    vAt = position.xy * 2.0 * uHalf;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }`;

const FRAG = `
  uniform vec2 uHero;
  uniform vec2 uLamps[${NEAR}];
  uniform float uLight;
  varying vec2 vAt;
  void main() {
    float near = 1.0 - smoothstep(0.3, 0.85, length((vAt - uHero) * vec2(1.0, 0.9)));
    float lamp = 0.0;
    for (int i = 0; i < ${NEAR}; i++) lamp = max(lamp, 1.0 - smoothstep(0.7, 2.5, length(vAt - uLamps[i])));
    gl_FragColor = vec4(vec3(0.0), 1.0 - max(0.8 * near, 0.95 * lamp * uLight));
  }`;

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const light = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  light.addColorStop(0, 'rgba(255, 214, 130, 1)');
  light.addColorStop(0.35, 'rgba(255, 186, 90, 0.42)');
  light.addColorStop(1, 'rgba(255, 170, 60, 0)');
  g.fillStyle = light;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function dirtTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#b98f5c';
  g.fillRect(0, 0, 256, 256);
  // The same every time, so nothing is left to chance.
  for (let i = 0; i < 260; i++) {
    const [x, y] = [(i * 97) % 256, (i * 61 + (i * i) % 37) % 256];
    g.fillStyle = ['#a47a49', '#cba571', '#96703f'][i % 3];
    g.beginPath();
    g.ellipse(x, y, 3 + (i % 5), 2 + (i % 3), i, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// From platform to platform along the ground, with a darker border.
export function layPath(field, run) {
  const y = SCENE.hazardY;
  const strip = (half, colour, lift, map) => {
    const pos = [];
    const uv = [];
    const quad = (...corners) => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const [x, z] = corners[i];
        pos.push(x, y + lift, z);
        uv.push(x / 3, z / 3);
      }
    };
    run.list.forEach((p, i) => {
      for (let k = 0; k < 20; k++) {
        const [a, b] = [(k / 20) * Math.PI * 2, ((k + 1) / 20) * Math.PI * 2];
        quad([p.x, p.z], [p.x + Math.cos(a) * half, p.z - Math.sin(a) * half], [p.x + Math.cos(b) * half, p.z - Math.sin(b) * half], [p.x, p.z]);
      }
      const q = run.list[i + 1];
      if (!q) return;
      const far = Math.hypot(q.x - p.x, q.z - p.z);
      const [sx, sz] = [(-(q.z - p.z) / far) * half, ((q.x - p.x) / far) * half];
      quad([p.x + sx, p.z + sz], [q.x + sx, q.z + sz], [q.x - sx, q.z - sz], [p.x - sx, p.z - sz]);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    field.scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: colour, map, side: THREE.DoubleSide })));
  };
  strip(1.18, '#4d4a26', 0.008, null);
  strip(1.02, '#ffffff', 0.014, dirtTexture());
}

export class Lanterns {
  constructor(field, run) {
    this.field = field;
    this.glow = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false });
    const quad = new THREE.PlaneGeometry(1, 1);
    this.lights = new THREE.Group();
    // Beside every other platform, on the side the way does not turn to, and beside those that would be left in the dark.
    const spots = run.list.map((p, i) => {
      const side = (run.list[i + 1] || p).axis ? 1 : -1;
      const [x, d] = [(p.x + p.z) * Math.SQRT1_2, (p.x - p.z) * Math.SQRT1_2];
      return { i, x, d, lampX: x + side * (p.r + 0.8), lampD: d + 0.35 };
    });
    const even = spots.filter(({ i }) => i % 2 === 0);
    const seen = (s) => even.some((l) => Math.hypot(l.lampX - s.x, (l.lampD - s.d) * FLAT + RISE) < DIM);
    for (const s of spots) {
      if (s.i % 2 && seen(s)) continue;
      const { lampX: x, lampD: d } = s;
      field.stand('m-mooring', x, d, LAMP).mesh.position.y = SCENE.hazardY + 0.02;
      const light = new THREE.Mesh(quad, this.glow);
      light.quaternion.copy(field.facing);
      put(light.position, x + LAMP * 0.09, SCENE.hazardY, d).addScaledVector(field.up, LAMP * 1.02);
      light.scale.setScalar(4.2);
      light.renderOrder = 902;
      light.userData.by = s.i;
      this.lights.add(light);
    }
    field.scene.add(this.lights);
    this.uniforms = { uHalf: { value: new THREE.Vector2() }, uHero: { value: new THREE.Vector2() }, uLamps: { value: Array.from({ length: NEAR }, () => new THREE.Vector2()) }, uLight: { value: 1 } };
    this.dark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    }));
    this.dark.frustumCulled = false;
    this.dark.renderOrder = 900;
    field.scene.add(this.dark);
    this.v = new THREE.Vector3();
  }

  update(run) {
    const { lit } = run;
    // Out at once, and on with a flicker. Whoever wants less motion sees it come on without.
    let light = lit.on ? 1 : Math.max(0, 1 - lit.since / 0.09);
    if (lit.on && lit.since < FLICKER && !this.field.still()) light = Math.floor(lit.since / 0.045) % 2 ? 0.25 : 0.9;
    this.glow.opacity = 0.55 * light;
    this.lights.visible = light > 0;
    const { camera, lead: at } = this.field;
    const u = this.uniforms;
    // There is nothing to see but the hero and, while they burn, what stands about each lantern.
    u.uLight.value = light;
    const v = this.v.copy(at).setY(at.y + 0.45).project(camera);
    u.uHalf.value.set(camera.right, camera.top);
    u.uHero.value.set(v.x * camera.right, v.y * camera.top);
    const lamps = this.lights.children;
    const first = Math.min(lamps.length - NEAR, lamps.findIndex((l) => l.userData.by >= run.cur - 4));
    u.uLamps.value.forEach((spot, i) => {
      v.copy(lamps[first + i].position).project(camera);
      // Lower than the flame, as it is the ground that is to be seen.
      spot.set(v.x * camera.right, v.y * camera.top - RISE);
    });
  }
}
