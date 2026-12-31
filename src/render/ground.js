import * as THREE from 'three';
import { CAMERA, QUEST, SCENE, WORLD } from '../data/config.js';
import { BRINK } from '../data/endless.js';
import { createGenerator } from '../sim/generation.js';
import { STAGES } from './stages.js';

// The painted ground, stage after stage. Where one ends and the next begins is a place, not a fade:
// a river bank, a line where the turf gives out, or the edge of a cliff with the sky beyond.
// Only one such border is ever in sight, so the ground is drawn as what lies before it and after.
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
  uniform sampler2D uBefore;
  uniform sampler2D uAfter;
  uniform sampler2D uWater;
  uniform vec2 uTurned;
  uniform vec3 uWetBefore;
  uniform vec3 uWetAfter;
  uniform float uSky;
  uniform float uDeep;
  uniform float uAt;
  uniform float uTime;
  uniform vec2 uFocus;
  uniform vec3 uFog;
  uniform vec2 uFogAt;
  varying vec2 vAt;
  varying float vFar;

  float line(float d, float at, float w) {
    return 1.0 - smoothstep(0.0, w, abs(d - at));
  }

  vec3 land(sampler2D map, float turned, vec2 q) {
    return texture2D(map, (turned > 0.5 ? vec2(vAt.x, -vAt.y) : q) / 10.0).rgb;
  }

  // d is how far it is to the bank.
  vec3 water(vec2 q, float d, vec3 tint) {
    float l = q.x;
    vec2 sway = vec2(0.0, 0.012 * sin(l * 1.1 + uTime * 0.9) + 0.006 * sin(l * 2.9 - uTime * 1.3));
    vec3 one = texture2D(uWater, q / 9.0 + sway - vec2(uTime * 0.034, 0.0)).rgb;
    vec3 two = texture2D(uWater, q / 6.1 + sway * 1.7 + vec2(0.37 - uTime * 0.071, 0.21)).rgb;
    vec3 col = max(one + (two - vec3(0.10, 0.37, 0.44)) * 0.55, 0.0) * tint;
    // Shallow and sandy by the banks.
    col = mix(col, col * 0.45 + vec3(0.21, 0.34, 0.27), 0.75 * (1.0 - smoothstep(0.05, 1.3, d)));
    // Two lines of foam that breathe in and out.
    float lap = 0.05 * sin(uTime * 1.3 + l * 1.7) + 0.03 * sin(l * 7.0 + uTime * 0.6);
    float foam = line(d, 0.13 + lap, 0.05);
    foam = max(foam, 0.6 * line(d, 0.42 + lap * 2.2, 0.035) * smoothstep(-0.2, 0.7, sin(l * 2.6 + uTime * 0.5)));
    return mix(col, vec3(0.86, 0.96, 0.95), foam * 0.88);
  }

  void main() {
    float s = (vAt.x - vAt.y) * 0.70710678;
    float l = (vAt.x + vAt.y) * 0.70710678;
    vec2 q = vec2(l, s);
    float a = s - uAt - (0.34 * sin(l * 0.9 + 1.0) + 0.17 * sin(l * 2.3) + 0.06 * sin(l * 6.1 + 0.5));
    float fine = 0.02 * sin(l * 31.0) + 0.016 * sin(l * 57.0 + 1.0);
    vec3 col;
    float depth = gl_FragCoord.z;
    if (uWetAfter.x > 0.0) {
      if (a + fine < 0.0) {
        col = land(uBefore, uTurned.x, q);
        // The turf darkens where it rolls over the bank.
        col *= 1.0 - 0.34 * smoothstep(-0.3, 0.0, a) - 0.3 * smoothstep(-0.05, 0.0, a);
      } else {
        col = water(q, a, uWetAfter) * (1.0 - 0.38 * (1.0 - smoothstep(0.0, 0.2, a)));
      }
    } else if (uWetBefore.x > 0.0) {
      if (a < 0.0) {
        col = water(q, -a, uWetBefore);
      } else if (a < 0.46 - fine) {
        // The far bank faces the eye: turned earth, wet at the foot.
        float k = a / 0.46;
        float grit = 0.5 + 0.5 * sin(l * 9.0 + 2.0 * sin(l * 3.7)) * sin(k * 7.0 + l * 2.0);
        col = mix(vec3(0.115, 0.055, 0.026), vec3(0.3, 0.17, 0.085), smoothstep(0.0, 0.8, k) * 0.75 + 0.25 * grit);
        col = mix(col, vec3(0.055, 0.03, 0.018), line(k, 1.0, 0.16));
      } else {
        col = land(uAfter, uTurned.y, q);
      }
    } else if (uDeep > 0.5) {
      // Out of the clouds and up among the stars, with nothing in between.
      vec3 cloud = land(uBefore, 0.0, q - uFocus * 0.6 + vec2(uTime * 0.12, 0.0));
      vec3 stars = land(uAfter, 0.0, (q - uFocus * 0.88) * 0.6);
      col = mix(cloud, stars, smoothstep(-1.6, 1.8, a));
      depth = 1.0;
    } else if (uSky > 0.5) {
      float broken = a + 0.1 * sin(l * 5.3 + 2.0 * sin(l * 1.7)) + 0.05 * sin(l * 13.0 + 1.0) + fine;
      if (broken < 0.0) {
        col = land(uBefore, uTurned.x, q);
        col *= 1.0 - 0.75 * smoothstep(-0.5, 0.0, broken);
        col = mix(col, vec3(0.95, 0.42, 0.14), line(broken, 0.0, 0.07));
      } else {
        // So far down that it hardly moves. Anything may hang below the level of the ground here.
        vec2 low = q - uFocus * 0.6 + vec2(uTime * 0.12, 0.0);
        col = land(uAfter, 0.0, low);
        depth = 1.0;
      }
    } else {
      float mixed = a + 0.22 * sin(l * 4.3 + 2.0 * sin(s * 3.1)) * sin(s * 5.3 + l * 1.3) + 0.09 * sin(l * 11.0 - s * 7.0) + fine * 2.0;
      float k = smoothstep(-0.09, 0.09, mixed);
      col = mix(land(uBefore, uTurned.x, q), land(uAfter, uTurned.y, q), k);
      col *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.22, abs(mixed)));
    }
    col = mix(col, uFog, smoothstep(uFogAt.x, uFogAt.y, vFar));
    gl_FragDepth = depth;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

