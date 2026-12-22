// Platform props (crates, barrels, cakes, towers...), the Royal Arch and pickups.
import * as THREE from 'three';
import { mat, mesh, G, cloth, spring, easeOutBack, clamp01 } from './kit.js';
import { CFG } from '../config.js';

const TOP = CFG.platformTop;
const GOLD = '#ffd34d';

function rnd(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }

/** Build a platform. Returns { group, body, anims[], update(t,dt), squish spring, ... } */
export function buildPlatform(p, world) {
  const group = new THREE.Group();
  group.position.set(p.x, 0, p.z);
  const body = new THREE.Group();     // squishes (pivot on the ground)
  group.add(body);
  const anims = [];
  const r = rnd(p.variant + 7);
  const h = p.half, w = h * 2;

  const T = {
    crate() {
      body.add(mesh(G.rounded(w, TOP, w, 0.06), mat('#c98d55'), { y: TOP / 2 }));
      for (const y of [0.18, 0.82]) body.add(mesh(G.box(w + 0.02, 0.08, w + 0.02), mat('#9a6237'), { y }));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) body.add(mesh(G.box(0.1, TOP + 0.01, 0.1), mat('#9a6237'), { x: sx * (h - 0.04), y: TOP / 2, z: sz * (h - 0.04) }));
      body.add(mesh(G.box(w * 0.98, 0.07, 0.06), mat('#9a6237'), { y: 0.5, z: h + 0.005, rz: 0.6 }));
    },
    hay() {
      body.add(mesh(G.rounded(w, TOP, w, 0.12), mat('#f2cf63'), { y: TOP / 2 }));
      for (const x of [-h * 0.5, h * 0.5]) body.add(mesh(G.box(0.05, TOP + 0.02, w + 0.02), mat('#a8722f'), { x, y: TOP / 2 }));
      for (let i = 0; i < 6; i++) {
        const tuft = mesh(G.cone(0.03, 0.18, 4), mat('#ffe08a'), { x: (r() - 0.5) * w * 0.9, y: TOP + 0.05, z: (r() > 0.5 ? 1 : -1) * h * 0.95, rz: (r() - 0.5) });
        body.add(tuft); anims.push((t) => { tuft.rotation.x = Math.sin(t * 3 + i) * 0.3; });
      }
    },
    chest() {
      body.add(mesh(G.rounded(w, TOP * 0.7, w * 0.85, 0.05), mat('#a5643a'), { y: TOP * 0.35 }));
      body.add(mesh(G.rounded(w * 1.02, TOP * 0.3, w * 0.87, 0.08), mat('#b9744a'), { y: TOP * 0.85 }));
      for (const x of [-h * 0.6, h * 0.6]) body.add(mesh(G.box(0.1, TOP + 0.01, w * 0.88), mat(GOLD), { x, y: TOP / 2 }));
      body.add(mesh(G.box(0.18, 0.22, 0.06), mat(GOLD), { y: TOP * 0.68, z: h * 0.86 }));
      const glint = mesh(new THREE.OctahedronGeometry(0.05), new THREE.MeshBasicMaterial({ color: '#fff7c2' }), { y: TOP * 0.68, z: h * 0.9, shadow: false });
      body.add(glint); anims.push((t) => { const k = Math.max(0, Math.sin(t * 2 + p.variant)); glint.scale.setScalar(0.3 + k * k * 1.2); glint.rotation.z = t; });
    },
    stoneblock() {
      body.add(mesh(G.rounded(w, TOP, w, 0.1), mat('#b8b9c6'), { y: TOP / 2 }));
      body.add(mesh(G.box(w + 0.01, 0.04, w + 0.01), mat('#9c9dab'), { y: TOP * 0.5 }));
      for (let i = 0; i < 3; i++) body.add(mesh(G.sphere(0.16, 8, 6), mat('#7fbf6a'), { x: (r() - 0.5) * w, y: TOP - 0.02, z: h * (r() > 0.5 ? 0.95 : -0.95), s: [1.3, 0.35, 0.6] }));
    },
    tower() {
      body.add(mesh(G.box(w, TOP - 0.05, w), mat('#c9c3b8'), { y: (TOP - 0.05) / 2 }));
      body.add(mesh(G.box(w + 0.08, 0.1, w + 0.08), mat('#b2ab9f'), { y: TOP - 0.05 }));
      const n = Math.max(2, Math.round(w / 0.4));
      for (let i = 0; i < n; i++) {
        const a = -h + (i + 0.5) * (w / n);
        for (const [x, z] of [[a, h], [a, -h], [h, a], [-h, a]]) body.add(mesh(G.box(0.14, 0.14, 0.14), mat('#d8d2c7'), { x, y: TOP + 0.05, z }));
      }
      body.add(mesh(G.box(0.16, 0.28, 0.02), mat('#3b3340'), { y: 0.45, z: h + 0.01 }));
    },
    books() {
      const cols = ['#d9534f', '#3f8fd1', '#5cb85c', '#f0ad4e'];
      const hs = [0.34, 0.33, 0.33];
      let y = 0;
      hs.forEach((bh, i) => {
        const ww = w * (1 - i * 0.04);
        const book = new THREE.Group(); book.position.y = y + bh / 2; book.rotation.y = (r() - 0.5) * 0.2;
        book.add(mesh(G.rounded(ww, bh, ww * 0.95, 0.04), mat(cols[(i + p.variant) % 4])));
        book.add(mesh(G.box(ww * 0.92, bh * 0.75, ww * 0.97), mat('#fff6dc')));
        book.children[1].position.x = 0.03;
        body.add(book); y += bh;
      });
    },
    cart() {
      body.add(mesh(G.rounded(w, TOP * 0.55, w, 0.05), mat('#b07a4a'), { y: TOP * 0.72 }));
      body.add(mesh(G.box(w * 0.9, TOP * 0.45, w * 0.9), mat('#8a5a3b'), { y: TOP * 0.225 }));
      for (const sx of [-1, 1]) {
        const wheel = new THREE.Group(); wheel.position.set(sx * (h + 0.04), 0.32, 0);
        wheel.add(mesh(G.torus(0.28, 0.05, 6, 18), mat('#6b4a2f'), { ry: Math.PI / 2 }));
        wheel.add(mesh(G.box(0.04, 0.5, 0.04), mat('#6b4a2f')));
        wheel.add(mesh(G.box(0.04, 0.04, 0.5), mat('#6b4a2f')));
        body.add(wheel);
      }
    },
    barrel() {
      const geo = new THREE.LatheGeometry([0, 0.15, 0.5, 0.85, 1].map((v, i) =>
        new THREE.Vector2(h * (0.88 + Math.sin(v * Math.PI) * 0.12), v * TOP)), 22);
      body.add(mesh(geo, mat('#c07a45')));
      body.add(mesh(G.cyl(h * 0.88, h * 0.88, 0.02, 22), mat('#d9965c'), { y: TOP }));
      for (const y of [0.15, 0.85]) body.add(mesh(G.torus(h * 0.93, 0.035, 5, 24), mat('#6e6e7a'), { y, rx: Math.PI / 2 }));
    },
    stump() {
      body.add(mesh(G.cyl(h, h * 1.12, TOP, 14), mat('#8a5a3b'), { y: TOP / 2 }));
      body.add(mesh(G.cyl(h * 0.96, h * 0.96, 0.02, 20), mat('#e2b97f'), { y: TOP }));
      for (const k of [0.35, 0.65]) body.add(mesh(G.torus(h * k, 0.012, 4, 20), mat('#c2955e'), { y: TOP + 0.01, rx: Math.PI / 2, shadow: false }));
      for (let i = 0; i < 4; i++) { const a = i * 1.6 + r(); body.add(mesh(G.cone(0.12, 0.4, 5), mat('#7a4e33'), { x: Math.sin(a) * h, y: 0.08, z: Math.cos(a) * h, rx: Math.cos(a) * 1.3, rz: -Math.sin(a) * 1.3 })); }
      const shroom = new THREE.Group(); shroom.position.set(Math.sin(1) * h * 1.05, 0.35, Math.cos(1) * h * 1.05); body.add(shroom);
      shroom.add(mesh(G.cyl(0.03, 0.04, 0.1, 6), mat('#fff3e0')));
      shroom.add(mesh(new THREE.SphereGeometry(0.08, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ff5d6c'), { y: 0.04 }));
    },
    drum() {
      body.add(mesh(G.cyl(h, h, TOP * 0.9, 22), mat('#d9534f'), { y: TOP * 0.45 }));
      body.add(mesh(G.cyl(h * 1.02, h * 1.02, 0.1, 22), mat('#fff3e0'), { y: TOP * 0.95 }));
      body.add(mesh(G.cyl(h * 1.03, h * 1.03, 0.08, 22), mat(GOLD), { y: 0.04 }));
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; body.add(mesh(G.box(0.03, 0.7, 0.03), mat(GOLD), { x: Math.sin(a) * h, y: 0.47, z: Math.cos(a) * h, rz: 0.5 * (i % 2 ? 1 : -1), ry: a })); }
    },
    well() {
      body.add(mesh(G.cyl(h, h * 1.05, TOP * 0.9, 18), mat('#a9a7b5'), { y: TOP * 0.45 }));
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; body.add(mesh(G.box(0.22, 0.12, 0.08), mat(i % 2 ? '#9493a3' : '#bebdca'), { x: Math.sin(a) * h * 1.01, y: TOP * 0.3 + (i % 2) * 0.2, z: Math.cos(a) * h * 1.01, ry: a })); }
      body.add(mesh(G.cyl(h * 1.06, h * 1.06, 0.12, 18), mat('#8a5a3b'), { y: TOP - 0.05 }));
      const bucket = new THREE.Group(); bucket.position.set(h * 1.15, 0.55, 0); body.add(bucket);
      bucket.add(mesh(G.cyl(0.1, 0.08, 0.14, 10), mat('#a5643a')));
      anims.push((t) => { bucket.rotation.z = Math.sin(t * 1.8) * 0.12; });
    },
    cake() {
      body.add(mesh(G.cyl(h, h, TOP * 0.55, 24), mat('#ffc6d9'), { y: TOP * 0.275 }));
      body.add(mesh(G.cyl(h * 0.98, h * 0.98, TOP * 0.45, 24), mat('#fff3e0'), { y: TOP * 0.775 }));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; body.add(mesh(G.sphere(0.07, 8, 6), mat('#ffffff'), { x: Math.sin(a) * h * 0.98, y: TOP - 0.02, z: Math.cos(a) * h * 0.98 })); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; body.add(mesh(G.capsule(0.04, 0.1), mat('#ff8fb1'), { x: Math.sin(a) * h * 1.0, y: TOP * 0.5, z: Math.cos(a) * h * 1.0 })); }
      body.add(mesh(G.sphere(0.09, 10, 8), mat('#e8304a'), { x: h * 0.6, y: TOP + 0.08, z: -h * 0.4 }));
    },
    mushroom() {
      body.add(mesh(G.cyl(h * 0.45, h * 0.55, TOP * 0.8, 14), mat('#fff3e0'), { y: TOP * 0.4 }));
      const cap = new THREE.SphereGeometry(h, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      body.add(mesh(cap, mat('#ff5d6c'), { y: TOP * 0.78, s: [1, 0.3, 1] }));
      body.add(mesh(G.cyl(h, h * 0.92, 0.06, 22), mat('#f7e6d6'), { y: TOP * 0.78 }));
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + r(); const rr = h * (0.3 + r() * 0.5); body.add(mesh(G.sphere(0.07, 8, 6), mat('#ffffff'), { x: Math.sin(a) * rr, y: TOP * 0.78 + 0.3 * h * Math.sqrt(1 - (rr / h) ** 2), z: Math.cos(a) * rr, s: [1, 0.4, 1] })); }
    },
    cheese() {
      body.add(mesh(G.cyl(h, h, TOP * 0.95, 24), mat('#ffd75e'), { y: TOP * 0.475 }));
      body.add(mesh(G.cyl(h * 0.97, h * 0.97, 0.06, 24), mat('#ffe592'), { y: TOP * 0.97 }));
      for (let i = 0; i < 6; i++) { const a = i * 1.1 + r(); body.add(mesh(G.cyl(0.07, 0.07, 0.03, 10), mat('#e0b23a'), { x: Math.sin(a) * h, y: 0.2 + r() * 0.6, z: Math.cos(a) * h, rx: Math.PI / 2, ry: a, rz: 0 })); }
    },
    roundtable() {
      body.add(mesh(G.cyl(h, h, 0.14, 28), mat('#b9824e'), { y: TOP - 0.07 }));
      body.add(mesh(G.torus(h, 0.035, 5, 28), mat(GOLD), { y: TOP - 0.07, rx: Math.PI / 2 }));
      body.add(mesh(G.cyl(h * 0.25, h * 0.45, TOP - 0.1, 12), mat('#8a5a3b'), { y: (TOP - 0.1) / 2 }));
      for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.4; body.add(mesh(G.box(0.25, 0.6, 0.08), mat('#c84b4b'), { x: Math.sin(a) * (h + 0.22), y: 0.45, z: Math.cos(a) * (h + 0.22), ry: a })); }
    },
    pillar() {
      body.add(mesh(G.cyl(h * 0.75, h * 0.75, TOP - 0.2, 16), mat('#f1ede6'), { y: TOP / 2 }));
      body.add(mesh(G.cyl(h, h, 0.14, 22), mat('#e3ddd3'), { y: TOP - 0.07 }));
      body.add(mesh(G.cyl(h, h * 1.05, 0.14, 22), mat('#e3ddd3'), { y: 0.07 }));
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; body.add(mesh(G.box(0.04, TOP - 0.22, 0.03), mat('#d6d0c5'), { x: Math.sin(a) * h * 0.76, y: TOP / 2, z: Math.cos(a) * h * 0.76, ry: a })); }
    },
    arch() {
      body.add(mesh(G.rounded(w, TOP, w, 0.06), mat('#e9e2d4'), { y: TOP / 2 }));
      for (const x of [-h / 2, 0, h / 2]) body.add(mesh(G.box(0.02, 0.01, w), mat('#cfc6b4'), { x, y: TOP + 0.005, shadow: false }));
      for (const z of [-h / 2, 0, h / 2]) body.add(mesh(G.box(w, 0.01, 0.02), mat('#cfc6b4'), { z, y: TOP + 0.005, shadow: false }));
      body.add(mesh(G.box(w + 0.02, 0.1, w + 0.02), mat(world.accent), { y: TOP - 0.15 }));
    },
  };
  (T[p.type] || T.crate)();

  // grass tufts & flowers around the base (wind-swayed)
  const tuftN = 3 + Math.floor(r() * 4);
  for (let i = 0; i < tuftN; i++) {
    const a = r() * Math.PI * 2, d = h * (p.kind === 'box' ? 1.25 : 1.1) + r() * 0.15;
    const tuft = new THREE.Group(); tuft.position.set(Math.sin(a) * d, 0, Math.cos(a) * d);
    for (let j = 0; j < 3; j++) tuft.add(mesh(G.cone(0.04, 0.22 + r() * 0.1, 4), mat(world.tint), { x: (j - 1) * 0.05, y: 0.1, rz: (j - 1) * 0.3, shadow: false }));
    if (r() > 0.6) tuft.add(mesh(G.sphere(0.045, 6, 5), mat(world.accent), { y: 0.26, shadow: false }));
    group.add(tuft);
    const ph = r() * 6;
    anims.push((t, wind) => { tuft.rotation.z = Math.sin(t * 2.2 + ph) * 0.18 * wind; tuft.rotation.x = Math.sin(t * 1.7 + ph) * 0.1 * wind; });
  }
  // occasional pennant on a pole beside the platform
  if (!p.arch && r() > 0.7) {
    const a = r() * Math.PI * 2, d = h + 0.35;
    const pole = new THREE.Group(); pole.position.set(Math.sin(a) * d, 0, Math.cos(a) * d); group.add(pole);
    pole.add(mesh(G.cyl(0.025, 0.03, 1.5, 6), mat('#8a5a3b'), { y: 0.75 }));
    pole.add(mesh(G.sphere(0.05, 8, 6), mat(GOLD), { y: 1.52 }));
    const flag = cloth(0.42, 0.26, world.accent, { segX: 6, segY: 2, pinTop: false, pinLeft: true });
    flag.position.y = 1.3; pole.add(flag);
    const ph = r() * 6;
    anims.push((t, wind) => { flag.userData.wave(t, 1.5 * wind, ph); flag.rotation.y = Math.sin(t * 0.8 + ph) * 0.4; });
  }

  // Royal Arch
  let arch = null;
  if (p.arch) { arch = buildArch(h, world); arch.group.rotation.y = p.outDir === 'x' ? Math.PI / 2 : Math.PI; group.add(arch.group); }

  // pickup
  let pickup = null;
  if (p.pickup) { pickup = buildPickup(p.pickup.mat); pickup.position.y = TOP + 0.32; group.add(pickup); }

  const sq = spring(220, 11);
  const plat = {
    group, body, arch, pickup, data: p,
    squish: sq, charge: 0,
    topY() { return TOP * body.scale.y; },
    update(t, dt, wind = 1) {
      const s = sq.step(Math.min(dt, 1 / 30));
      body.scale.y = 1 - plat.charge * CFG.squish.charge + s;
      const k = 1 - body.scale.y;
      body.scale.x = body.scale.z = 1 + k * 0.35;
      for (const a of anims) a(t, wind);
      if (pickup && pickup.visible) {
        pickup.position.y = plat.topY() + 0.32 + Math.sin(t * 3 + p.i) * 0.06;
        pickup.rotation.y = t * 1.6;
      }
      if (arch) arch.update(t, dt, wind);
    },
    /** release spring after charge, or bounce from landing */
    kick(amount) { sq.x = amount; sq.v = 0; },
  };
  return plat;
}

