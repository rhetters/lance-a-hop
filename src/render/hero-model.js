import * as THREE from 'three';
import { art } from '../assets/art.js';

// Sculpted heroes, packed by art/tools/pack_hero.py. One mesh each, with weights that let
// the plume, cape and arms move in the vertex shader.
const FILES = import.meta.glob('../assets/models/*.{bin,webp}', { eager: true, query: '?url', import: 'default' });
const cache = new Map();

// The finished model, or null while it is still on its way. A hero without one has none coming.
export function heroModel(id, onReady) {
  if (!(`../assets/models/${id}.bin` in FILES)) return null;
  const known = cache.get(id);
  if (known) {
    if (known.model) return known.model;
    if (onReady) known.waiting.push(onReady);
    return null;
  }
  const entry = { model: null, waiting: onReady ? [onReady] : [] };
  cache.set(id, entry);
  load(id).then((model) => {
    entry.model = model;
    for (const fn of entry.waiting.splice(0)) fn();
  }).catch(() => cache.delete(id));
  return null;
}

async function load(id) {
  const [buf, map] = await Promise.all([
    fetch(FILES[`../assets/models/${id}.bin`]).then((r) => {
      if (!r.ok) throw new Error(`model ${id}: ${r.status}`);
      return r.arrayBuffer();
    }),
    new THREE.TextureLoader().loadAsync(FILES[`../assets/models/${id}.webp`]),
  ]);
  const [points, corners] = new Uint32Array(buf, 0, 2);
  const g = new THREE.BufferGeometry();
  let at = 8;
  const take = (Type, count) => {
    const a = new Type(buf, at, count);
    at += a.byteLength;
    return a;
  };
  g.setAttribute('position', new THREE.BufferAttribute(take(Float32Array, points * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(take(Int8Array, points * 4), 4, true));
  g.setAttribute('soft', new THREE.BufferAttribute(take(Uint8Array, points * 4), 4, true));
  g.setAttribute('limb', new THREE.BufferAttribute(take(Uint8Array, points * 4), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(take(Float32Array, points * 2), 2));
  g.setIndex(new THREE.BufferAttribute(take(Uint16Array, corners), 1));
  g.computeBoundingSphere();
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.anisotropy = 4;

  const sway = { uTime: { value: 0 }, uAir: { value: 0 }, uLand: { value: 0 }, uArm: { value: 0 }, uOut: { value: 0 }, uTail: { value: new THREE.Vector3() },
    // The lance arm: each joint has a place and a turn (axis in xyz, angle in w).
    uJoint: { value: [0, 1, 2].map(() => new THREE.Vector3()) }, uTurn: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 1, 0)) }, uShoulder: { value: new THREE.Vector3() } };
  const material = new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sway);
    shader.vertexShader = `attribute vec4 soft, limb;
uniform float uTime, uAir, uLand, uArm, uOut;
uniform vec3 uJoint[3], uShoulder, uTail;
uniform vec4 uTurn[3];
vec3 turnZ(vec3 v, float a) {
  float s = sin(a), c = cos(a);
  return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z);
}
vec3 turnAbout(vec3 v, vec3 k, float a) {
  float c = cos(a);
  return v * c + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - c);
}
${shader.vertexShader}`.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      objectNormal = turnZ(objectNormal, uArm * soft.z);
      vec3 share = vec3(limb.x, soft.w, limb.y);
      for (int i = 2; i >= 0; i--) objectNormal = turnAbout(objectNormal, uTurn[i].xyz, uTurn[i].w * share[i]);`).replace('#include <begin_vertex>', `#include <begin_vertex>
      // The free arm: out to the side, then back.
      transformed.z -= uOut * soft.z * max(0.0, uShoulder.y - position.y);
      transformed = uShoulder + turnZ(transformed - uShoulder, uArm * soft.z);
      // Wrist first, then elbow, then shoulder, each carrying everything past it.
      for (int i = 2; i >= 0; i--) transformed = uJoint[i] + turnAbout(transformed - uJoint[i], uTurn[i].xyz, uTurn[i].w * share[i]);
      // A plait bends more the further down it is, so in the air its end curls up.
      transformed = uTail + turnZ(transformed - uTail, -uAir * limb.z * limb.z * 0.6);
      float plume = soft.x;
      float cape = soft.y;
      transformed.y += plume * (0.030 * sin(uTime * 3.1 - plume * 2.6) - 0.10 * uAir + 0.07 * uLand);
      transformed.z += plume * 0.028 * sin(uTime * 2.3 - plume * 2.0 + 0.8);
      transformed.x -= cape * (0.02 + 0.026 * sin(uTime * 2.2 - cape * 2.0) + 0.17 * uAir - 0.06 * uLand);
      // In the air it streams in narrow behind him, clear of the arm.
      transformed.z *= 1.0 - 0.6 * uAir * sqrt(cape);
      transformed.y += cape * (0.09 * uAir + 0.012 * sin(uTime * 2.9 + position.z * 9.0));`);
  };
  return { geometry: g, material, sway };
}

// Sir Lance-a-Hop's painted lance, butt at the origin, point up.
let lanceParts = null;

export function paintedLance(length) {
  if (!lanceParts) {
    const wood = '#9a5426';
    const steel = '#b9bec6';
    const rows = [
      [0.0, 0.0, wood], [0.022, 0.0, wood], [0.022, 0.31, wood], [0.03, 0.31, steel], [0.078, 0.33, steel], [0.068, 0.36, steel],
      [0.03, 0.43, steel], [0.02, 0.43, wood], [0.02, 0.98, wood], [0.026, 0.98, '#8e1f1a'], [0.026, 1.0, '#8e1f1a'], [0.02, 1.0, wood],
      [0.02, 1.11, wood], [0.026, 1.11, '#8e1f1a'], [0.026, 1.13, '#8e1f1a'], [0.022, 1.13, steel], [0.05, 1.19, steel], [0.0, length, '#eef1f5'],
    ];
    const shaft = new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), 10);
    const n = shaft.attributes.position.count;
    const colors = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      c.set(rows[i % rows.length][2]);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    shaft.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const map = new THREE.TextureLoader().load(art('lance-pennon'));
    map.colorSpace = THREE.SRGBColorSpace;
    lanceParts = {
      shaft,
      shaftMat: new THREE.MeshLambertMaterial({ vertexColors: true }),
      pennonMat: new THREE.MeshLambertMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.5 }),
    };
  }
  const cloth = new THREE.PlaneGeometry(0.42, 0.26, 8, 1);
  // The painting is tied on its right side, so it is hung from there.
  cloth.translate(-0.225, 0, 0);
  const pennon = new THREE.Mesh(cloth, lanceParts.pennonMat);
  pennon.position.y = 1.04;
  pennon.userData.rest = cloth.attributes.position.array.slice();
  return { shaft: new THREE.Mesh(lanceParts.shaft, lanceParts.shaftMat), pennon };
}

export function wavePennon(pennon, now) {
  const p = pennon.geometry.attributes.position;
  const rest = pennon.userData.rest;
  for (let i = 0; i < p.count; i++) {
    const d = -rest[i * 3] / 0.42;
    p.setZ(i, 0.05 * d * Math.sin(now * 6.5 - d * 4.5));
    p.setY(i, rest[i * 3 + 1] + 0.018 * d * Math.sin(now * 5.1 - d * 3));
  }
  p.needsUpdate = true;
}
