// Procedural chibi heroes built from primitives, with lots of little idle animations.
import * as THREE from 'three';
import { mat, mesh, G, cloth, spring } from './kit.js';

const BLACK = '#2a2230';
const WHITE = '#ffffff';
const GOLD = '#ffd34d';

export function buildHero(look) {
  const L = { main: '#ccc', trim: '#36c', cape: '#36c', skin: '#ffd9b8', ...look };
  const root = new THREE.Group();          // sits at the feet; positioned/rotated by the scene
  root.rotation.order = 'YXZ';             // yaw first so pitch (tumbles) happen in the hero's own frame
  const squash = new THREE.Group();        // scaled for squash & stretch (pivot at feet)
  const flip = new THREE.Group();          // rotated for the mid-air somersault (pivot at belly)
  const body = new THREE.Group();
  root.add(squash); squash.add(flip); flip.add(body);
  flip.position.y = 0.45; body.position.y = -0.45;

  // ---- torso & legs
  const legs = [];
  if (L.body === 'armor') {
    for (const sx of [-1, 1]) {
      const leg = mesh(G.capsule(0.075, 0.1), mat(L.main), { x: sx * 0.1, y: 0.13 });
      body.add(leg); legs.push(leg);
    }
    body.add(mesh(G.capsule(0.23, 0.16), mat(L.main), { y: 0.42 }));
    body.add(mesh(G.cyl(0.215, 0.235, 0.26, 20), mat(L.trim), { y: 0.38, s: [1.04, 1, 1.04] }));
    body.add(mesh(G.torus(0.235, 0.03, 6, 22), mat(GOLD), { y: 0.27, rx: Math.PI / 2 }));
    if (L.emblem) body.add(mesh(G.cyl(0.07, 0.07, 0.02, 12), mat(L.emblem), { y: 0.42, z: 0.235, rx: Math.PI / 2 }));
  } else if (L.body === 'robe') {
    body.add(mesh(G.cyl(0.17, 0.32, 0.55, 20), mat(L.main), { y: 0.3 }));
    body.add(mesh(G.torus(0.2, 0.03, 6, 20), mat(L.trim), { y: 0.42, rx: Math.PI / 2 }));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1 + 0.3;
      body.add(mesh(G.sphere(0.022, 6, 5), mat(L.trim), { x: Math.sin(a) * 0.27, y: 0.12 + (i % 3) * 0.11, z: Math.cos(a) * 0.27, shadow: false }));
    }
  } else { // dress
    body.add(mesh(G.cyl(0.15, 0.36, 0.42, 22), mat(L.main), { y: 0.21 }));
    body.add(mesh(G.torus(0.355, 0.03, 6, 24), mat(L.trim), { y: 0.02, rx: Math.PI / 2 }));
    body.add(mesh(G.sphere(0.19, 16, 12), mat(L.main), { y: 0.47, s: [1, 0.9, 0.9] }));
    body.add(mesh(G.torus(0.16, 0.025, 6, 20), mat(L.trim), { y: 0.42, rx: Math.PI / 2 }));
  }

  // ---- head
  const head = new THREE.Group();
  head.position.y = 0.82;
  body.add(head);
  head.add(mesh(G.sphere(0.27, 20, 16), mat(L.skin)));
  const eyes = [];
  for (const sx of [-1, 1]) {
    const eye = mesh(G.sphere(0.042, 10, 8), mat(BLACK), { x: sx * 0.1, y: -0.02, z: 0.245, s: [1, 1.3, 0.6], shadow: false });
    eye.add(mesh(G.sphere(0.014, 6, 5), new THREE.MeshBasicMaterial({ color: WHITE }), { x: 0.012, y: 0.015, z: 0.03, shadow: false }));
    head.add(eye); eyes.push(eye);
    head.add(mesh(G.sphere(0.05, 10, 8), mat('#ff9fae'), { x: sx * 0.17, y: -0.07, z: 0.205, s: [1, 0.6, 0.4], shadow: false }));
  }
  if (!L.beard) head.add(mesh(G.torus(0.035, 0.012, 5, 10, Math.PI), mat(BLACK), { y: -0.09, z: 0.255, rz: Math.PI, shadow: false }));

  // hair
  if (L.hair) {
    head.add(mesh(G.sphere(0.29, 18, 14), mat(L.hair), { y: 0.04, z: -0.05, s: [1.02, 1, 1] }));
    head.add(mesh(G.sphere(0.12, 10, 8), mat(L.hair), { x: -0.27, y: -0.12, z: -0.05 }));
    head.add(mesh(G.sphere(0.12, 10, 8), mat(L.hair), { x: 0.27, y: -0.12, z: -0.05 }));
    head.add(mesh(G.box(0.4, 0.08, 0.15), mat(L.hair), { y: 0.2, z: 0.16, rx: -0.4 }));
  }
  if (L.beard) {
    head.add(mesh(G.cone(0.2, 0.36, 14), mat('#f4f1ec'), { y: -0.24, z: 0.12, rx: Math.PI + 0.25 }));
    head.add(mesh(G.sphere(0.06, 8, 6), mat('#f4f1ec'), { x: -0.06, y: -0.08, z: 0.24, s: [1.4, 0.6, 0.6] }));
    head.add(mesh(G.sphere(0.06, 8, 6), mat('#f4f1ec'), { x: 0.06, y: -0.08, z: 0.24, s: [1.4, 0.6, 0.6] }));
  }

  // headgear
  const plume = new THREE.Group();
  let hatTip = null;
  if (L.head === 'helmet') {
    const helm = new THREE.SphereGeometry(0.295, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    head.add(mesh(helm, mat(L.main), { y: 0.07 }));
    head.add(mesh(G.torus(0.29, 0.03, 6, 24), mat(GOLD), { y: 0.075, rx: Math.PI / 2 }));
    head.add(mesh(G.box(0.04, 0.09, 0.04), mat(L.main), { y: 0.05, z: 0.285 })); // nasal guard
    plume.position.set(0, 0.34, -0.02);
    const pc = L.plume || '#ff5d6c';
    plume.add(mesh(G.sphere(0.07, 10, 8), mat(pc), { y: 0.03 }));
    plume.add(mesh(G.sphere(0.075, 10, 8), mat(pc), { y: 0.1, z: -0.06 }));
    plume.add(mesh(G.sphere(0.07, 10, 8), mat(pc), { y: 0.14, z: -0.15 }));
    plume.add(mesh(G.sphere(0.06, 10, 8), mat(pc), { y: 0.12, z: -0.24 }));
    head.add(plume);
  } else if (L.head === 'wizard' || L.head === 'witch') {
    const hc = L.head === 'witch' ? '#3a2d4a' : L.main;
    head.add(mesh(G.cyl(0.42, 0.42, 0.03, 24), mat(hc), { y: 0.14 }));
    plume.position.y = 0.14;
    const cone = mesh(G.cone(0.27, 0.42, 18), mat(hc), { y: 0.21 });
    plume.add(cone);
    hatTip = new THREE.Group(); hatTip.position.y = 0.4;
    hatTip.add(mesh(G.cone(0.11, 0.24, 12), mat(hc), { y: 0.06, z: -0.05, rx: -0.6 }));
    plume.add(hatTip);
    if (L.head === 'wizard') {
      plume.add(mesh(G.torus(0.25, 0.025, 6, 20), mat(L.trim), { y: 0.03, rx: Math.PI / 2 }));
      plume.add(mesh(G.octa ? G.octa(0.05) : new THREE.OctahedronGeometry(0.05), mat(GOLD), { y: 0.22, z: 0.16 }));
    }
    head.add(plume);
  } else if (L.head === 'crown') {
    const crown = new THREE.Group(); crown.position.y = 0.22;
    crown.add(mesh(G.cyl(0.2, 0.19, 0.1, 20, true), mat(GOLD)));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      crown.add(mesh(G.cone(0.045, 0.12, 6), mat(GOLD), { x: Math.sin(a) * 0.19, y: 0.1, z: Math.cos(a) * 0.19 }));
      crown.add(mesh(G.sphere(0.025, 6, 5), mat(i % 2 ? '#ff4d6d' : '#4dc3ff'), { x: Math.sin(a) * 0.2, y: 0.0, z: Math.cos(a) * 0.2, shadow: false }));
    }
    plume.add(crown); head.add(plume);
  } else if (L.head === 'tiara') {
    plume.position.set(0, 0.2, 0.08);
    plume.add(mesh(G.torus(0.2, 0.025, 6, 20, Math.PI), mat(GOLD), { rx: -0.35 }));
    plume.add(mesh(new THREE.OctahedronGeometry(0.06), mat('#ff5fa2'), { y: 0.21, z: 0.07 }));
    head.add(plume);
  }
  let halo = null;
  if (L.halo) { halo = mesh(G.torus(0.2, 0.025, 6, 24), mat(GOLD), { y: 0.48, rx: Math.PI / 2 }); head.add(halo); }

  // ---- arms (right = weapon at -x, left = offhand at +x; model faces +z)
  const armR = new THREE.Group(); armR.position.set(-0.25, 0.56, 0); body.add(armR);
  const armL = new THREE.Group(); armL.position.set(0.25, 0.56, 0); body.add(armL);
  const sleeve = L.body === 'armor' ? L.main : L.main;
  armR.add(mesh(G.capsule(0.06, 0.14), mat(sleeve), { y: -0.12, rz: -0.2 }));
  armR.add(mesh(G.sphere(0.065, 10, 8), mat(L.skin), { x: -0.04, y: -0.24 }));
  armL.add(mesh(G.capsule(0.06, 0.14), mat(sleeve), { y: -0.12, rz: 0.2 }));
  armL.add(mesh(G.sphere(0.065, 10, 8), mat(L.skin), { x: 0.04, y: -0.24 }));

  // weapon
  const weapon = new THREE.Group(); weapon.position.set(-0.04, -0.24, 0.02); armR.add(weapon);
  let pennant = null, orb = null;
  if (L.weapon === 'lance') {
    const lance = new THREE.Group(); lance.rotation.x = 1.05; weapon.add(lance);
    lance.add(mesh(G.cyl(0.03, 0.03, 0.3, 8), mat('#8a5a3b'), { y: -0.05 }));
    lance.add(mesh(G.cone(0.1, 0.14, 14), mat(L.main), { y: 0.12 }));
    lance.add(mesh(G.cone(0.065, 0.95, 14), mat('#f4f4f8'), { y: 0.66 }));
    for (let i = 0; i < 4; i++) lance.add(mesh(G.torus(0.05 - i * 0.009, 0.012, 5, 14), mat(L.trim), { y: 0.3 + i * 0.16, rx: Math.PI / 2, shadow: false }));
    pennant = cloth(0.3, 0.14, L.pennant || L.trim, { segX: 6, segY: 2, pinTop: false, pinLeft: true });
    pennant.position.set(0, 0.82, 0); pennant.rotation.set(0, 0, -Math.PI / 2);
    lance.add(pennant);
  } else if (L.weapon === 'staff' || L.weapon === 'pole') {
    const len = L.weapon === 'pole' ? 1.5 : 1.0;
    weapon.add(mesh(G.cyl(0.025, 0.03, len, 8), mat('#8a5a3b'), { y: len * 0.32 }));
    if (L.weapon === 'staff') {
      orb = mesh(G.sphere(0.085, 14, 10), new THREE.MeshBasicMaterial({ color: L.orb || '#8ff3ff' }), { y: len * 0.82 + 0.06, shadow: false });
      weapon.add(orb);
      weapon.add(mesh(G.torus(0.07, 0.015, 5, 14), mat(GOLD), { y: len * 0.82, rx: Math.PI / 2 }));
    }
  } else if (L.weapon === 'wand') {
    weapon.rotation.x = 0.5;
    weapon.add(mesh(G.cyl(0.018, 0.02, 0.38, 8), mat('#ffffff'), { y: 0.14 }));
    const star = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.045 : 0.1, a = (i / 10) * Math.PI * 2;
      if (i === 0) star.moveTo(Math.sin(a) * r, Math.cos(a) * r); else star.lineTo(Math.sin(a) * r, Math.cos(a) * r);
    }
    orb = mesh(new THREE.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: false }), mat(L.orb || GOLD), { y: 0.38, z: -0.015 });
    weapon.add(orb);
  } else if (L.weapon === 'sword') {
    weapon.rotation.x = 0.25;
    weapon.add(mesh(G.cyl(0.025, 0.025, 0.14, 8), mat('#6b4a2f'), { y: 0.0 }));
    weapon.add(mesh(G.box(0.24, 0.04, 0.05), mat(GOLD), { y: 0.08 }));
    weapon.add(mesh(G.box(0.07, 0.6, 0.025), mat('#eef3ff', { emissive: '#223355' }), { y: 0.4 }));
    weapon.add(mesh(G.cone(0.05, 0.1, 4), mat('#eef3ff'), { y: 0.75, ry: Math.PI / 4, s: [1, 1, 0.35] }));
    weapon.add(mesh(G.sphere(0.035, 8, 6), mat(GOLD), { y: -0.08 }));
  }

  // offhand
  if (L.offhand === 'shield') {
    const sh = new THREE.Group(); sh.position.set(0.1, -0.2, 0.05); sh.rotation.z = -Math.PI / 2; armL.add(sh);
    sh.add(mesh(G.cyl(0.2, 0.2, 0.04, 22), mat(L.shield || L.trim)));
    sh.add(mesh(G.torus(0.2, 0.025, 6, 24), mat(GOLD), { rx: Math.PI / 2 }));
    sh.add(mesh(G.box(0.05, 0.02, 0.24), mat(L.emblem || GOLD), { y: -0.025 }));
    sh.add(mesh(G.box(0.24, 0.02, 0.05), mat(L.emblem || GOLD), { y: -0.025 }));
  } else if (L.offhand === 'book') {
    armL.add(mesh(G.box(0.2, 0.06, 0.15), mat('#8b3a3a'), { x: 0.06, y: -0.25, z: 0.08, rz: 0.3 }));
    armL.add(mesh(G.box(0.18, 0.05, 0.14), mat('#fff6dc'), { x: 0.065, y: -0.245, z: 0.08, rz: 0.3 }));
  } else if (L.offhand === 'rose') {
    armL.add(mesh(G.cyl(0.01, 0.01, 0.18, 5), mat('#3f9b4a'), { x: 0.05, y: -0.18, z: 0.06 }));
    armL.add(mesh(G.sphere(0.05, 10, 8), mat('#ff3d6e'), { x: 0.05, y: -0.08, z: 0.06 }));
  }

  // cape
  const cape = cloth(0.42, 0.5, L.cape, { segX: 5, segY: 6 });
  cape.position.set(0, 0.64, -0.2); cape.rotation.x = 0.12;
  body.add(cape);
  if (L.ermine) {
    body.add(mesh(G.torus(0.2, 0.05, 6, 20), mat('#ffffff'), { y: 0.64, rx: Math.PI / 2 }));
    for (let i = 0; i < 5; i++) body.add(mesh(G.sphere(0.018, 5, 4), mat(BLACK), { x: Math.sin(i * 1.26) * 0.23, y: 0.66, z: Math.cos(i * 1.26) * 0.23, shadow: false }));
  }

  // ---- animation state
  const st = { blinkT: 2 + Math.random() * 2, land: spring(260, 14), lookYaw: 0 };
  root.userData.hero = true;

  /**
   * s: { t, dt, charge 0..1, air 0..1|-1, flip bool, lookYaw (radians wanted for head), wind, reduced, celebrate 0..1 }
   */
  function update(s) {
    const { t, dt } = s;
    const charge = s.charge || 0;
    const air = s.air ?? -1;
    const reduced = !!s.reduced;
    const wind = s.wind ?? 1;

    // landing squash spring
    const ls = st.land.step(Math.min(dt, 1 / 30));
    let sy = 1, sxz = 1;
    if (air >= 0) {
      const stretch = Math.sin(Math.min(1, air) * Math.PI) * 0.12;
      sy = 1 + stretch; sxz = 1 - stretch * 0.5;
    } else {
      const breathe = Math.sin(t * 2.4) * 0.018;
      sy = 1 - charge * 0.3 + breathe + ls; sxz = 1 + charge * 0.15 - breathe * 0.5 - ls * 0.6;
    }
    squash.scale.set(sxz, sy, sxz);
    flip.rotation.x = air >= 0 && s.flip && !reduced ? easeFlip(air) * Math.PI * 2 : 0;
    flip.rotation.z = charge > 0 ? Math.sin(t * 40) * 0.015 * charge : 0;   // nervous wobble
    body.rotation.x = -charge * 0.18;

    // arms
    const swing = Math.sin(t * 2.4);
    if (air >= 0) {
      armR.rotation.set(-0.6, 0, -0.5); armL.rotation.set(-0.3, 0, 0.9);
    } else {
      armR.rotation.set(-0.15 + swing * 0.06 + charge * 0.5, 0, -0.1 - charge * 0.25);
      armL.rotation.set(swing * -0.08 - charge * 0.3, 0, 0.12 + charge * 0.3 + (s.celebrate || 0) * 1.2);
    }
    weapon.rotation.z = Math.sin(t * 1.7) * 0.04;
    legs.forEach((leg, i) => { leg.position.y = 0.13 + (air >= 0 ? 0.04 * (i ? 1 : -1) : 0); });

    // head: glance toward the camera, bob
    st.lookYaw += ((s.lookYaw || 0) - st.lookYaw) * Math.min(1, dt * 4);
    head.rotation.y = st.lookYaw + Math.sin(t * 0.7) * 0.08;
    head.rotation.z = Math.sin(t * 1.3) * 0.04;
    head.position.y = 0.82 + Math.sin(t * 2.4 + 0.5) * 0.008;

    // blink
    st.blinkT -= dt;
    const blink = st.blinkT < 0.12 && st.blinkT > 0 ? 0.15 : 1;
    if (st.blinkT < 0) st.blinkT = 2 + Math.random() * 3;
    eyes.forEach((e) => { e.scale.y = 1.3 * blink; });

    // plume / hat sway (lags behind motion)
    const lag = air >= 0 ? -0.5 : charge * 0.4;
    plume.rotation.x = lag + Math.sin(t * 3.1) * 0.08 * wind;
    plume.rotation.z = Math.sin(t * 2.3) * 0.1 * wind;
    if (hatTip) hatTip.rotation.x = Math.sin(t * 2.6) * 0.25 * wind;
    if (halo) halo.position.y = 0.48 + Math.sin(t * 2) * 0.02;

    // cloth
    cape.userData.wave(t, (air >= 0 ? 2.2 : 1) * wind);
    cape.rotation.x = 0.12 + (air >= 0 ? 0.5 : charge * 0.25) + Math.sin(t * 1.9) * 0.04 * wind;
    if (pennant) pennant.userData.wave(t * 1.4, 1.6 * wind);
    if (orb) {
      const p = 1 + Math.sin(t * 4) * 0.08;
      orb.scale.setScalar(p);
      if (L.weapon === 'wand') orb.rotation.y = t * 2;
    }
  }

  return {
    root, update, look: L,
    landBump(amount = 0.22) { st.land.x = -amount; st.land.v = 0; },
  };
}

function easeFlip(a) { return a < 0.15 ? 0 : a > 0.85 ? 1 : (a - 0.15) / 0.7; }