const DRY = [0, 0, 0];

export class Ground {
  constructor(scene, texture) {
    this.texture = (name) => {
      const t = texture(name);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    };
    this.uniforms = {
      uBefore: { value: null },
      uAfter: { value: null },
      uWater: { value: this.texture('water') },
      uTurned: { value: new THREE.Vector2() },
      uWetBefore: { value: new THREE.Vector3() },
      uWetAfter: { value: new THREE.Vector3() },
      uSky: { value: 0 },
      uDeep: { value: 0 },
      uAt: { value: 1e6 },
      uTime: { value: 0 },
      uFocus: { value: new THREE.Vector2() },
      uFog: { value: scene.fog.color },
      uFogAt: { value: new THREE.Vector2(CAMERA.distance + 6, CAMERA.distance + 40) },
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG }),
    );
    this.mesh.position.y = SCENE.hazardY;
    this.mesh.renderOrder = -2;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    // Border k lies between stage k and the next.
    this.borders = [];
    this.near = [];
    this.shown = -1;
  }

  // A border lies halfway across the gap before a stage's first platform. The River's is one later,
  // so that its first platform still stands on the grass.
  survey(seed) {
    const gen = createGenerator(seed);
    const n = WORLD.platformsPerWorld;
    this.borders = [];
    this.near = [];
    for (let k = 0; k < STAGES.length - 1; k++) {
      // Space begins well past the Grail, so that a quest never sees it.
      const i = (k + 1) * n - (k ? 1 : 0) + (k === WORLD.count - 1 ? BRINK - QUEST.last : 0);
      const around = [i - 2, i - 1, i, i + 1, i + 2, i + 3].map((j) => gen.get(j));
      const [p, q] = [around[2], around[3]];
      this.borders.push(onward(p.x + q.x, p.z + q.z) / 2);
      this.near.push(around);
    }
  }

  // The borders wander by this much, the same as in the shader.
  bank(l) {
    return 0.34 * Math.sin(l * 0.9 + 1) + 0.17 * Math.sin(l * 2.3) + 0.06 * Math.sin(l * 6.1 + 0.5);
  }

  // Which stage a spot is in, and how far it is to the nearest border.
  at(x, z) {
    const s = onward(x, z) - this.bank(across(x, z));
    let stage = 0;
    while (stage < this.borders.length && s > this.borders[stage]) stage++;
    const before = stage ? s - this.borders[stage - 1] : Infinity;
    const after = stage < this.borders.length ? this.borders[stage] - s : Infinity;
    return { stage, room: Math.min(before, after) };
  }

  // How far into water a spot is. Less than nothing is dry land.
  water(x, z) {
    const s = onward(x, z) - this.bank(across(x, z));
    let best = -Infinity;
    STAGES.forEach((stage, k) => {
      if (stage.wet) best = Math.max(best, Math.min(s - this.borders[k - 1], this.borders[k] - s));
    });
    return best;
  }

  // How far out over the open sky a spot is.
  sky(x, z) {
    return onward(x, z) - this.bank(across(x, z)) - this.borders[STAGES.findIndex((stage) => stage.sky) - 1];
  }

  // Where a stage begins and ends, going up the screen.
  span(stage) {
    return [this.borders[stage - 1] ?? -Infinity, this.borders[stage] ?? Infinity];
  }

  // Shows the border nearest to platform `index`.
  show(index) {
    const n = WORLD.platformsPerWorld;
    const k = Math.max(0, Math.min(STAGES.length - 2, Math.floor(index / n - 0.5) - (index === QUEST.last ? 1 : 0)));
    const u = this.uniforms;
    u.uAt.value = this.borders[k];
    if (k === this.shown) return;
    this.shown = k;
    const [a, b] = [STAGES[k], STAGES[k + 1]];
    u.uBefore.value = this.texture(a.ground);
    u.uAfter.value = this.texture(b.ground);
    u.uTurned.value.set(a.turned ? 1 : 0, b.turned ? 1 : 0);
    u.uWetBefore.value.fromArray(a.wet || DRY);
    u.uWetAfter.value.fromArray(b.wet || DRY);
    u.uSky.value = b.sky ? 1 : 0;
    u.uDeep.value = a.sky ? 1 : 0;
  }

  update(focus, now) {
    this.mesh.position.x = Math.round(focus.x / 10) * 10;
    this.mesh.position.z = Math.round(focus.z / 10) * 10;
    this.uniforms.uFocus.value.set(across(focus.x, focus.z), onward(focus.x, focus.z));
    this.uniforms.uTime.value = now % 3600;
  }
}
