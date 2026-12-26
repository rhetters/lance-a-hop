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
// Along the line of a throw.
const DOTS = 18;

// From across the screen and up the hill to the world.
export function put(out, x, y, d) {
  return out.set((x + d) * Math.SQRT1_2, y, (x - d) * Math.SQRT1_2);
}

function flameTexture() {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 144;
  const g = c.getContext('2d');
  for (const [colour, k] of [['#7a1f0c', 1], ['#e04a1c', 0.92], ['#ff9a2a', 0.66], ['#ffe98a', 0.36]]) {
    const [w, h, x, y] = [40 * k, 132 * k, 48, 140 - (1 - k) * 12];
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(x + 6 * k, y - h);
    g.bezierCurveTo(x + w * 0.35, y - h * 0.62, x + w * 1.25, y - h * 0.42, x + w * 0.8, y - h * 0.1);
    g.quadraticCurveTo(x, y + 6, x - w * 0.8, y - h * 0.1);
    g.bezierCurveTo(x - w * 1.25, y - h * 0.4, x - w * 0.25, y - h * 0.56, x + 6 * k, y - h);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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

  flame(parent) {
    this.fire ||= new THREE.MeshBasicMaterial({ map: flameTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(this.quad, this.fire);
    mesh.quaternion.copy(this.facing);
    mesh.renderOrder = 4;
    parent.add(mesh);
    return mesh;
  }

  // Three flames on a hut that stands at (x, d).
  hutFire(x, d) {
    return [[-0.62, 0.35, 1], [0.35, 0.5, 1.25], [0.02, 1.35, 0.9]].map(([dx, dy, size], i) => {
      const mesh = this.flame(this.scene);
      put(mesh.position, x + dx, 0, d).addScaledVector(this.up, dy).addScaledVector(this.near, 0.4);
      return { mesh, size, i };
    });
  }

  // How burnt a hut looks, from 0 to 1.
  char(hut, u) {
    hut.mesh.material.color.setRGB(1 - 0.8 * u, 1 - 0.86 * u, 1 - 0.88 * u);
  }

  lick(f, now, seed) {
    const beat = 1 + 0.16 * Math.sin(now * 13 + seed * 2.1) + 0.08 * Math.sin(now * 23 + seed);
    f.mesh.scale.set(f.size * 0.62 * (2 - beat), f.size * beat, 1);
  }

  // Where a throw would come down, and the line to it.
  makeAim() {
    const flat = (geo, colour, opacity, order) => {
      const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, fog: false }));
      m.renderOrder = order;
      return m;
    };
    this.aim = new THREE.Group();
    this.aim.add(
      flat(new THREE.RingGeometry(0.76, 1.09, 48), '#4a240b', 0.75, 2),
      flat(new THREE.RingGeometry(0.82, 1.03, 48), '#ffd65a', 1, 3),
      flat(new THREE.CircleGeometry(0.82, 40), '#ffe98a', 0.28, 2),
    );
    this.scene.add(this.aim);
    this.dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.11, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d6', transparent: true, depthWrite: false, fog: false }), DOTS);
    this.dots.renderOrder = 2;
    this.dots.frustumCulled = false;
    this.scene.add(this.dots);
    this.m = new THREE.Matrix4();
  }

  // `at` is where a throw would come down, or null, and `stand` how far up the field the hero is, and `side` how far
  // to the side.
  drawAim(at, stand, side = 0) {
    this.aim.visible = this.dots.visible = !!at;
    if (!at) return;
    const { x, d } = at;
    put(this.aim.position, x, 0.04, d);
    const long = Math.hypot(x - side, d - stand);
    for (let i = 0; i < DOTS; i++) {
      const u = (i + 1) * 1.15 + 0.2;
      const shown = u < long - 1.1;
      put(this.v, side + ((x - side) * u) / Math.max(0.1, long), shown ? 0.04 : -60, stand + ((d - stand) * u) / Math.max(0.1, long));
      this.dots.setMatrixAt(i, this.m.makeTranslation(this.v));
    }
    this.dots.instanceMatrix.needsUpdate = true;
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
