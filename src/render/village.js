// The Village diorama: a floating island whose buildings rise as thou buildest them.
import * as THREE from 'three';
import { mat, mesh, G, cloth, easeOutBack, clamp01 } from './kit.js';
import { BUILDINGS } from '../data.js';

const GOLD = '#ffd34d';
const PLOTS = {
  lodge: [-2.9, 0.9], mageTower: [-1.6, -2.6], quarry: [1.4, -2.9], heraldGate: [0, 3.2],
  roseBower: [-2.6, 2.6], market: [2.7, 2.2], roundTable: [3.1, -0.6], castle: [0, -1.2],
};
const HALL_POS = [0.3, 1.25];

export function createVillageView(renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 80);
  scene.add(new THREE.HemisphereLight('#ffffff', '#a99bc4', 1.7));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.1);
  sun.position.set(-5, 10, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sun.shadow.bias = -0.002;
  scene.add(sun);

  // island
  const island = new THREE.Group(); scene.add(island);
  island.add(mesh(G.cyl(5, 5, 0.4, 40), mat('#8fd17a'), { y: -0.2 }));
  island.add(mesh(G.cyl(4.95, 3.4, 1.5, 40), mat('#b5835a'), { y: -1.15 }));
  island.add(mesh(G.cone(3.4, 2.2, 40), mat('#9a6d48'), { y: -2.95, rx: Math.PI }));
  island.add(mesh(G.torus(5, 0.08, 6, 48), mat('#7cc067'), { y: 0.0, rx: Math.PI / 2 }));
  // path
  island.add(mesh(G.cyl(1.1, 1.1, 0.02, 24), mat('#e8d3a6'), { x: HALL_POS[0], y: 0.01, z: HALL_POS[1] }));
  for (let i = 0; i < 4; i++) island.add(mesh(G.cyl(0.22, 0.22, 0.02, 10), mat('#e8d3a6'), { x: 0.25 - i * 0.06, y: 0.01, z: 2.4 + i * 0.22 }));
  // pond
  const pond = mesh(G.cyl(0.6, 0.6, 0.03, 24), mat('#7cc9f0'), { x: 1.95, y: 0.02, z: 0.45, s: [1.3, 1, 0.8] });
  island.add(pond);
  // trees around the rim
  const trees = [];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2;
    const r = 4.3 + (i % 3) * 0.2;
    const t = new THREE.Group(); t.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    if (Math.abs(Math.sin(a) * r) < 1.2 && Math.cos(a) * r > 3) continue; // keep the gate clear
    t.add(mesh(G.cyl(0.08, 0.1, 0.5, 6), mat('#8a5a3b'), { y: 0.25 }));
    const crown = new THREE.Group(); crown.position.y = 0.55; t.add(crown);
    if (i % 3 === 0) crown.add(mesh(G.cone(0.42, 1.0, 7), mat('#5aa85a'), { y: 0.35 }));
    else { crown.add(mesh(G.sphere(0.42, 10, 8), mat('#6fbf5f'), { y: 0.25 })); crown.add(mesh(G.sphere(0.3, 10, 8), mat('#7fd06d'), { x: 0.2, y: 0.5 })); }
    island.add(t); trees.push({ crown, ph: i });
  }
  // clouds around
  const clouds = [];
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 4; j++) c.add(mesh(G.sphere(0.5 + Math.random() * 0.3, 10, 8), mat('#ffffff'), { x: j * 0.6, y: Math.random() * 0.2, s: [1, 0.65, 1], shadow: false }));
    c.position.set(-9 + i * 4, -1.5 - Math.random() * 1.5, (Math.random() - 0.5) * 12);
    scene.add(c); clouds.push(c);
  }

  // plots & buildings
  const slots = {};
  for (const b of BUILDINGS) {
    const [x, z] = PLOTS[b.id];
    const g = new THREE.Group(); g.position.set(x, 0, z); island.add(g);
    const plot = new THREE.Group(); g.add(plot);
    plot.add(mesh(G.cyl(0.62, 0.62, 0.03, 18), mat('#c9a070'), { y: 0.015 }));
    plot.add(mesh(G.cyl(0.03, 0.03, 0.55, 5), mat('#8a5a3b'), { x: 0.35, y: 0.27, z: 0.35 }));
    plot.add(mesh(G.box(0.36, 0.22, 0.04), mat('#d9a066'), { x: 0.35, y: 0.5, z: 0.37, ry: -0.6 }));
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1]]) plot.add(mesh(G.cyl(0.02, 0.02, 0.25, 4), mat('#8a5a3b'), { x: sx * 0.45, y: 0.12, z: sz * 0.45 }));
    slots[b.id] = { g, plot, model: null, riseT: 1, anims: [] };
  }
  const hallSlot = { g: new THREE.Group(), model: null, riseT: 1, anims: [], level: 0 };
  hallSlot.g.position.set(HALL_POS[0], 0, HALL_POS[1]); island.add(hallSlot.g);

  // villagers
  const villagers = [];
  const peepGeo = G.capsule(0.07, 0.08), headGeo = G.sphere(0.08, 10, 8);
  const peepCols = ['#e0605a', '#5a8fe0', '#e0b85a', '#7ad07a', '#c77ae0', '#ff9f5a', '#5ad0c7', '#e07ab4', '#8a6ae0', '#e0d45a', '#6ab4e0', '#c0e05a'];
  function setVillagers(n) {
    while (villagers.length < n) {
      const i = villagers.length;
      const v = new THREE.Group();
      v.add(mesh(peepGeo, mat(peepCols[i % peepCols.length]), { y: 0.11 }));
      v.add(mesh(headGeo, mat('#ffd9b8'), { y: 0.27 }));
      v.add(mesh(G.sphere(0.02, 5, 4), mat('#2a2230'), { x: -0.03, y: 0.28, z: 0.07, shadow: false }));
      v.add(mesh(G.sphere(0.02, 5, 4), mat('#2a2230'), { x: 0.03, y: 0.28, z: 0.07, shadow: false }));
      v.position.set((Math.random() - 0.5) * 4, 0, (Math.random() - 0.5) * 4);
      island.add(v);
      villagers.push({ v, from: v.position.clone(), to: v.position.clone(), t: 1, wait: Math.random() * 2 });
    }
  }

  let focus = null; let zoom = 1, zoomGoal = 1;
  const target = new THREE.Vector3(0, 0, 0.3), targetGoal = target.clone();
  let w = 1, h = 1;

  function resize(W, H) {
    w = W; h = H;
    const aspect = W / H;
    const vh = aspect < 0.8 ? 18.5 : 12;
    camera.left = -vh * aspect / 2; camera.right = vh * aspect / 2; camera.top = vh / 2; camera.bottom = -vh / 2;
    camera.setViewOffset(W, H, 0, H * (aspect < 0.8 ? 0.2 : 0.15), W, H);
    camera.updateProjectionMatrix();
  }

  function setModel(slot, model, animate) {
    if (slot.model) slot.g.remove(slot.model);
    slot.model = model.group; slot.anims = model.anims;
    slot.g.add(model.group);
    slot.riseT = animate ? 0 : 1;
  }

  const view = {
    scene, camera, resize,
    /** sync with the save; `justBuilt` gets a rise animation */
    sync(save, justBuilt = null) {
      for (const b of BUILDINGS) {
        const s = slots[b.id];
        const built = !!save.buildings[b.id];
        s.plot.visible = !built;
        if (built && !s.model) setModel(s, MODELS[b.id](), justBuilt === b.id);
        if (!built && s.model) { s.g.remove(s.model); s.model = null; }
      }
      if (hallSlot.level !== save.hall) { setModel(hallSlot, hallModel(save.hall), justBuilt === 'hall'); hallSlot.level = save.hall; }
      setVillagers(2 + Object.keys(save.buildings).length + save.hall);
      if (justBuilt) view.focus(justBuilt);
    },
    focus(id) {
      const s = id === 'hall' ? hallSlot : slots[id];
      if (!s) { focus = null; targetGoal.set(0, 0, 0.3); zoomGoal = 1; return; }
      focus = id; targetGoal.copy(s.g.position); zoomGoal = 1.6;
      clearTimeout(view._ft); view._ft = setTimeout(() => { focus = null; targetGoal.set(0, 0, 0.3); zoomGoal = 1; }, 3500);
    },
    update(t, dt) {
      const k = 1 - Math.pow(0.03, dt);
      target.lerp(targetGoal, k); zoom += (zoomGoal - zoom) * k;
      const yaw = Math.PI / 4 * -1 + Math.sin(t * 0.12) * 0.25;
      const d = 14;
      camera.position.set(target.x + Math.sin(yaw) * d, 11, target.z + Math.cos(yaw) * d);
      camera.lookAt(target);
      camera.zoom = zoom; camera.updateProjectionMatrix();
      island.position.y = Math.sin(t * 0.8) * 0.08;
      for (const s of [...Object.values(slots), hallSlot]) {
        if (s.model && s.riseT < 1) {
          s.riseT = Math.min(1, s.riseT + dt * 1.4);
          const e = easeOutBack(s.riseT);
          s.model.scale.set(clamp01(s.riseT * 3) * (0.6 + 0.4 * e), e, clamp01(s.riseT * 3) * (0.6 + 0.4 * e));
        }
        for (const a of s.anims) a(t, dt);
      }
      for (const tr of trees) tr.crown.rotation.z = Math.sin(t * 1.4 + tr.ph) * 0.05;
      pond.material.color.setHSL(0.55, 0.75, 0.7 + Math.sin(t * 2) * 0.03);
      for (const c of clouds) { c.position.x += dt * 0.3; if (c.position.x > 11) c.position.x = -11; }
      for (const vg of villagers) {
        if (vg.t >= 1) {
          vg.wait -= dt;
          vg.v.position.y = 0;
          if (vg.wait <= 0) {
            vg.from.copy(vg.v.position);
            const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 0.8;
            vg.to.set(vg.from.x + Math.sin(a) * r, 0, vg.from.z + Math.cos(a) * r);
            if (vg.to.length() > 3.8) vg.to.multiplyScalar(0.6);
            vg.t = 0; vg.wait = 0.5 + Math.random() * 2.5;
            vg.v.rotation.y = Math.atan2(vg.to.x - vg.from.x, vg.to.z - vg.from.z);
          }
        } else {
          vg.t = Math.min(1, vg.t + dt * 1.2);
          const hopPhase = (vg.t * 4) % 1;
          vg.v.position.lerpVectors(vg.from, vg.to, vg.t);
          vg.v.position.y = Math.sin(hopPhase * Math.PI) * 0.15;
        }
      }
    },
    render() { renderer.render(scene, camera); },
  };
  return view;
}

