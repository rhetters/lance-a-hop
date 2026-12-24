import * as THREE from 'three';
import { CAMERA, SCENE } from '../data/config.js';
import { onward } from './ground.js';

// The dark of the Mine, laid over the finished picture. It begins and ends where the Mine does, and
// the only light in it is the one about the hero, which always reaches as far as the next platform.
const SLOPE = Math.sin((CAMERA.pitchDeg * Math.PI) / 180);

const VERT = `
  uniform vec2 uHalf;
  varying vec2 vAt;
  void main() {
    vAt = position.xy * 2.0 * uHalf;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }`;

const FRAG = `
  uniform vec2 uHero;
  uniform float uReach;
  uniform float uMiddle;
  uniform vec2 uSpan;
  varying vec2 vAt;
  void main() {
    float s = uMiddle + vAt.y / ${SLOPE.toFixed(4)};
    float dark = smoothstep(uSpan.x + 0.8, uSpan.x + 4.4, s) * (1.0 - smoothstep(uSpan.y - 2.6, uSpan.y + 1.2, s));
    if (dark <= 0.0) discard;
    float d = length((vAt - uHero) * vec2(1.0, 1.4));
    float light = 1.0 - smoothstep(uReach * 0.3, uReach * 1.15, d);
    vec3 glow = mix(vec3(1.0, 0.86, 0.66), vec3(1.42, 1.26, 1.0), light * light);
    vec3 k = mix(vec3(1.0), mix(vec3(0.035, 0.035, 0.05), glow, light), dark);
    // Laid down as picture * (rgb + a), which can brighten as well as darken.
    float a = min(k.r, min(k.g, k.b)) * 0.5;
    gl_FragColor = vec4(k - a, a);
  }`;

export class Gloom {
  constructor(scene) {
    this.uniforms = {
      uHalf: { value: new THREE.Vector2() },
      uHero: { value: new THREE.Vector2() },
      uReach: { value: 4 },
      uMiddle: { value: 0 },
      uSpan: { value: new THREE.Vector2() },
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG,
      transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1000;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.v = new THREE.Vector3();
    this.reach = 0;
    // Whether the top of the screen, where the score is, lies in the dark.
    this.overhead = false;
  }

  // `span` is where the dark begins and ends, `need` how far off the edge of the next platform is.
  update(camera, hero, span, need, dt, now, calm) {
    const u = this.uniforms;
    const forward = camera.getWorldDirection(this.v);
    const t = (camera.position.y - SCENE.hazardY) / -forward.y;
    const middle = onward(camera.position.x + forward.x * t, camera.position.z + forward.z * t);
    const tall = camera.top / SLOPE;
    this.mesh.visible = middle + tall > span[0] && middle - tall < span[1] + 2;
    this.overhead = middle + tall * 0.8 > span[0] + 2.6 && middle + tall * 0.8 < span[1] - 0.7;
    const reach = Math.max(3.3, need + 0.5);
    this.reach = this.reach && this.mesh.visible ? this.reach + (reach - this.reach) * (1 - Math.exp(-dt * 5)) : reach;
    if (!this.mesh.visible) return;
    camera.updateMatrixWorld();
    const at = this.v.copy(hero);
    at.y += 0.45;
    at.project(camera);
    u.uHalf.value.set(camera.right, camera.top);
    u.uHero.value.set(at.x * camera.right, at.y * camera.top);
    u.uMiddle.value = middle;
    u.uSpan.value.fromArray(span);
    u.uReach.value = this.reach * (calm ? 1 : 1 + 0.012 * Math.sin(now * 7.1) + 0.012 * Math.sin(now * 11.7 + 1));
  }
}
