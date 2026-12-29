import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import file from '../assets/models/dragon.bin?url';

// The dragon, sculpted by art/tools/make_dragon.py. It faces +z of its own group, with its feet at the origin.
const PARTS = ['body', 'head', 'jaw', 'wing'];
// Where the neck begins to bend, where the head sits on it, and the jaw and the wings on theirs.
const NECK = new THREE.Vector3(0, 3.2, -0.2);
const HEAD = new THREE.Vector3(0, 4.75, 0.1);
const JAW = new THREE.Vector3(0, -0.05, 0.1);
const SHOULDER = new THREE.Vector3(0.75, 3.5, -0.6);
// How thick the dark line round it is.
const LINE = 0.045;
const INK = '#3a0d0a';

let sculpt = null;
function load() {
  sculpt ||= fetch(file).then((r) => {
    if (!r.ok) throw new Error(`dragon: ${r.status}`);
    return r.arrayBuffer();
  }).then((buf) => {
    const view = new DataView(buf);
    let at = 4;
    const round = () => { at += (4 - (at % 4)) % 4; };
    return PARTS.map(() => {
      const [n, corners] = [view.getUint32(at, true), view.getUint32(at + 4, true)];
      at += 8;
      const where = Float32Array.from(new Int16Array(buf, at, n * 3), (v) => v / 4096);
      at += n * 6;
      round();
      const normal = new Int8Array(buf, at, n * 4);
      at += n * 4;
      const paint = new Uint8Array(buf, at, n * 4);
      at += n * 4;
      const index = new Uint16Array(buf, at, corners);
      at += corners * 2;
      round();
      const colour = new Float32Array(n * 3);
      const bend = new Float32Array(n);
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        c.setRGB(paint[i * 4] / 255, paint[i * 4 + 1] / 255, paint[i * 4 + 2] / 255, THREE.SRGBColorSpace).toArray(colour, i * 3);
        bend[i] = paint[i * 4 + 3] / 255;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(where, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
      g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
      g.setAttribute('bend', new THREE.BufferAttribute(bend, 1));
      g.setIndex(new THREE.BufferAttribute(index, 1));
      return g;
    });
  }).catch((e) => {
    // Asked for again with the next fight.
    sculpt = null;
    throw e;
  });
  return sculpt;
}

export class Dragon {
  constructor() {
    this.root = new THREE.Group();
    // Tips over about its heels.
    this.all = new THREE.Group();
    this.root.add(this.all);
    this.head = new THREE.Group();
    this.jaw = new THREE.Group();
    this.jaw.position.copy(JAW);
    this.head.add(this.jaw);
    this.wings = [1, -1].map((side) => {
      const wing = new THREE.Group();
      wing.position.set(SHOULDER.x * side, SHOULDER.y, SHOULDER.z);
      wing.scale.x = side;
      this.all.add(wing);
      return wing;
    });
    this.all.add(this.head);
    this.bend = { value: new THREE.Vector2() };
    const neck = (shader) => {
      shader.uniforms.uBend = this.bend;
      shader.vertexShader = `attribute float bend;\nuniform vec2 uBend;\n${shader.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 up = transformed - vec3(${NECK.x.toFixed(2)}, ${NECK.y.toFixed(2)}, ${NECK.z.toFixed(2)});
        float px = uBend.x * bend, pz = uBend.y * bend;
        up.yz = mat2(cos(px), sin(px), -sin(px), cos(px)) * up.yz;
        up.xy = mat2(cos(pz), sin(pz), -sin(pz), cos(pz)) * up.xy;
        transformed += up - (transformed - vec3(${NECK.x.toFixed(2)}, ${NECK.y.toFixed(2)}, ${NECK.z.toFixed(2)}));`);
    };
    this.skin = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0 });
    this.skin.onBeforeCompile = neck;
    this.line = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    this.line.onBeforeCompile = (shader) => {
      neck(shader);
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `transformed += normal * ${LINE.toFixed(3)};\n#include <project_vertex>`);
    };
    this.look = new THREE.Vector2();
    this.v = new THREE.Vector3();
    this.wear();
    this.reset();
  }

  wear() {
    if (this.worn) return;
    load().then(([body, head, jaw, wing]) => {
      if (this.worn) return;
      this.worn = true;
      const put = (geometry, to) => to.add(new THREE.Mesh(geometry, this.skin), new THREE.Mesh(geometry, this.line));
      put(body, this.all);
      put(head, this.head);
      put(jaw, this.jaw);
      for (const w of this.wings) put(wing, w);
    }).catch(() => {});
  }

  reset() {
    this.wear();
    this.hit = 0;
    this.blown = 9;
    this.slain = null;
    this.flash = 0;
    this.all.rotation.set(0, 0, 0);
    this.all.position.set(0, 0, 0);
  }

  onHit(hard) {
    this.hit = Math.min(1.3, this.hit + (hard ? 0.7 : 0.4));
    this.flash = hard ? 0.12 : 0.06;
  }

  onBlow() {
    this.blown = 0;
  }

  // The middle of the mouth, in the world.
  mouth(out) {
    return this.head.localToWorld(out.set(0, 0.12, 1.55));
  }

  // `flame` is how far the breath is drawn, and `side` where the hero is, from -1 on the left to 1 on the right.
  update(dt, now, { flame, side, still }) {
    const beat = still ? 0 : 1;
    this.hit *= Math.exp(-dt * 9);
    this.flash *= Math.exp(-dt * 16);
    this.blown += dt;
    const breath = Math.sin(now * 1.9) * beat;
    // Rears back as the breath fills, and thrusts out as the fire goes.
    const out = this.blown < 0.75 ? Math.sin(Math.min(1, this.blown / 0.3) * Math.PI * 0.5) * Math.min(1, (0.75 - this.blown) / 0.35) : 0;
    const rear = flame * flame;
    const shiver = flame > 0.8 ? Math.sin(now * 47) * 0.02 * (flame - 0.8) * 5 * beat : 0;
    this.look.x += (-0.26 * rear - this.look.x) * (1 - Math.exp(-dt * 5));
    this.look.y += (side - this.look.y) * (1 - Math.exp(-dt * 3.5));
    const pitch = this.look.x + 0.62 * out - 0.12 * this.hit + 0.03 * breath + shiver;
    const roll = -0.2 * this.look.y;
    const down = this.slain === null ? 0 : (this.slain += dt);
    this.bend.value.set(pitch, roll);
    const at = this.v.copy(HEAD).sub(NECK);
    at.applyAxisAngle(X, pitch).applyAxisAngle(Z, roll).add(NECK);
    this.head.position.copy(at);
    this.head.rotation.set(-0.12 + pitch * 0.55 - 0.1 * this.hit, 0.62 * this.look.y, roll);
    this.jaw.rotation.x = 0.16 + 0.3 * flame + 0.5 * out + 0.25 * this.hit + 0.03 * breath + (down ? 0.35 : 0);

    // Spread wide with every breath, and beating hard before the fire.
    const flap = Math.sin(now * 1.9) * (0.1 + 0.05 * rear) * beat;
    this.wings.forEach((w, i) => {
      const s = i ? -1 : 1;
      const open = 0.16 * rear + 0.35 * out - 0.25 * this.hit + flap;
      w.rotation.set(0, s * (0.12 - 0.3 * out), s * (open - (down ? 0.55 * Math.min(1, down * 1.4) : 0)));
    });

    const squash = 1 + 0.016 * breath + 0.05 * rear - 0.045 * this.hit;
    this.all.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    this.all.position.set(0, 0, -0.22 * this.hit + 0.4 * out);
    if (down) {
      // Sways, and goes over on its back.
      const sway = Math.min(1, down / 0.7);
      const u = Math.min(1, Math.max(0, down - 0.7) / 0.55);
      const lands = down > 1.25 ? Math.exp(-(down - 1.25) * 6) * Math.abs(Math.sin((down - 1.25) * 13)) * 0.12 : 0;
      this.all.rotation.set(-1.32 * u * u + lands, 0, 0.09 * Math.sin(down * 11) * (1 - u) * sway * beat);
      this.all.position.z = -0.6 * u;
      this.all.position.y = 0.75 * u;
    }
    this.skin.emissiveIntensity = this.flash;
  }
}