// ---------- models ----------
function roof(w, hgt, d, color) {
  const geo = new THREE.CylinderGeometry(0, Math.SQRT1_2 * Math.max(w, d), hgt, 4, 1);
  geo.rotateY(Math.PI / 4);
  const m = mesh(geo, mat(color)); m.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  return m;
}
function house(g, { w = 0.9, d = 0.8, hgt = 0.6, wall = '#fff3dc', roofC = '#d9604a', y = 0 } = {}) {
  g.add(mesh(G.box(w, hgt, d), mat(wall), { y: y + hgt / 2 }));
  const r = roof(w * 1.15, hgt * 0.8, d * 1.15, roofC); r.position.y = y + hgt + hgt * 0.4; g.add(r);
  g.add(mesh(G.box(0.18, 0.3, 0.02), mat('#8a5a3b'), { y: y + 0.15, z: d / 2 + 0.01 }));
  for (const sx of [-1, 1]) g.add(mesh(G.box(0.14, 0.14, 0.02), mat('#7cc9f0'), { x: sx * w * 0.3, y: y + hgt * 0.62, z: d / 2 + 0.01 }));
}
function flag(color, x, y, z, anims, h = 0.7) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  g.add(mesh(G.cyl(0.015, 0.015, h, 5), mat('#8a5a3b'), { y: h / 2 }));
  const f = cloth(0.3, 0.18, color, { segX: 5, segY: 2, pinTop: false, pinLeft: true }); f.position.y = h - 0.12; g.add(f);
  const ph = Math.random() * 6;
  anims.push((t) => f.userData.wave(t, 1.6, ph));
  return g;
}
function smoke(x, y, z, group, anims) {
  const puffs = [];
  for (let i = 0; i < 4; i++) { const p = mesh(G.sphere(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }), { shadow: false }); group.add(p); puffs.push(p); }
  anims.push((t) => puffs.forEach((p, i) => { const k = (t * 0.4 + i / 4) % 1; p.position.set(x + Math.sin(k * 6 + i) * 0.05 + k * 0.2, y + k * 0.8, z); p.scale.setScalar(0.6 + k * 1.6); p.material.opacity = 0.7 * (1 - k); }));
}

