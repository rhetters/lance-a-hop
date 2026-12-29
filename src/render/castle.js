import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DRAGON } from '../data/side-quests.js';
import { mulberry32 } from '../sim/rng.js';
import { ballista } from './dragon.js';
import { paintedPlatform, texture } from './painted.js';

// The castle of Slay a Dragon, from the inside: a courtyard, the wall with its gate drawn up, a tower to either side and
// the steps to each. In its group x is across, y up, and -z up the field. The stones come from the sheet of the Ramparts.
const WALL = { d: 9.6, thick: 1.3, high: 2.7 };
const HOUSE = { half: 1.95, high: 4.1, thick: 1.7 };
const GATE = { half: 1.12, spring: 1.75 };
const TOWER = { r: 1.95, at: 4 };
// How far down the steps wait until it is their turn, how many seconds each takes to come up, and how much of that is
// between one and the next.
const SUNK = { deep: 4, long: 0.24, apart: 0.3 };
// The pattern on the wall goes there and back again after so much, across and up.
const FOLD = [5.5, 3];
const DRUMS = ['wallSlab', 'crenDrum', 'postern'];

// Where on the sheet a spot of a wall is, back and forth over the stretch that has nothing but stones.
const zig = (v, fold) => Math.abs(((((v / fold + 1) % 2) + 2) % 2) - 1);
const stone = (u, v) => [0.505 + 0.49 * zig(u, FOLD[0]), 0.34 + 0.5 * zig(v, FOLD[1])];

// A flat piece of wall from `o`, along `a` and `b`, cut where the pattern turns. `lit` is how light it lies.
function panel(o, a, b, la, lb, lit, out) {
  const cuts = (long, fold) => [0, ...Array.from({ length: Math.ceil(long / fold) - 1 }, (_, i) => (i + 1) * fold), long];
  const [us, vs] = [cuts(la, FOLD[0]), cuts(lb, FOLD[1])];
  const at = (u, v) => {
    out.pos.push(o[0] + a[0] * u + b[0] * v, o[1] + a[1] * u + b[1] * v, o[2] + a[2] * u + b[2] * v);
    // At a turn the same spot belongs to both sides, and comes out the same on either.
    out.uv.push(...stone(u, v));
    const k = Array.isArray(lit) ? lit[0] + (lit[1] - lit[0]) * (v / lb) : lit;
    out.col.push(k, k * 0.985, k * 0.95);
  };
  for (let i = 0; i + 1 < us.length; i++) {
    for (let j = 0; j + 1 < vs.length; j++) {
      const [u0, u1, v0, v1] = [us[i], us[i + 1], vs[j], vs[j + 1]];
      for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]) at(u, v);
    }
  }
}

function made({ pos, uv, col }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

const sheet = () => ({ pos: [], uv: [], col: [] });

// Only what can be seen from where the eye is: the front, the top and the two sides.
function block(x, y, z, w, h, d, out) {
  const [l, r, f, b, t] = [x - w / 2, x + w / 2, z + d / 2, z - d / 2, y + h];
  panel([l, y, f], [1, 0, 0], [0, 1, 0], w, h, [0.62, 0.86], out);
  panel([l, t, f], [1, 0, 0], [0, 0, -1], w, d, 1.12, out);
  panel([l, y, b], [0, 0, 1], [0, 1, 0], d, h, 0.95, out);
  panel([r, y, f], [0, 0, -1], [0, 1, 0], d, h, 0.6, out);
}

function merlons(x0, x1, y, z, d, out) {
  const n = Math.max(1, Math.round((x1 - x0) / 1.1));
  const each = (x1 - x0) / n;
  for (let i = 0; i < n; i++) block(x0 + (i + 0.5) * each, y, z, each * 0.58, 0.52, d, out);
}

// Round, up to `high`. With `broken` its rim is jagged.
function drum(r, high, broken = null) {
  const out = sheet();
  const n = 40;
  const top = Array.from({ length: n + 1 }, (_, i) => high + (broken ? broken(i % n) : 0));
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
    const spot = (ang, y) => {
      out.pos.push(Math.cos(ang) * r, y, Math.sin(ang) * r);
      out.uv.push(...stone((ang / (Math.PI * 2)) * FOLD[0] * 2, y));
      const k = (0.8 - 0.26 * Math.cos(ang - 0.2)) * (0.78 + 0.22 * Math.min(1, y / 2));
      out.col.push(k, k * 0.985, k * 0.95);
    };
    // Cut where the pattern turns, half way up.
    const mid = Math.min(top[i], top[i + 1], FOLD[1]);
    for (const [s, y] of [[a, 0], [a, mid], [b, mid], [a, 0], [b, mid], [b, 0]]) spot(s, y);
    for (const [s, y] of [[a, mid], [a, top[i]], [b, top[i + 1]], [a, mid], [b, top[i + 1]], [b, mid]]) spot(s, y);
  }
  return made(out);
}