const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);

// The great crossbow on each tower. It aims along -z of its group, which is up the field.
const shades = new THREE.Color();
function tint(geo, colour) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const n = g.attributes.position.count;
  const out = new Float32Array(n * 3);
  shades.set(colour);
  for (let i = 0; i < n; i++) {
    // Each face a little lighter or darker, as if planed by hand.
    const k = 1 + 0.07 * Math.sin(Math.floor(i / 6) * 2.4);
    out.set([shades.r * k, shades.g * k, shades.b * k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

const beam = (w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const wood = '#a5682f';
const dark = '#7a4722';
const iron = '#5b626c';
const gold = '#e2a93a';

let ballistaParts = null;
export function ballista() {
  if (!ballistaParts) {
    const bow = [];
    for (const s of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.1 * s, 0, -0.5), new THREE.Vector3(0.62 * s, 0, -0.72), new THREE.Vector3(1.02 * s, 0, -0.2));
      bow.push(tint(new THREE.TubeGeometry(curve, 12, 0.075, 8), '#c98a3e'));
      bow.push(tint(new THREE.SphereGeometry(0.1, 10, 8).translate(1.02 * s, 0, -0.2), gold));
    }
    ballistaParts = {
      paint: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.03 }),
      stand: mergeGeometries([
        tint(beam(0.22, 0.62, 0.22, 0, 0.3, -0.1), dark),
        ...[[0.42, 0.3], [-0.42, 0.3], [0, -0.6]].map(([x, z]) => tint(beam(0.15, 0.72, 0.15, x * 0.55, 0.25, z * 0.55 - 0.1, z * 0.95, 0, -x * 1.2), dark)),
      ]),
      frame: mergeGeometries([
        tint(beam(0.2, 0.17, 1.7, 0, 0, 0.12), wood),
        tint(beam(0.07, 0.07, 1.7, -0.1, 0.11, 0.12), dark),
        tint(beam(0.07, 0.07, 1.7, 0.1, 0.11, 0.12), dark),
        tint(beam(0.52, 0.3, 0.2, 0, 0.02, -0.52), dark),
        tint(beam(0.56, 0.08, 0.24, 0, 0.18, -0.52), iron),
        tint(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12).rotateZ(Math.PI / 2).translate(0.2, 0, 0.82), iron),
        tint(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12).rotateZ(Math.PI / 2).translate(-0.2, 0, 0.82), iron),
        ...bow,
      ]),
      rope: new THREE.MeshBasicMaterial({ color: '#f2e2b8' }),
    };
  }
  const { paint, stand, frame, rope } = ballistaParts;
  const group = new THREE.Group();
  group.add(new THREE.Mesh(stand, paint));
  const top = new THREE.Group();
  top.position.y = 0.68;
  top.rotation.x = 0.06;
  top.add(new THREE.Mesh(frame, paint));
  const cord = [1, -1].map(() => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1, 6).translate(0, 0.5, 0), rope);
    top.add(m);
    return m;
  });
  const loaded = bolt();
  top.add(loaded);
  group.add(top);
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  // `t` is the time since the last shot: the cord is let go, and is back again at once.
  const update = (t) => {
    const drawn = Math.min(1, Math.max(0, t - 0.03) / 0.07);
    top.position.z = 0.16 * Math.exp(-t * 16);
    to.set(0, 0.13, -0.15 + 0.72 * drawn);
    cord.forEach((m, i) => {
      from.set(i ? -1.02 : 1.02, 0, -0.2);
      m.position.copy(from);
      m.scale.y = from.distanceTo(to);
      m.quaternion.setFromUnitVectors(Y, from.clone().negate().add(to).normalize());
    });
    loaded.visible = drawn > 0.6;
    loaded.position.set(0, 0.16, -0.38 + 0.4 * drawn);
  };
  update(9);
  return { group, update };
}

const Y = new THREE.Vector3(0, 1, 0);
let boltParts = null;
// Points along -z.
export function bolt() {
  if (!boltParts) {
    const turned = (geo) => geo.rotateX(-Math.PI / 2);
    boltParts = {
      geometry: mergeGeometries([
        tint(turned(new THREE.CylinderGeometry(0.045, 0.045, 1.1, 8)), '#c08a4c'),
        tint(turned(new THREE.ConeGeometry(0.12, 0.34, 4).translate(0, 0.7, 0)), '#dfe6ee'),
        tint(beam(0.3, 0.02, 0.26, 0, 0, 0.44), '#c8321f'),
        tint(beam(0.02, 0.3, 0.26, 0, 0, 0.44), '#c8321f'),
      ]),
      material: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.08 }),
    };
  }
  return new THREE.Mesh(boltParts.geometry, boltParts.material);
}