function buildArch(h, world) {
  const g = new THREE.Group();
  const R = h + 0.22;
  const stone = mat('#efe7d6'), stone2 = mat('#d9cfbb');
  const PH = 2.5;
  for (const sx of [-1, 1]) {
    g.add(mesh(G.box(0.34, PH, 0.34), stone, { x: sx * R, y: PH / 2 }));
    g.add(mesh(G.box(0.44, 0.14, 0.44), stone2, { x: sx * R, y: 0.07 }));
    g.add(mesh(G.box(0.44, 0.14, 0.44), stone2, { x: sx * R, y: PH }));
  }
  g.add(mesh(G.torus(R, 0.17, 6, 24, Math.PI), stone, { y: PH, s: [1, 1, 1.0] }));
  g.add(mesh(G.box(0.3, 0.34, 0.4), mat(GOLD), { y: PH + R + 0.02 }));
  // top pennant
  const apex = new THREE.Group(); apex.position.y = PH + R + 0.18; g.add(apex);
  apex.add(mesh(G.cyl(0.02, 0.02, 0.7, 6), mat('#8a5a3b'), { y: 0.35 }));
  const topFlag = cloth(0.45, 0.26, world.accent, { segX: 6, segY: 2, pinTop: false, pinLeft: true });
  topFlag.position.y = 0.6; apex.add(topFlag);

  // rolled banners that unfurl on arrival (hung on the side facing the approach: local -z)
  const banners = [];
  for (const sx of [-1, 1]) {
    const holder = new THREE.Group(); holder.position.set(sx * R, PH - 0.05, -0.2); g.add(holder);
    holder.add(mesh(G.cyl(0.03, 0.03, 0.56, 6), mat(GOLD), { rz: Math.PI / 2 }));
    const banner = cloth(0.46, 1.25, sx < 0 ? '#3f6fd1' : '#c8312f', { segX: 4, segY: 8 });
    banner.position.z = -0.02; banner.scale.y = 0.02; holder.add(banner);
    const emblem = mesh(G.cyl(0.11, 0.11, 0.02, 14), mat(GOLD), { y: -0.55, z: -0.03, rx: Math.PI / 2, shadow: false });
    banner.add(emblem);
    const roll = mesh(G.cyl(0.06, 0.06, 0.5, 10), mat(sx < 0 ? '#2f57a8' : '#a02523'), { rz: Math.PI / 2, y: -0.03, z: -0.03 });
    holder.add(roll);
    // trumpet on pillar top
    const trumpet = new THREE.Group(); trumpet.position.set(sx * R, PH + 0.1, -0.05); g.add(trumpet);
    const tube = new THREE.Group(); tube.rotation.z = sx * -0.9; trumpet.add(tube);
    tube.add(mesh(G.cyl(0.025, 0.025, 0.55, 8), mat(GOLD), { y: 0.27 }));
    tube.add(mesh(G.cone(0.11, 0.2, 14, true), mat(GOLD), { y: 0.6, rx: Math.PI }));
    tube.add(mesh(G.torus(0.06, 0.015, 5, 10), mat(GOLD), { y: 0.2, ry: Math.PI / 2 }));
    const tab = cloth(0.2, 0.18, sx < 0 ? '#3f6fd1' : '#c8312f', { segX: 3, segY: 2 });
    tab.position.set(0, 0.34, 0.02); tube.add(tab);
    banners.push({ banner, roll, trumpet, tube, tab, sx });
  }

  let fanfareT = -1;
  return {
    group: g,
    fanfare() { fanfareT = 0; },
    played: () => fanfareT >= 0,
    update(t, dt, wind) {
      topFlag.userData.wave(t, 1.6 * wind);
      for (const b of banners) {
        b.tab.userData.wave(t, 1, b.sx);
        if (fanfareT >= 0) {
          const u = clamp01(fanfareT / 0.9);
          const e = easeOutBack(u);
          b.banner.scale.y = Math.max(0.02, e);
          b.roll.position.y = -0.03 - 1.22 * Math.min(1, e);
          b.roll.rotation.x = -u * 12;
          b.roll.visible = u < 1;
          if (u >= 1) b.banner.userData.wave(t, 0.8 * wind, b.sx);
          const blow = fanfareT < 1.6 ? Math.abs(Math.sin(fanfareT * 9)) * 0.12 : 0;
          b.tube.rotation.z = b.sx * (-0.9 + Math.min(1, fanfareT * 3) * 0.55);
          b.trumpet.scale.setScalar(1 + blow);
        }
      }
      if (fanfareT >= 0) fanfareT += dt;
    },
    trumpetWorldPositions() {
      return banners.map((b) => { const v = new THREE.Vector3(0, 0.65, 0); b.tube.localToWorld(v); return v; });
    },
  };
}

