import * as THREE from 'three';
import { CAMERA, SCENE, WORLD } from '../config.js';
import { createGenerator } from '../sim/generation.js';

// The painted ground of the first stages: the Village grass runs down to a bank, then the River,
// then the far bank. Where one ends and the next begins is a place, not a fade.
const SIZE = 220;
// Up the screen, and across it, on the ground.
export const onward = (x, z) => (x - z) * Math.SQRT1_2;
export const across = (x, z) => (x + z) * Math.SQRT1_2;

const VERT = `
  varying vec2 vAt;
  varying float vFar;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vec4 v = viewMatrix * w;
    vAt = w.xz;
    vFar = -v.z;
    gl_Position = projectionMatrix * v;
  }`;

const FRAG = `
  uniform sampler2D uGrass;
  uniform sampler2D uWater;
  uniform float uNear;
  uniform float uEnd;
  uniform float uTime;
  uniform vec3 uFog;
  uniform vec2 uFogAt;
  varying vec2 vAt;
  varying float vFar;

  float line(float d, float at, float w) {
    return 1.0 - smoothstep(0.0, w, abs(d - at));
  }

  void main() {
    float s = (vAt.x - vAt.y) * 0.70710678;
    float l = (vAt.x + vAt.y) * 0.70710678;
    float edge = 0.34 * sin(l * 0.9 + 1.0) + 0.17 * sin(l * 2.3) + 0.06 * sin(l * 6.1 + 0.5);
    float a = s - uNear - edge;
    float b = uEnd + edge - s;
    vec3 col;
    float fine = 0.02 * sin(l * 31.0) + 0.016 * sin(l * 57.0 + 1.0);
    if (a + fine < 0.0) {
      col = texture2D(uGrass, vec2(vAt.x, -vAt.y) / 10.0).rgb;
      // The turf darkens where it rolls over the bank.
      col *= 1.0 - 0.34 * smoothstep(-0.3, 0.0, a) - 0.3 * smoothstep(-0.05, 0.0, a);
    } else if (b < -0.46 + fine) {
      discard;
    } else if (b < 0.0) {
      // The far bank faces the eye: turned earth, wet at the foot.
      float k = -b / 0.46;
      float grit = 0.5 + 0.5 * sin(l * 9.0 + 2.0 * sin(l * 3.7)) * sin(k * 7.0 + l * 2.0);
      col = mix(vec3(0.115, 0.055, 0.026), vec3(0.3, 0.17, 0.085), smoothstep(0.0, 0.8, k) * 0.75 + 0.25 * grit);
      col = mix(col, vec3(0.055, 0.03, 0.018), line(k, 1.0, 0.16));
    } else {
      float d = min(a, b);
      vec2 q = vec2(l, s);
      vec2 sway = vec2(0.0, 0.012 * sin(l * 1.1 + uTime * 0.9) + 0.006 * sin(l * 2.9 - uTime * 1.3));
      vec3 one = texture2D(uWater, q / 9.0 + sway - vec2(uTime * 0.034, 0.0)).rgb;
      vec3 two = texture2D(uWater, q / 6.1 + sway * 1.7 + vec2(0.37 - uTime * 0.071, 0.21)).rgb;
      col = max(one + (two - vec3(0.10, 0.37, 0.44)) * 0.55, 0.0);
      // Shallow and sandy by the banks.
      col = mix(col, col * 0.45 + vec3(0.21, 0.34, 0.27), 0.75 * (1.0 - smoothstep(0.05, 1.3, d)));
      col *= 1.0 - 0.38 * (1.0 - smoothstep(0.0, 0.2, a));
      // Two lines of foam that breathe in and out.
      float lap = 0.05 * sin(uTime * 1.3 + l * 1.7) + 0.03 * sin(l * 7.0 + uTime * 0.6);
      float foam = line(d, 0.13 + lap, 0.05);
      foam = max(foam, 0.6 * line(d, 0.42 + lap * 2.2, 0.035) * smoothstep(-0.2, 0.7, sin(l * 2.6 + uTime * 0.5)));
      col = mix(col, vec3(0.86, 0.96, 0.95), foam * 0.88);
    }
    col = mix(col, uFog, smoothstep(uFogAt.x, uFogAt.y, vFar));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

export class Ground {
  constructor(scene, texture) {
    const grass = texture('ground');
    const water = texture('water');
    for (const t of [grass, water]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    this.uniforms = {
      uGrass: { value: grass },
      uWater: { value: water },
      uNear: { value: 1e6 },
      uEnd: { value: 2e6 },
      uTime: { value: 0 },
      uFog: { value: scene.fog.color },
      uFogAt: { value: new THREE.Vector2(CAMERA.distance + 6, CAMERA.distance + 40) },
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG }),
    );
    this.mesh.position.y = SCENE.hazardY + 0.004;
    this.mesh.renderOrder = -1;
    scene.add(this.mesh);
  }

  // The banks lie halfway across the gap after the River's first platform and before the Fields' own.
  survey(seed) {
    const gen = createGenerator(seed);
    const n = WORLD.platformsPerWorld;
    const mid = (i) => {
      const [p, q] = [gen.get(i), gen.get(i + 1)];
      return onward(p.x + q.x, p.z + q.z) / 2;
    };
    this.near = mid(n);
    this.end = mid(2 * n - 1);
    this.uniforms.uNear.value = this.near;
    this.uniforms.uEnd.value = this.end;
    return [n, 2 * n - 1].map((i) => [gen.get(i - 1), gen.get(i), gen.get(i + 1), gen.get(i + 2)]);
  }

  // The bank wanders by this much, the same as in the shader.
  bank(l) {
    return 0.34 * Math.sin(l * 0.9 + 1) + 0.17 * Math.sin(l * 2.3) + 0.06 * Math.sin(l * 6.1 + 0.5);
  }

  at(x, z) {
    const s = onward(x, z);
    const edge = this.bank(across(x, z));
    if (s < this.near + edge) return 'grass';
    return s < this.end + edge ? 'water' : 'soil';
  }

  // How much water there is between a spot and the nearer bank. Less than nothing is dry land.
  water(x, z) {
    const s = onward(x, z);
    return Math.min(s - this.near, this.end - s);
  }

  update(show, at, now) {
    this.mesh.visible = show;
    this.mesh.position.x = at.x;
    this.mesh.position.z = at.z;
    this.uniforms.uTime.value = now % 3600;
  }
}