// Flagstones, drawn once: warm, uneven, with grass between them and thinning out to the edge.
function flags() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  const rng = mulberry32(12);
  const size = 62;
  for (let j = 0; j * size * 0.8 < 1100; j++) {
    for (let x = -rng.range(0, size); x < 1024;) {
      const w = size * rng.range(0.8, 1.5);
      const y = j * size * 0.8;
      const far = Math.max(Math.abs(x + w / 2 - 512) / 512, Math.abs(y + size * 0.4 - 512) / 512);
      if (far < 0.8 + rng.range(-0.1, 0.14)) {
        const k = rng.range(-10, 12);
        const box = [x + 3, y + 3, w - 6, size * 0.8 - 6];
        g.fillStyle = '#6d5a3c';
        g.beginPath();
        g.roundRect(box[0] - 1.5, box[1] - 1, box[2] + 3, box[3] + 4, 12);
        g.fill();
        g.fillStyle = `rgb(${196 + k}, ${182 + k}, ${150 + k})`;
        g.beginPath();
        g.roundRect(...box, 11);
        g.fill();
        g.fillStyle = 'rgba(255, 246, 216, 0.4)';
        g.beginPath();
        g.roundRect(box[0] + 5, box[1] + 3, box[2] - 12, 7, 4);
        g.fill();
      }
      x += w;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// The trodden way out to the dragon, and the scorched ground it sits on.
function trail() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const g = c.getContext('2d');
  const rng = mulberry32(31);
  const spots = (n, colour, x, y, rx, ry, r) => {
    g.fillStyle = colour;
    for (let i = 0; i < n; i++) {
      const [a, k] = [rng.range(0, Math.PI * 2), Math.sqrt(rng.next())];
      g.beginPath();
      g.ellipse(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, rng.range(r * 0.5, r), rng.range(r * 0.4, r * 0.8), 0, 0, Math.PI * 2);
      g.fill();
    }
  };
  for (let y = 330; y < 1024; y += 14) spots(5, '#c9a561', 256 + 14 * Math.sin(y / 70), y, 60, 10, 30);
  for (let y = 330; y < 1024; y += 14) spots(3, '#d9ba78', 256 + 14 * Math.sin(y / 70), y, 44, 10, 22);
  spots(190, '#7d6a3c', 256, 220, 225, 175, 34);
  spots(190, '#5d4a30', 256, 215, 190, 145, 30);
  spots(150, '#42332a', 256, 210, 150, 110, 26);
  spots(26, '#2f2522', 256, 210, 200, 150, 12);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Castle {
  constructor(shade) {
    this.group = new THREE.Group();
    const map = texture('wall-walk');
    this.stone = new THREE.MeshBasicMaterial({ map, vertexColors: true });
    // The wall and the gate fade once the hero is through them.
    this.wall = new THREE.Group();
    this.veil = this.stone.clone();
    this.group.add(this.wall);
    this.lay();
    this.raise();
    this.towers = [-1, 1].map((side) => this.tower(side));
    this.steps = DRAGON.ways.map((way, part) => way.slice(part ? 1 : 0, part < 2 ? -1 : undefined).map((p, i) => this.step(p, DRUMS[(i + part) % 3], shade)));
  }

  flat(map, w, d, x, at, y) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
    mesh.position.set(x, y, -at);
    this.group.add(mesh);
  }

  lay() {
    this.flat(trail(), 11, 22, 0, 14.5, 0.01);
    this.flat(flags(), 17, 17, 0, 1.6, 0.015);
  }

  raise() {
    const out = sheet();
    const z = -WALL.d;
    for (const side of [-1, 1]) {
      const inner = HOUSE.half;
      const long = 24 - inner;
      block(side * (inner + long / 2), 0, z, long, WALL.high, WALL.thick, out);
      const [a, b] = side < 0 ? [-24, -inner] : [inner, 24];
      merlons(a, b, WALL.high, z - WALL.thick / 2 + 0.2, 0.4, out);
    }
    this.wall.add(new THREE.Mesh(made(out), this.veil));

    // The gatehouse, with a round arch through it.
    const { half, high, thick } = HOUSE;
    const front = new THREE.Shape([[-half, 0], [-GATE.half, 0], [-GATE.half, GATE.spring]].map(([x, y]) => new THREE.Vector2(x, y)));
    front.absarc(0, GATE.spring, GATE.half, Math.PI, 0, true);
    for (const [x, y] of [[GATE.half, 0], [half, 0], [half, high], [-half, high]]) front.lineTo(x, y);
    const house = new THREE.ExtrudeGeometry(front, { depth: thick, bevelEnabled: false, curveSegments: 20 });
    house.translate(0, 0, z - thick / 2);
    const { position: p, normal: n, uv } = house.attributes;
    const tint = [];
    for (let i = 0; i < p.count; i++) {
      const facing = Math.abs(n.getZ(i)) > 0.5;
      // The way through is dark, the rest as light as the wall.
      const within = !facing && Math.abs(p.getX(i)) < half - 0.01 && p.getY(i) < high - 0.01;
      uv.setXY(i, 0.52 + ((facing ? p.getX(i) : p.getZ(i) - z) / half + 1) * 0.17, 0.34 + (p.getY(i) / high) * 0.5);
      const k = facing ? 0.72 + 0.24 * (p.getY(i) / high) : within ? 0.4 : n.getY(i) > 0.5 ? 1.12 : n.getX(i) < 0 ? 0.95 : 0.6;
      tint.push(k, k * 0.985, k * 0.95);
    }
    house.deleteAttribute('normal');
    house.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    this.wall.add(new THREE.Mesh(house, this.veil));
    const crown = sheet();
    merlons(-half, half, high, z + thick / 2 - 0.2, 0.4, crown);
    merlons(-half, half, high, z - thick / 2 + 0.2, 0.4, crown);
    this.wall.add(new THREE.Mesh(made(crown), this.veil));

    // Cut stones round the arch, and the gate drawn up into it.
    this.plain = new THREE.MeshBasicMaterial({ vertexColors: true });
    const parts = [];
    const piece = (geo, colour) => {
      const g = geo.index ? geo.toNonIndexed() : geo;
      const c = new THREE.Color(colour);
      const nor = g.attributes.normal;
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: nor.count }, (_, i) => {
        const k = nor.getY(i) > 0.5 ? 1.15 : nor.getZ(i) > 0.5 ? 1 : 0.62;
        return [c.r * k, c.g * k, c.b * k];
      }).flat(), 3));
      g.deleteAttribute('uv');
      parts.push(g);
    };
    const face = z + thick / 2;
    for (let i = 0; i < 9; i++) {
      const a = (Math.PI * (i + 0.5)) / 9;
      const wedge = new THREE.BoxGeometry(0.4, 0.36, 0.2).rotateZ(a).translate(Math.cos(a) * (GATE.half + 0.17), GATE.spring + Math.sin(a) * (GATE.half + 0.17), face + 0.04);
      piece(wedge, i === 4 ? '#e0b45a' : i % 2 ? '#d3c7ab' : '#c0b396');
    }
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) piece(new THREE.BoxGeometry(0.38, 0.4, 0.2).translate(side * (GATE.half + 0.17), 0.22 + i * 0.44, face + 0.04), i % 2 ? '#d3c7ab' : '#c0b396');
    for (let i = -3; i <= 3; i++) {
      piece(new THREE.BoxGeometry(0.1, 1.2, 0.1).translate(i * 0.32, 2.65, z + 0.3), '#4c525c');
      piece(new THREE.ConeGeometry(0.085, 0.24, 4).rotateX(Math.PI).translate(i * 0.32, 1.95, z + 0.3), '#8b939e');
    }
    piece(new THREE.BoxGeometry(2.2, 0.1, 0.12).translate(0, 2.3, z + 0.32), '#5d6470');
    for (const side of [-1, 1]) {
      // A long cloth to either side of the gate.
      const x = side * 1.56;
      piece(new THREE.BoxGeometry(0.52, 0.07, 0.07).translate(x, 3.78, face + 0.08), '#e2a93a');
      const cloth = new THREE.Shape([[-0.22, 0], [0.22, 0], [0.22, -1.25], [0, -1.55], [-0.22, -1.25]].map(([u, v]) => new THREE.Vector2(u, v)));
      piece(new THREE.ShapeGeometry(cloth).translate(x, 3.76, face + 0.07), '#b8321f');
      const stripe = new THREE.Shape([[-0.05, 0], [0.05, 0], [0.05, -1.42], [0, -1.48], [-0.05, -1.42]].map(([u, v]) => new THREE.Vector2(u, v)));
      piece(new THREE.ShapeGeometry(stripe).translate(x, 3.76, face + 0.08), '#f0c659');
    }
    this.wall.add(new THREE.Mesh(mergeGeometries(parts), this.plain));
  }

  tower(side) {
    const high = DRAGON.ways[0].at(-1).h;
    const group = new THREE.Group();
    group.position.set(side * TOWER.at, 0, -WALL.d);
    const whole = new THREE.Group();
    whole.add(new THREE.Mesh(drum(TOWER.r, high), this.stone));
    const floor = new THREE.CircleGeometry(TOWER.r, 40).rotateX(-Math.PI / 2);
    const uv = floor.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.012 + uv.getX(i) * 0.476, 0.02 + uv.getY(i) * 0.96);
    whole.add(new THREE.Mesh(floor.translate(0, high, 0), new THREE.MeshBasicMaterial({ map: texture('wall-turret') })));
    // Open where the steps come up.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (Math.sin(a) > 0.4) continue;
      const out = sheet();
      block(0, 0, 0, 0.6, 0.5, 0.36, out);
      const mesh = new THREE.Mesh(made(out), this.stone);
      mesh.position.set(Math.cos(a) * (TOWER.r - 0.16), high, Math.sin(a) * (TOWER.r - 0.16));
      mesh.rotation.y = Math.PI / 2 - a;
      // The far ones show their backs.
      if (Math.sin(a) < 0) mesh.rotation.y += Math.PI;
      whole.add(mesh);
    }
    const bow = ballista();
    bow.group.position.set(0, high, -0.75);
    bow.group.rotation.y = Math.atan2(side * TOWER.at, DRAGON.at - WALL.d);
    whole.add(bow.group);

    const rng = mulberry32(60 + side);
    const jag = Array.from({ length: 40 }, () => rng.range(-0.35, 0.35));
    const stump = new THREE.Group();
    stump.add(new THREE.Mesh(drum(TOWER.r, 1.35, (i) => jag[i >> 1] + 0.35 * Math.sin(i * 0.31 + side)), this.stone));
    const pit = new THREE.Mesh(new THREE.CircleGeometry(TOWER.r - 0.03, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#33251d' }));
    pit.position.y = 0.95;
    stump.add(pit);
    group.add(whole, stump);
    this.group.add(group);
    return { group, whole, stump, bow, since: 9 };
  }

  step({ h, r }, name, shade) {
    const { geometry, material } = paintedPlatform(3, name);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(r, Math.max(1, (h + 0.1) / 1.7), r);
    this.group.add(mesh);
    const under = shade();
    this.group.add(under);
    under.scale.set(r * 3, 1, r * 3);
    return { mesh, under };
  }

  // Sets the steps out as this fight has them.
  fresh(ways) {
    ways.forEach((way, part) => {
      this.steps[part].forEach((s, i) => {
        s.at = way[i + (part ? 1 : 0)];
        s.up = part ? this.waits(i) : 1;
        s.mesh.position.set(s.at.x, 0, -s.at.z);
        s.under.position.set(s.at.x + 0.15, 0.02, -s.at.z);
      });
    });
    for (const t of this.towers) {
      t.whole.visible = true;
      t.stump.visible = false;
      t.since = 9;
    }
    this.fade(1);
  }

  fall(i) {
    this.towers[i].whole.visible = false;
    this.towers[i].stump.visible = true;
  }

  fade(a) {
    this.wall.visible = a > 0.01;
    for (const m of [this.veil, this.plain]) {
      m.transparent = a < 1;
      m.opacity = a;
    }
  }

  // By threes, as there are three on this side of the gate.
  waits(n) {
    return -SUNK.apart * (n % 3);
  }

  // Only the steps of the way the hero is on stand out of the ground, and they come up one after another. Those beyond the
  // wall wait until the hero is `through` it.
  update(dt, part, through) {
    this.steps.forEach((steps, i) => steps.forEach((s, n) => {
      const stays = (i === part && (through || s.at.z < WALL.d)) || (!i && !n);
      s.up = stays ? Math.min(1, s.up + dt / SUNK.long) : Math.max(this.waits(n), s.up - dt / SUNK.long);
      const u = Math.max(0, s.up);
      s.mesh.visible = s.under.visible = u > 0;
      s.mesh.position.y = s.at.h - SUNK.deep * (1 - u) ** 2;
      s.under.material.opacity = 0.55 * u;
    }));
    for (const t of this.towers) t.bow.update(t.since += dt);
  }
}