function hallModel(level) {
  const g = new THREE.Group(); const anims = [];
  if (level === 1) {
    g.add(mesh(G.cyl(0.5, 0.55, 0.45, 10), mat('#f1dcb0'), { y: 0.22 }));
    g.add(mesh(G.cone(0.75, 0.6, 10), mat('#e8c25a'), { y: 0.75 }));
    g.add(mesh(G.box(0.2, 0.3, 0.05), mat('#8a5a3b'), { y: 0.15, z: 0.52 }));
    g.add(flag('#3f6fd1', 0, 1.0, 0, anims, 0.5));
  } else if (level === 2) {
    house(g, { w: 1.2, d: 0.9, hgt: 0.65, roofC: '#c9783a' });
    g.add(mesh(G.box(0.15, 0.4, 0.15), mat('#9c9dab'), { x: 0.4, y: 1.0, z: -0.2 }));
    smoke(0.4, 1.25, -0.2, g, anims);
    g.add(flag('#3f6fd1', -0.55, 0, 0.5, anims, 0.9));
  } else if (level === 3) {
    house(g, { w: 1.4, d: 1.0, hgt: 0.7, roofC: '#4a7fd1' });
    g.add(mesh(G.box(0.4, 1.4, 0.4), mat('#f1e6cf'), { y: 0.7, z: 0.2 }));
    g.add(roof(0.5, 0.4, 0.5, '#4a7fd1')); g.children[g.children.length - 1].position.set(0, 1.6, 0.2);
    const clock = mesh(G.cyl(0.13, 0.13, 0.02, 16), mat('#ffffff'), { y: 1.2, z: 0.41, rx: Math.PI / 2 }); g.add(clock);
    const hand = mesh(G.box(0.02, 0.1, 0.01), mat('#2a2230'), { y: 1.2, z: 0.43 }); g.add(hand);
    anims.push((t) => { hand.rotation.z = -t * 0.5; });
    g.add(flag('#ffd34d', 0, 1.8, 0.2, anims, 0.6));
  } else if (level === 4) {
    house(g, { w: 1.5, d: 1.1, hgt: 0.6, wall: '#f4e3c3', roofC: '#7a4bb8' });
    house(g, { w: 1.1, d: 0.85, hgt: 0.5, wall: '#f4e3c3', roofC: '#7a4bb8', y: 0.6 });
    g.add(mesh(G.cyl(0.18, 0.2, 1.6, 10), mat('#e9dcc2'), { x: 0.75, y: 0.8, z: 0.4 }));
    g.add(mesh(G.cone(0.26, 0.6, 10), mat('#7a4bb8'), { x: 0.75, y: 1.9, z: 0.4 }));
    g.add(flag('#c8312f', 0.75, 2.15, 0.4, anims, 0.5));
    smoke(-0.4, 1.4, -0.2, g, anims);
  } else {
    g.add(mesh(G.box(1.7, 0.9, 1.2), mat('#efe7d6'), { y: 0.45 }));
    g.add(mesh(G.box(1.1, 0.6, 0.8), mat('#efe7d6'), { y: 1.2 }));
    const rr = roof(1.2, 0.5, 0.9, '#c8312f'); rr.position.y = 1.75; g.add(rr);
    for (const [x, z] of [[-0.85, 0.6], [0.85, 0.6], [-0.85, -0.6], [0.85, -0.6]]) {
      g.add(mesh(G.cyl(0.2, 0.22, 1.4, 10), mat('#e3d8c2'), { x, y: 0.7, z }));
      g.add(mesh(G.cone(0.28, 0.5, 10), mat('#3f6fd1'), { x, y: 1.65, z }));
      g.add(flag(x < 0 ? '#ffd34d' : '#c8312f', x, 1.85, z, anims, 0.45));
    }
    g.add(mesh(G.box(0.36, 0.5, 0.05), mat('#8a5a3b'), { y: 0.25, z: 0.61 }));
    g.add(mesh(G.cyl(0.15, 0.15, 0.03, 14), mat(GOLD), { y: 0.75, z: 0.61, rx: Math.PI / 2 }));
  }
  return { group: g, anims };
}

