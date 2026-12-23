import * as THREE from 'three';
import { FALL, GEN, QUEST, SCENE } from '../config.js';
import { holeLines, isHoled } from '../sim/hole.js';

const MAX = GEN.behind + GEN.ahead + 8;
const DEEP = 9;

const VERT = `
  varying vec2 vAt;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vAt = w.xz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// Looks down through the floor: finds where each sight line meets the broken wall below, and
// clears the depth there so that whatever is under the floor shows, but only through the hole.
const FRAG = `
  uniform vec4 uLines[${MAX}];
  uniform int uCount;
  uniform vec2 uAway;
  uniform float uTime;
  varying vec2 vAt;

  float ragged(vec2 p) {
    return 0.13 * sin(p.x * 2.3 + 1.7 * sin(p.y * 1.4)) + 0.1 * sin(p.y * 3.1 + 1.3 * sin(p.x * 1.9))
      + 0.05 * sin(p.x * 7.3 + p.y * 5.1) + 0.03 * sin(p.y * 13.0 - p.x * 9.0);
  }

  float gap(vec2 p) {
    float d = 1e3;
    for (int i = 0; i < ${MAX}; i++) {
      if (i >= uCount) break;
      vec2 a = uLines[i].xy;
      vec2 ab = uLines[i].zw - a;
      float u = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-4), 0.0, 1.0);
      d = min(d, length(p - a - ab * u));
    }
    return d - ${FALL.chasm.toFixed(2)} + ragged(p) - 0.1;
  }

  void main() {
    float d = gap(vAt);
    if (d > 0.34) discard;
    gl_FragDepth = gl_FragCoord.z;
    if (d > 0.0) {
      // Scorched ground, then the glowing lip.
      vec3 lip = mix(vec3(0.95, 0.42, 0.14), vec3(0.34, 0.13, 0.08), smoothstep(0.0, 0.1, d));
      gl_FragColor = vec4(mix(lip, vec3(0.03, 0.015, 0.01), smoothstep(0.06, 0.3, d)), 1.0);
      #include <colorspace_fragment>
      return;
    }
    float t = 0.0;
    for (int i = 0; i < 9; i++) {
      float s = -gap(vAt + uAway * t);
      if (s < 0.02) break;
      t += s * 0.9;
    }
    float deep = t / length(uAway);
    vec2 hit = vAt + uAway * t;
    // Rock in rough courses, darker the further down, with heat rising from below.
    float course = sin(deep * 5.2 + 0.9 * sin(hit.x * 1.7 - hit.y * 1.3)) * 0.5 + 0.5;
    float block = smoothstep(0.86, 0.98, sin(hit.x * 4.1 - hit.y * 3.7 + floor(deep * 1.6) * 2.1));
    vec3 rock = mix(vec3(0.09, 0.047, 0.037), vec3(0.135, 0.072, 0.052), course) * (1.0 - 0.45 * block);
    vec3 col = mix(rock, vec3(0.022, 0.012, 0.016), smoothstep(0.0, 2.6, deep));
    col += vec3(0.5, 0.16, 0.04) * exp(-deep * 7.0);
    float heat = 0.75 + 0.25 * sin(uTime * 0.9 + hit.x * 0.6);
    col += vec3(0.12, 0.024, 0.006) * smoothstep(2.0, 5.5, deep) * heat;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
    gl_FragDepth = 1.0;
  }`;

export class Chasm {
  constructor(scene, viewDir) {
    const flat = Math.hypot(viewDir.x, viewDir.z);
    this.uniforms = {
      uLines: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
      uCount: { value: 0 },
      // Along the ground per unit of depth, following the line of sight.
      uAway: { value: new THREE.Vector2(-viewDir.x, -viewDir.z).divideScalar(viewDir.y) },
      uTime: { value: 0 },
    };
    this.floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, depthFunc: THREE.AlwaysDepth }),
    );
    this.floor.position.y = SCENE.hazardY + 0.008;
    // After the ground (-2), before anything that stands on it or falls through it.
    this.floor.renderOrder = -1;
    this.floor.frustumCulled = false;
    this.floor.visible = false;
    scene.add(this.floor);

    // The platforms over the hole stand on rock that runs down into the dark.
    const post = new THREE.CylinderGeometry(0.93, 0.8, DEEP, 20, 6, true).translate(0, -DEEP / 2, 0);
    const at = post.attributes.position;
    const tint = [];
    for (let i = 0; i < at.count; i++) {
      const k = Math.exp(at.getY(i) * 0.75) * (0.8 + 0.3 * Math.cos(Math.atan2(-at.getZ(i), at.getX(i)) - Math.PI));
      tint.push(0.05 * k + 0.004, 0.032 * k + 0.002, 0.026 * k + 0.003);
    }
    post.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    this.posts = new THREE.InstancedMesh(post, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), MAX);
    this.posts.frustumCulled = false;
    this.posts.count = 0;
    scene.add(this.posts);
    this.m = new THREE.Matrix4();
  }

  sync(sim, lo, hi, now) {
    const lines = holeLines(sim.gen, lo, Math.min(hi + 4, QUEST.last - 1)).slice(0, MAX);
    this.floor.visible = lines.length > 0;
    this.uniforms.uCount.value = lines.length;
    this.uniforms.uTime.value = now % 1000;
    lines.forEach((s, i) => this.uniforms.uLines.value[i].set(s.ax, s.az, s.bx, s.bz));
    let n = 0;
    for (let i = lo; lines.length && i <= hi && n < MAX; i++) {
      const p = sim.gen.get(i);
      if (!isHoled(p)) continue;
      this.m.makeScale(p.r, 1, p.r).setPosition(p.x, SCENE.hazardY + 0.1, p.z);
      this.posts.setMatrixAt(n++, this.m);
    }
    this.posts.count = n;
    this.posts.instanceMatrix.needsUpdate = true;
  }

  follow(p) {
    this.floor.position.x = p.x;
    this.floor.position.z = p.z;
  }
}
