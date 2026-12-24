import * as THREE from 'three';
import { CAMERA } from '../data/config.js';
import { Effects } from './effects.js';
import { Knight } from './knight.js';
import { texture } from './painted.js';

// What the side quests' fields have in common: the road's camera, light and grass, with a hero on it.
export const SLOPE = Math.sin(THREE.MathUtils.degToRad(CAMERA.pitchDeg));
export const UP = new THREE.Vector3(0, 1, 0);
// The least of the world that must be in sight from the foot of the screen to the top.
const LEAST = 17;
// The grass repeats after this much.
const TILE = 10;

// From across the screen and up the hill to the world.
export function put(out, x, y, d) {
  return out.set((x + d) * Math.SQRT1_2, y, (x - d) * Math.SQRT1_2);
}

export class Field {
  constructor(view) {
    this.renderer = view.renderer;
    this.canvas = view.canvas;
    this.painted = view.painted;
    this.camOffset = view.camOffset;
    this.facing = view.painted.facing;
    this.scene = new THREE.Scene();
    const { sky, hazard, key } = view.palettes[0];
    this.scene.background = sky;
    this.scene.fog = new THREE.Fog(sky, CAMERA.distance + 6, CAMERA.distance + 40);
    this.scene.add(new THREE.HemisphereLight(sky.clone().lerp(new THREE.Color(1, 1, 1), 0.4), hazard, 1.6));
    const sun = new THREE.DirectionalLight(key, 2.2);
    sun.position.set(-0.7, 2.6, -1.3);
    this.scene.add(sun);
    this.camera = new THREE.OrthographicCamera(-5, 5, 10, -10, 0.1, 200);

    const grass = new THREE.PlaneGeometry(140, 140).rotateX(-Math.PI / 2);
    const uv = grass.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 14, uv.getY(i) * 14);
    const map = texture('ground');
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    this.grass = new THREE.Mesh(grass, new THREE.MeshBasicMaterial({ map }));
    this.scene.add(this.grass);

    const { geometry, material } = view.knightShadow;
    this.shade = () => {
      const m = new THREE.Mesh(geometry, material.clone());
      m.renderOrder = 1;
      this.scene.add(m);
      return m;
    };
    this.quad = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    // A step towards the eye, so that one picture is drawn in front of another.
    this.near = this.camOffset.clone().normalize();
    // Up on the screen, as a direction in the world.
    this.up = UP.clone().addScaledVector(this.near, -this.near.y).normalize();

    this.knight = new Knight();
    this.knight.viewDir.copy(this.near);
    this.scene.add(this.knight.root);
    this.heroShade = this.shade();
    this.stub = { mode: 'idle', charge: 0, facing: new THREE.Vector3(), fall: null, hop: { t: 0, T: 1 }, modeTime: 0, score: {} };
    this.effects = new Effects(this.scene, this.near);
    this.standing = [];
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.shake = 0;
  }

  // A picture standing on the grass.
  stand(name, x, d, w, material) {
    const look = this.painted.look(name);
    const mesh = new THREE.Mesh(this.quad, material || look.mat);
    mesh.quaternion.copy(this.facing);
    put(mesh.position, x, 0.02, d);
    this.scene.add(mesh);
    const it = { mesh, look, w };
    this.standing.push(it);
    return it;
  }

  // Pictures only know their shape once they are here.
  shape() {
    for (const s of this.standing) s.mesh.scale.set(s.w, s.w * s.look.aspect, 1);
  }

  // `close` is how much nearer the eye is than on the road.
  resize(close = 1) {
    const aspect = this.canvas.clientWidth / Math.max(1, this.canvas.clientHeight);
    this.tall = Math.max(LEAST, CAMERA.viewWidth / aspect) / close;
    const w = this.tall * aspect;
    Object.assign(this.camera, { left: -w / 2, right: w / 2, top: this.tall / 2, bottom: -this.tall / 2 });
    this.camera.updateProjectionMatrix();
  }

  lookFrom(jolt) {
    this.camera.position.copy(this.focus).add(this.camOffset);
    this.camera.lookAt(this.focus);
    this.camera.position.addScaledVector(this.up, jolt);
    this.camera.updateMatrixWorld();
    this.grass.position.set(Math.round(this.focus.x / TILE) * TILE, 0, Math.round(this.focus.z / TILE) * TILE);
  }

  // Where a spot is on the screen, in CSS pixels.
  project(x, y, d) {
    const v = put(this.v, x, y, d).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * this.canvas.clientHeight };
  }

  // After everything has its place.
  finish(dt, now) {
    this.knight.lanceTip(this.w);
    this.effects.update(dt, this.w, false);
    this.shake *= Math.exp(-dt * 9);
    this.lookFrom(this.shake > 0.01 ? 0.2 * this.shake * Math.sin(now * 74) : 0);
    this.renderer.render(this.scene, this.camera);
  }
}