const MODELS = {
  lodge() {
    const g = new THREE.Group(); const anims = [];
    house(g, { w: 0.9, d: 0.7, hgt: 0.5, wall: '#a9713f', roofC: '#6b8f3a' });
    for (let i = 0; i < 3; i++) g.add(mesh(G.cyl(0.07, 0.07, 0.6, 8), mat('#9a6237'), { x: 0.6, y: 0.07 + i * 0.12, z: 0.1 - i * 0.03 + (i === 2 ? 0.07 : 0), rx: Math.PI / 2 }));
    g.add(mesh(G.cyl(0.12, 0.14, 0.18, 10), mat('#8a5a3b'), { x: -0.55, y: 0.09, z: 0.45 }));
    const axe = new THREE.Group(); axe.position.set(-0.55, 0.2, 0.45); g.add(axe);
    axe.add(mesh(G.cyl(0.015, 0.015, 0.3, 5), mat('#6b4a2f'), { y: 0.12, rz: 0.4 }));
    axe.add(mesh(G.box(0.1, 0.08, 0.02), mat('#cfd8e3'), { x: 0.02, y: 0.02 }));
    smoke(0.25, 0.95, -0.15, g, anims);
    return { group: g, anims };
  },
  mageTower() {
    const g = new THREE.Group(); const anims = [];
    g.add(mesh(G.cyl(0.32, 0.4, 1.6, 12), mat('#8f8fe0'), { y: 0.8 }));
    g.add(mesh(G.cyl(0.42, 0.42, 0.1, 12), mat('#ffd34d'), { y: 1.6 }));
    g.add(mesh(G.cone(0.45, 0.9, 12), mat('#4b3fb0'), { y: 2.1 }));
    for (let i = 0; i < 3; i++) g.add(mesh(G.box(0.1, 0.16, 0.02), mat('#fff3a8'), { y: 0.5 + i * 0.4, z: 0.37 - i * 0.02 }));
    const orb = mesh(G.sphere(0.13, 12, 10), new THREE.MeshBasicMaterial({ color: '#8ff3ff' }), { y: 2.75, shadow: false }); g.add(orb);
    const ring = mesh(G.torus(0.25, 0.015, 5, 24), mat('#ffd34d'), { y: 2.75 }); g.add(ring);
    anims.push((t) => { orb.position.y = 2.75 + Math.sin(t * 2) * 0.08; ring.rotation.x = t; ring.rotation.y = t * 0.7; ring.position.y = orb.position.y; });
    return { group: g, anims };
  },
  quarry() {
    const g = new THREE.Group(); const anims = [];
    for (let i = 0; i < 5; i++) g.add(mesh(new THREE.DodecahedronGeometry(0.22 + (i % 2) * 0.08, 0), mat(i % 2 ? '#a9aab8' : '#bfc0cc'), { x: -0.3 + (i % 3) * 0.25, y: 0.15 + Math.floor(i / 3) * 0.25, z: -0.1 + (i % 2) * 0.2 }));
    const crane = new THREE.Group(); crane.position.set(0.45, 0, 0.1); g.add(crane);
    crane.add(mesh(G.box(0.06, 1.1, 0.06), mat('#8a5a3b'), { y: 0.55 }));
    const arm = new THREE.Group(); arm.position.y = 1.05; crane.add(arm);
    arm.add(mesh(G.box(0.8, 0.05, 0.05), mat('#8a5a3b'), { x: -0.3 }));
    const rope = mesh(G.cyl(0.01, 0.01, 0.5, 4), mat('#e8d3a6'), { x: -0.65, y: -0.25 }); arm.add(rope);
    const blk = mesh(G.box(0.18, 0.15, 0.18), mat('#bfc0cc'), { x: -0.65, y: -0.55 }); arm.add(blk);
    anims.push((t) => { arm.rotation.y = Math.sin(t * 0.6) * 0.6; const lift = (Math.sin(t * 1.2) + 1) * 0.12; blk.position.y = -0.55 + lift; rope.scale.y = 1 - lift * 1.6; rope.position.y = -0.25 + lift * 0.4; });
    return { group: g, anims };
  },
  heraldGate() {
    const g = new THREE.Group(); const anims = [];
    for (const sx of [-1, 1]) {
      g.add(mesh(G.cyl(0.22, 0.25, 1.2, 10), mat('#e3d8c2'), { x: sx * 0.55, y: 0.6 }));
      g.add(mesh(G.cone(0.3, 0.45, 10), mat('#3f6fd1'), { x: sx * 0.55, y: 1.42 }));
      g.add(flag(sx < 0 ? '#3f6fd1' : '#c8312f', sx * 0.55, 1.6, 0, anims, 0.45));
    }
    g.add(mesh(G.torus(0.42, 0.1, 6, 16, Math.PI), mat('#e3d8c2'), { y: 0.8 }));
    g.add(mesh(G.box(1.3, 0.14, 0.24), mat('#e3d8c2'), { y: 1.2 }));
    for (const sx of [-1, 1]) {
      const tr = new THREE.Group(); tr.position.set(sx * 0.3, 1.3, 0.1); tr.rotation.z = sx * -0.8; g.add(tr);
      tr.add(mesh(G.cyl(0.015, 0.015, 0.35, 5), mat(GOLD), { y: 0.17 }));
      tr.add(mesh(G.cone(0.06, 0.12, 10), mat(GOLD), { y: 0.38, rx: Math.PI }));
      anims.push((t) => { tr.scale.setScalar(1 + Math.max(0, Math.sin(t * 3 + sx)) * 0.08); });
    }
    return { group: g, anims };
  },
  roseBower() {
    const g = new THREE.Group(); const anims = [];
    g.add(mesh(G.torus(0.45, 0.05, 6, 16, Math.PI), mat('#3f9b4a'), { y: 0.45 }));
    for (const sx of [-1, 1]) g.add(mesh(G.cyl(0.05, 0.05, 0.45, 6), mat('#3f9b4a'), { x: sx * 0.45, y: 0.22 }));
    const roses = [];
    for (let i = 0; i < 10; i++) { const a = (i / 9) * Math.PI; const r = mesh(G.sphere(0.06, 8, 6), mat(i % 2 ? '#ff5f8f' : '#ffd1e0'), { x: Math.cos(a) * 0.45, y: 0.45 + Math.sin(a) * 0.45, z: 0.05 }); g.add(r); roses.push(r); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.add(mesh(G.sphere(0.16, 8, 6), mat('#4faa55'), { x: Math.sin(a) * 0.62, y: 0.1, z: Math.cos(a) * 0.62 - 0.1 })); }
    g.add(mesh(G.cyl(0.25, 0.28, 0.16, 14), mat('#d8d4e8'), { y: 0.08, z: -0.15 }));
    const water = mesh(G.sphere(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#9fe3ff' }), { y: 0.3, z: -0.15, shadow: false }); g.add(water);
    anims.push((t) => { water.position.y = 0.25 + Math.abs(Math.sin(t * 3)) * 0.15; roses.forEach((r, i) => r.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.1)); });
    return { group: g, anims };
  },
  market() {
    const g = new THREE.Group(); const anims = [];
    const cols = [['#ff5d6c', '#fff3dc'], ['#3f6fd1', '#fff3dc'], ['#ffd34d', '#fff3dc']];
    cols.forEach(([a, b], i) => {
      const st = new THREE.Group(); st.position.set(-0.45 + i * 0.45, 0, (i % 2) * 0.3 - 0.1); g.add(st);
      st.add(mesh(G.box(0.38, 0.25, 0.3), mat('#b07a4a'), { y: 0.13 }));
      for (const sx of [-1, 1]) st.add(mesh(G.cyl(0.015, 0.015, 0.55, 4), mat('#8a5a3b'), { x: sx * 0.17, y: 0.28, z: 0.13 }));
      for (let j = 0; j < 4; j++) st.add(mesh(G.box(0.1, 0.04, 0.36), mat(j % 2 ? a : b), { x: -0.15 + j * 0.1, y: 0.56, rx: 0.25 }));
      st.add(mesh(G.sphere(0.05, 6, 5), mat(['#ff7a3d', '#7ad07a', '#c77ae0'][i]), { y: 0.3, x: 0.05 }));
    });
    g.add(mesh(G.cyl(0.05, 0.08, 0.9, 6), mat('#e3d8c2'), { y: 0.45, z: -0.45 }));
    g.add(mesh(G.box(0.3, 0.06, 0.06), mat('#e3d8c2'), { y: 0.8, z: -0.45 }));
    return { group: g, anims };
  },
  roundTable() {
    const g = new THREE.Group(); const anims = [];
    g.add(mesh(G.cyl(0.65, 0.68, 0.7, 18), mat('#efe2c8'), { y: 0.35 }));
    g.add(mesh(new THREE.SphereGeometry(0.66, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c8312f'), { y: 0.7, s: [1, 0.7, 1] }));
    g.add(mesh(G.sphere(0.08, 8, 6), mat(GOLD), { y: 1.18 }));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.add(mesh(G.box(0.12, 0.3, 0.02), mat(i % 2 ? '#3f6fd1' : '#ffd34d'), { x: Math.sin(a) * 0.67, y: 0.4, z: Math.cos(a) * 0.67, ry: a })); }
    g.add(flag('#ffd34d', 0, 1.2, 0, anims, 0.5));
    return { group: g, anims };
  },
  castle() {
    const g = new THREE.Group(); const anims = [];
    g.add(mesh(G.box(1.3, 0.7, 1.3), mat('#e9e2d4'), { y: 0.35 }));
    g.add(mesh(G.box(0.7, 1.4, 0.7), mat('#efe7d6'), { y: 0.7 }));
    const k = roof(0.8, 0.5, 0.8, '#3f6fd1'); k.position.y = 1.65; g.add(k);
    g.add(flag('#c8312f', 0, 1.85, 0, anims, 0.55));
    for (const [x, z] of [[-0.65, -0.65], [0.65, -0.65], [-0.65, 0.65], [0.65, 0.65]]) {
      g.add(mesh(G.cyl(0.2, 0.22, 1.05, 10), mat('#e3d8c2'), { x, y: 0.52, z }));
      g.add(mesh(G.cone(0.27, 0.45, 10), mat('#c8312f'), { x, y: 1.27, z }));
    }
    g.add(mesh(G.box(0.3, 0.4, 0.04), mat('#8a5a3b'), { y: 0.2, z: 0.66 }));
    return { group: g, anims };
  },
};