export function buildPickup(kind) {
  const g = new THREE.Group();
  if (kind === 'wood') {
    const log = new THREE.Group(); log.rotation.z = Math.PI / 2; g.add(log);
    log.add(mesh(G.cyl(0.13, 0.13, 0.42, 12), mat('#9a6237')));
    for (const y of [-0.215, 0.215]) log.add(mesh(G.cyl(0.11, 0.11, 0.01, 12), mat('#f0c98d'), { y }));
    log.add(mesh(G.torus(0.06, 0.01, 4, 10), mat('#c2955e'), { y: 0.222, rx: Math.PI / 2, shadow: false }));
    const leaf = mesh(G.sphere(0.06, 6, 5), mat('#6fcf5f'), { x: 0.14, y: 0.05, s: [0.5, 1, 1.4] });
    log.add(leaf);
  } else if (kind === 'stone') {
    g.add(mesh(new THREE.DodecahedronGeometry(0.2, 0), mat('#a9aab8'), { s: [1, 0.8, 1] }));
    g.add(mesh(new THREE.DodecahedronGeometry(0.08, 0), mat('#8ff3ff'), { x: 0.12, y: 0.1, z: 0.08, shadow: false }));
  } else {
    const coin = new THREE.Group(); coin.rotation.x = Math.PI / 2; g.add(coin);
    coin.add(mesh(G.cyl(0.19, 0.19, 0.05, 22), mat(GOLD)));
    coin.add(mesh(G.torus(0.14, 0.015, 4, 20), mat('#ffb627'), { rx: Math.PI / 2, y: 0.028, shadow: false }));
    coin.add(mesh(G.torus(0.14, 0.015, 4, 20), mat('#ffb627'), { rx: Math.PI / 2, y: -0.028, shadow: false }));
  }
  // soft glow disc under the pickup
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.26, 20), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = -0.3; g.add(glow);
  return g;
}
