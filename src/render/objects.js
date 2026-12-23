import * as THREE from 'three';
import { SCENE } from '../config.js';
import { Kit, lathe, drum, ring, disc, dome, squircle, box, cyl, cone, blob, shade, mix } from './kit.js';

// Platform objects. Unit footprint radius 1, landing surface at y = 0, body reaching
// below the hazard surface. Each builder returns surface roughness for its material.
// The centre detail of every object sits within 0.2 of the centre: that is the perfect zone.

const B = SCENE.hazardY - 0.4;
const IRON = '#3B3A3A';
const TIMBER = '#6B4A2F';
const SQ = { half: 0.965, corner: 0.8 };

function courses(k, color, r, yFrom, yTo, step, h = 0.025) {
  for (let y = yFrom; y > yTo; y -= step) k.add(ring(r - 0.005, r + 0.012, y, h, 28), color, { vary: 0.02 });
}

function radialStrips(k, color, count, rIn, rOut, y, w = 0.035, phase = 0) {
  for (let i = 0; i < count; i++) {
    const a = phase + (i / count) * Math.PI * 2;
    const len = rOut - rIn;
    const m = (rIn + rOut) / 2;
    k.add(box(len, 0.012, w), color, { x: Math.cos(a) * m, z: -Math.sin(a) * m, y: y + 0.006, ry: a });
  }
}

function sqStrip(k, color, along, offset, y, w = 0.035, len = 1.7) {
  if (along === 'x') k.add(box(len, 0.012, w), color, { z: offset, y: y + 0.006 });
  else k.add(box(w, 0.012, len), color, { x: offset, y: y + 0.006 });
}

const BUILDERS = {
  // 1 Village
  hayDrum(k, P) {
    k.add(drum(1, -0.08, B, 0.09), P.side, { vary: 0.05 });
    k.add(drum(0.995, 0.0, -0.08, 0.06), P.top, { vary: 0.05 });
    k.add(ring(0.34, 0.4, 0, 0.008), shade(P.top, 0.88));
    k.add(ring(0.64, 0.7, 0, 0.008), shade(P.top, 0.88));
    for (const y of [-0.3, -0.9]) k.add(ring(0.99, 1.02, y, 0.05), '#5A4630');
    k.add(disc(0.15, 0, 0.03), '#5A4630');
    return 0.95;
  },
  barrier(k, P) {
    k.add(squircle(SQ.half, SQ.corner, 0, -0.24), P.top, { vary: 0.03 });
    k.add(squircle(SQ.half - 0.01, SQ.corner, -0.24, -0.42), P.accent, { vary: 0.02 });
    k.add(squircle(0.78, 0.6, -0.42, B), P.side, { vary: 0.04 });
    sqStrip(k, shade(P.top, 0.8), 'x', -0.33, 0, 0.03, 1.62);
    sqStrip(k, shade(P.top, 0.8), 'x', 0.33, 0, 0.03, 1.62);
    k.add(disc(0.15, 0, 0.02), IRON);
    return 0.85;
  },
  shieldStand(k, P) {
    k.add(drum(0.86, -0.12, B, 0.05), P.side);
    for (let q = 0; q < 4; q++) {
      const seg = new THREE.CylinderGeometry(1, 1, 0.12, 7, 1, false, (q * Math.PI) / 2, Math.PI / 2);
      k.add(seg, q % 2 ? shade(P.top, 0.86) : P.top, { y: -0.06, vary: 0.015 });
    }
    k.add(ring(0.93, 1.0, 0, 0.02), '#7C8288');
    k.add(dome(0.18, 0, 0.5), '#7C8288');
    return 0.6;
  },
  // 2 River
  millstone(k, P) {
    k.add(drum(1, 0, -0.38, 0.08), P.top, { vary: 0.03 });
    k.add(drum(0.72, -0.38, B, 0.04), P.side);
    for (const y of [-0.6, -1.1]) k.add(ring(0.71, 0.75, y, 0.06), IRON);
    radialStrips(k, shade(P.top, 0.78), 8, 0.3, 0.92, 0, 0.04, 0.2);
    k.add(ring(0.14, 0.2, 0, 0.02), shade(P.top, 0.7));
    k.add(disc(0.14, -0.005, 0.005), '#2C2622');
    return 0.92;
  },
  logRound(k, P) {
    k.add(drum(1, 0, B, 0.04, 22), P.side, { vary: 0.07 });
    k.add(drum(0.98, 0.01, -0.02, 0.02), P.top);
    for (const r of [0.32, 0.56, 0.8]) k.add(ring(r - 0.02, r + 0.01, 0.01, 0.006), shade(P.top, 0.84));
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      k.add(box(0.06, 1.2, 0.08), shade(P.side, 0.75), { x: Math.cos(a) * 1.0, z: -Math.sin(a) * 1.0, y: -0.8, ry: a });
    }
    k.add(disc(0.11, 0.01, 0.012), shade(P.top, 0.72));
    return 0.88;
  },
  wheelHub(k, P) {
    k.add(drum(1, 0, -0.3, 0.07), P.top);
    k.add(drum(0.82, -0.3, B, 0.04), P.side);
    k.add(ring(0.82, 0.86, -0.4, 0.12), IRON);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.add(box(0.5, 0.14, 0.16), shade(P.side, 0.9), { x: Math.cos(a) * 1.0, z: -Math.sin(a) * 1.0, y: -0.75, ry: a });
    }
    k.add(ring(0.88, 0.98, 0, 0.015), shade(P.top, 0.82));
    k.add(dome(0.19, 0, 0.4), IRON);
    return 0.8;
  },
  // 3 Fields
  barrel(k, P) {
    k.add(lathe([[0, -1.0], [0.95, -1.0], [1.03, -0.85], [1.04, -0.55], [1.02, -0.25], [0.97, -0.02], [0.94, 0], [0, 0]], 26), P.side, { vary: 0.05 });
    k.add(disc(0.92, -0.01, 0.012), P.top);
    for (const y of [-0.12, -0.38, -0.78]) k.add(ring(0.98, 1.05, y, 0.05), IRON);
    k.add(drum(0.8, -1.0, B, 0.05, 12), '#5E5650');
    k.add(disc(0.13, 0, 0.02), shade(P.accent, 0.7));
    return 0.82;
  },
  kilnRoundel(k, P) {
    k.add(drum(1, -0.06, B, 0.05), '#A4563A', { vary: 0.06 });
    courses(k, '#8A4630', 1.0, -0.3, -1.3, 0.26, 0.02);
    k.add(drum(0.97, 0, -0.06, 0.02), P.top);
    for (let z = -0.6; z <= 0.61; z += 0.3) {
      const half = Math.sqrt(1 - z * z) * 0.92;
      k.add(box(half * 2, 0.012, 0.03), shade(P.top, 0.8), { z, y: 0.006 });
    }
    k.add(ring(0.13, 0.19, 0, 0.02), P.accent);
    k.add(disc(0.13, 0, 0.005), '#3A2F26');
    return 0.9;
  },
  crates(k, P) {
    k.add(squircle(SQ.half, SQ.corner, -0.05, -0.7), P.side, { vary: 0.05 });
    k.add(squircle(SQ.half - 0.02, SQ.corner, 0.0, -0.05), P.top);
    k.add(squircle(0.92, 0.72, -0.7, B), shade(P.side, 0.9), { ry: 0.14 });
    k.add(box(1.9, 0.014, 0.08), shade(P.top, 0.82), { y: 0.007, ry: Math.PI / 4, sx: 0.88 });
    k.add(box(1.9, 0.014, 0.08), shade(P.top, 0.82), { y: 0.007, ry: -Math.PI / 4, sx: 0.88 });
    k.add(box(0.26, 0.022, 0.26), '#6A6A66', { y: 0.01, ry: Math.PI / 4 });
    return 0.9;
  },
  // 4 Ramparts
  crenDrum(k, P) {
    k.add(drum(1, -0.04, B, 0.04), P.side, { vary: 0.05 });
    courses(k, shade(P.side, 0.85), 1.0, -0.35, -1.3, 0.32, 0.02);
    k.add(drum(0.995, 0, -0.04, 0.02), P.top);
    radialStrips(k, shade(P.top, 0.84), 6, 0.24, 0.84, 0, 0.025);
    k.add(ring(0.6, 0.63, 0, 0.004), shade(P.top, 0.84));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      k.add(box(0.12, 0.13, 0.3), shade(P.side, 1.08), { x: Math.cos(a) * 0.93, z: -Math.sin(a) * 0.93, y: 0.06, ry: a });
    }
    k.add(disc(0.17, 0, 0.025), shade(P.top, 1.12));
    return 0.95;
  },
  wallSlab(k, P) {
    k.add(squircle(SQ.half, SQ.corner, -0.05, B), P.side, { vary: 0.05 });
    k.add(squircle(SQ.half - 0.015, SQ.corner, 0, -0.05), P.top);
    sqStrip(k, shade(P.top, 0.82), 'x', -0.45, 0, 0.025, 1.7);
    sqStrip(k, shade(P.top, 0.82), 'x', 0.45, 0, 0.025, 1.7);
    sqStrip(k, shade(P.top, 0.82), 'z', 0.0, 0, 0.025, 0.86);
    k.add(ring(0.12, 0.17, 0, 0.025, 16), IRON);
    return 0.97;
  },
  postern(k, P) {
    k.add(drum(1, -0.05, B, 0.06), P.side, { vary: 0.05 });
    k.add(drum(0.995, 0, -0.05, 0.03), P.top);
    k.add(drum(0.62, 0.006, -0.02, 0.01), shade(P.top, 0.86));
    for (let x = -0.4; x <= 0.41; x += 0.2) k.add(box(0.012, 0.012, Math.sqrt(0.62 * 0.62 - x * x) * 1.9), shade(P.top, 0.7), { x, y: 0.012 });
    k.add(disc(0.15, 0.006, 0.02), IRON);
    return 0.93;
  },
  // 5 Forest
  mossStump(k, P) {
    k.add(lathe([[0, B], [1.34, B], [1.2, -1.2], [1.03, -0.8], [0.99, -0.4], [1.0, -0.12], [0, -0.12]], 20), P.side, { vary: 0.08 });
    k.add(drum(1.0, 0, -0.16, 0.07, 24), P.top, { vary: 0.03 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.2;
      k.add(blob(0.13, 1), shade(P.top, 0.9), { x: Math.cos(a) * 0.92, z: -Math.sin(a) * 0.92, y: -0.2 - (i % 3) * 0.05, sy: 1.5 });
    }
    k.add(disc(0.16, 0, 0.02), shade(P.side, 1.25));
    return 1;
  },
  toadstool(k, P) {
    k.add(lathe([[0, -0.5], [0.98, -0.5], [1.05, -0.36], [1.0, -0.1], [0.92, 0], [0, 0]], 26), P.accent, { vary: 0.03 });
    k.add(lathe([[0, B], [0.5, B], [0.42, -1.0], [0.5, -0.5], [0, -0.5]], 16), '#EADFC4', { vary: 0.03 });
    k.add(disc(0.86, -0.004, 0.006, 24), '#F0DDB4');
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      k.add(blob(0.11, 1), '#F7EEDC', { x: Math.cos(a) * 1.0, z: -Math.sin(a) * 1.0, y: -0.24, sy: 0.8 });
    }
    k.add(disc(0.16, 0, 0.018), P.accent);
    return 0.8;
  },
  fallenTrunk(k, P) {
    k.add(drum(1.0, -0.02, B, 0.05, 18), P.side, { vary: 0.09 });
    k.add(disc(0.95, -0.008, 0.01, 24), '#D9B981');
    for (const r of [0.36, 0.6, 0.82]) k.add(ring(r, r + 0.03, 0, 0.006), '#B98F58');
    k.add(blob(0.26, 1), P.top, { x: 0.86, z: 0.42, y: -0.18, sy: 0.7 });
    k.add(blob(0.2, 1), P.top, { x: 0.5, z: 0.84, y: -0.3, sy: 0.9 });
    k.add(disc(0.15, 0, 0.02), '#8A5F37');
    return 0.95;
  },
  // 6 Marsh
  reedPallet(k, P) {
    k.add(squircle(SQ.half, SQ.corner, 0, -0.3), P.top, { vary: 0.06 });
    k.add(squircle(0.75, 0.55, -0.3, B), P.side);
    for (let z = -0.75; z <= 0.76; z += 0.125) {
      const half = Math.min(0.9, Math.sqrt(Math.max(0, 1 - z * z)) * 0.93);
      k.add(box(half * 2, 0.01, 0.025), shade(P.top, 0.86), { z, y: 0.005 });
    }
    for (const x of [-0.5, 0.5]) k.add(box(0.06, 0.04, 1.8), P.accent, { x, y: 0.01, sz: 0.94 });
    k.add(disc(0.13, 0.0, 0.03), shade(P.accent, 0.7));
    return 1.0;
  },
  drownedStump(k, P) {
    k.add(lathe([[0, B], [1.3, B], [1.2, -1.25], [1.04, -0.85], [1.0, -0.45], [1.0, -0.05], [0.96, 0], [0, 0]], 22), P.side, { vary: 0.07 });
    k.add(disc(0.96, -0.004, 0.006), P.top);
    for (const r of [0.38, 0.66]) k.add(ring(r - 0.02, r + 0.01, 0.0, 0.006), shade(P.top, 0.82));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      k.add(box(0.7, 0.22, 0.2), shade(P.side, 0.8), { x: Math.cos(a) * 1.15, z: -Math.sin(a) * 1.15, y: -1.2, ry: a, rz: -0.5 });
    }
    k.add(disc(0.12, 0.0, 0.012), shade(P.top, 0.7));
    return 0.95;
  },
  coracle(k, P) {
    k.add(lathe([[0, -0.75], [0.6, -0.75], [0.85, -0.6], [0.98, -0.32], [1.02, -0.05], [1.0, 0], [0, 0]], 24), P.side, { vary: 0.05 });
    k.add(ring(0.93, 1.02, 0, 0.03), P.accent);
    k.add(drum(0.4, -0.75, B, 0.03, 10), TIMBER);
    k.add(disc(0.93, -0.004, 0.006), P.top);
    for (const z of [-0.5, -0.25, 0.25, 0.5]) k.add(box(Math.sqrt(1 - z * z) * 1.8, 0.01, 0.02), shade(P.top, 0.82), { z, y: 0.006 });
    k.add(cyl(0.12, 0.13, 0.04, 10), shade(P.side, 0.7), { y: 0.02 });
    return 0.85;
  },
  // 7 Mine
  cartWheel(k, P) {
    k.add(drum(0.98, -0.02, -0.18, 0.02), P.top);
    k.add(drum(0.82, -0.18, B, 0.03, 16), P.side, { vary: 0.06 });
    k.add(ring(0.86, 1.0, -0.02, 0.06), '#4A4542');
    radialStrips(k, shade(P.top, 1.1), 6, 0.2, 0.86, 0.0, 0.08, 0.3);
    k.add(drum(0.19, 0.06, -0.02, 0.03, 12), '#4A4542');
    return 0.85;
  },
  pitProps(k, P) {
    const spots = [[0, 0]];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      spots.push([Math.cos(a) * 0.64, -Math.sin(a) * 0.64]);
    }
    spots.forEach(([x, z], i) => {
      k.add(drum(0.355, 0, B - (i % 2) * 0.1, 0.03, 12), P.side, { x, z, vary: 0.06 });
      k.add(disc(0.34, -0.005, 0.006, 12), i === 0 ? shade(P.top, 1.18) : P.top, { x, z });
      k.add(ring(0.17, 0.19, 0.0, 0.004, 12), shade(P.top, 0.8), { x, z });
    });
    k.add(ring(0.99, 1.03, -0.45, 0.07, 28), '#4A4542');
    return 0.92;
  },
  lampCrate(k, P) {
    k.add(squircle(SQ.half, SQ.corner, -0.05, -0.9), P.side, { vary: 0.05 });
    k.add(squircle(SQ.half - 0.02, SQ.corner, 0.0, -0.05), P.top);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      k.add(box(0.06, 0.18, 0.42), P.accent, { x: Math.cos(a) * 0.95, z: -Math.sin(a) * 0.95, y: -0.45, ry: a, vary: 0.0 });
    }
    k.add(squircle(0.8, 0.6, -0.9, B), shade(P.side, 0.7));
    sqStrip(k, shade(P.top, 0.8), 'z', -0.3, 0, 0.03, 1.7);
    sqStrip(k, shade(P.top, 0.8), 'z', 0.3, 0, 0.03, 1.7);
    k.add(ring(0.1, 0.16, 0, 0.02, 14), '#4A4542');
    return 0.9;
  },
  // 8 Mountain
  snowCrag(k, P) {
    k.add(cyl(1.0, 1.24, -B - 0.2, 9), P.side, { y: (B - 0.2) / 2, vary: 0.12 });
    k.add(cyl(0.99, 1.05, 0.22, 11), P.top, { y: -0.11, vary: 0.03 });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.5;
      k.add(blob(0.24, 0), i % 2 ? P.top : P.side, { x: Math.cos(a) * 1.04, z: -Math.sin(a) * 1.04, y: -0.62 - (i % 3) * 0.2, vary: 0.08 });
    }
    k.add(disc(0.16, 0, 0.012, 9), P.side);
    return 0.9;
  },
  snowStump(k, P) {
    k.add(drum(0.88, -0.12, B, 0.03, 18), mix(TIMBER, P.side, 0.25), { vary: 0.07 });
    k.add(drum(1.0, 0, -0.16, 0.08, 24), P.top, { vary: 0.02 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      k.add(blob(0.09, 1), P.top, { x: Math.cos(a) * 0.95, z: -Math.sin(a) * 0.95, y: -0.2, sy: 1.4 });
    }
    k.add(dome(0.17, 0, 0.3), shade(P.side, 1.15));
    return 0.98;
  },
  frozenCask(k, P) {
    k.add(lathe([[0, -1.0], [0.94, -1.0], [1.02, -0.8], [1.03, -0.5], [1.0, -0.15], [0.97, 0], [0, 0]], 24), mix(TIMBER, P.side, 0.35), { vary: 0.05 });
    k.add(disc(0.96, -0.004, 0.012), P.top);
    for (const y of [-0.1, -0.45, -0.85]) k.add(ring(0.99, 1.05, y, 0.05), '#59636B');
    k.add(drum(0.82, -1.0, B, 0.04, 12), shade(P.side, 0.85));
    k.add(disc(0.13, 0.004, 0.012), mix(P.accent, P.top, 0.55));
    return 0.3;
  },
  // 9 Cinder Keep
  charredBeams(k, P) {
    k.add(drum(1.0, -0.12, B, 0.04, 22), P.side, { vary: 0.08 });
    for (let i = -2; i <= 1; i++) {
      const z = i * 0.47 + 0.235;
      const half = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(z) + 0.2, 2))) * 0.98 + 0.05;
      k.add(box(half * 2, 0.12, 0.43), P.top, { z, y: -0.06, vary: 0.06 });
      k.add(box(half * 1.2, 0.01, 0.02), P.accent, { z: z + 0.08, x: (i % 2) * 0.2, y: 0.002, vary: 0 });
    }
    k.add(box(0.28, 0.02, 0.28), '#2A2422', { y: 0.005 });
    return 0.98;
  },
  brokenTower(k, P) {
    k.add(drum(1, -0.04, B, 0.04), P.side, { vary: 0.07 });
    k.add(drum(0.995, 0, -0.04, 0.02), P.top);
    radialStrips(k, shade(P.top, 0.8), 5, 0.24, 0.9, 0, 0.025, 0.5);
    for (let i = 0; i < 5; i++) {
      const a = 2.2 + i * 0.35;
      k.add(box(0.28, 0.24, 0.22), shade(P.side, 1.15), { x: Math.cos(a) * 1.04, z: -Math.sin(a) * 1.04, y: -0.25 - (i % 2) * 0.18, ry: a + 0.3 });
    }
    k.add(ring(0.12, 0.17, 0, 0.02, 14), '#24201E');
    return 0.97;
  },
  collapsedArch(k, P) {
    k.add(squircle(SQ.half, SQ.corner, -0.05, B), P.side, { vary: 0.06 });
    k.add(squircle(SQ.half - 0.015, SQ.corner, 0, -0.05), P.top);
    for (const [x, z, ry] of [[0.96, 0, 0], [0, 0.96, Math.PI / 2]]) {
      k.add(box(0.04, 0.6, 0.6), '#1B1615', { x, z, y: -0.95, ry });
      k.add(cyl(0.3, 0.3, 0.04, 10), '#1B1615', { x, z, y: -0.65, rz: ry ? 0 : Math.PI / 2, rx: ry ? Math.PI / 2 : 0 });
    }
    k.add(box(0.26, 0.022, 0.26), shade(P.top, 1.22), { y: 0.01 });
    return 0.95;
  },
  // 10 Heavens
  cloudStone(k, P) {
    k.add(drum(1, 0, -0.45, 0.1), P.top, { vary: 0.03 });
    k.add(drum(0.5, -0.45, B, 0.03, 12), P.side);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      k.add(blob(0.32, 1), '#FBF6EE', { x: Math.cos(a) * 0.82, z: -Math.sin(a) * 0.82, y: -0.55 - (i % 3) * 0.06, sy: 0.7, vary: 0.02 });
    }
    k.add(ring(0.62, 0.66, 0, 0.004), shade(P.top, 0.86));
    k.add(disc(0.16, 0, 0.02), shade(P.side, 1.05));
    return 0.9;
  },
  bannerBase(k, P) {
    k.add(lathe([[0, B], [0.86, B], [0.86, -0.62], [0.94, -0.62], [0.94, -0.3], [1.0, -0.3], [1.0, -0.04], [0.96, 0], [0, 0]], 26), P.side, { vary: 0.04 });
    k.add(disc(0.96, -0.004, 0.006), P.top);
    for (const a of [0.9, 1.3]) k.add(box(0.03, 0.62, 0.22), P.accent, { x: Math.cos(a) * 1.02, z: -Math.sin(a) * 1.02, y: -0.6, ry: a });
    k.add(ring(0.1, 0.18, 0, 0.04, 14), IRON);
    k.add(disc(0.1, 0, 0.005, 12), '#1E1C1A');
    return 0.92;
  },
  bellTop(k, P) {
    k.add(lathe([[0, -1.1], [1.16, -1.1], [1.12, -1.0], [0.9, -0.75], [0.84, -0.45], [0.92, -0.16], [1.0, -0.05], [0.96, 0], [0, 0]], 28), '#A27B47', { vary: 0.03 });
    k.add(disc(0.96, -0.004, 0.008), P.top);
    k.add(ring(0.6, 0.64, 0, 0.004), shade(P.top, 0.85));
    k.add(drum(0.4, -1.1, B, 0.02, 10), TIMBER);
    k.add(ring(0.11, 0.18, 0, 0.05, 12), '#A27B47');
    return 0.45;
  },
};

// Gate: the next world's first object with a doorway frame across the path.
function gateFrame(k, P, world) {
  const stone = [3, 7, 8, 9].includes(world);
  const post = stone ? shade(P.side, 1.0) : TIMBER;
  for (const z of [-1.28, 1.28]) {
    k.add(box(0.26, 3.1 - B, 0.26), post, { z, y: (3.1 + B) / 2 });
    k.add(box(0.36, 0.12, 0.36), shade(post, 0.85), { z, y: 3.06 });
  }
  k.add(box(0.36, 0.26, 2.96), stone ? shade(P.side, 0.85) : P.accent, { y: 3.2 });
  k.add(box(0.14, 0.42, 0.42), P.accent, { y: 2.92 });
}

export function buildPlatform(worldDef, worldIndex, typeName, rng, gate = false) {
  const k = new Kit(rng);
  const roughness = BUILDERS[typeName](k, worldDef.colors);
  if (gate) gateFrame(k, worldDef.colors, worldIndex);
  return { geometry: k.build(), roughness };
}

export function isSquare(typeName) {
  return ['barrier', 'crates', 'wallSlab', 'reedPallet', 'lampCrate', 'collapsedArch'].includes(typeName);
}

export const TYPE_NAMES = Object.keys(BUILDERS);

// Distant low-detail silhouettes standing in the hazard surface.
const DECOR = {
  tent(k, c) {
    k.add(cyl(0.9, 0.9, 0.7, 10), c, { y: 0.35 });
    k.add(cone(1.05, 0.9, 10), shade(c, 0.92), { y: 1.15 });
  },
  fence(k, c) {
    for (const x of [-1.2, 0, 1.2]) k.add(box(0.14, 0.9, 0.14), c, { x, y: 0.45 });
    k.add(box(2.6, 0.1, 0.08), c, { y: 0.7 });
    k.add(box(2.6, 0.1, 0.08), c, { y: 0.35 });
  },
  reeds(k, c, rng) {
    for (let i = 0; i < 6; i++) k.add(cone(0.06, 0.9 + rng.next() * 0.6, 4), c, { x: rng.range(-0.4, 0.4), z: rng.range(-0.4, 0.4), y: 0.6 });
  },
  millHouse(k, c) {
    k.add(box(1.8, 1.0, 1.3), c, { y: 0.5 });
    k.add(box(0.95, 0.95, 1.4), shade(c, 0.9), { y: 1.0, rz: Math.PI / 4, sx: 1.3, sy: 0.6 });
  },
  hopPoles(k, c) {
    for (const x of [-1, 0, 1]) k.add(cyl(0.04, 0.05, 2.4, 5), c, { x, y: 1.2 });
    k.add(box(2.1, 0.03, 0.03), c, { y: 2.3 });
  },
  oast(k, c) {
    k.add(cyl(0.7, 0.7, 1.1, 12), c, { y: 0.55 });
    k.add(cone(0.78, 1.1, 12), shade(c, 0.9), { y: 1.65 });
  },
  tower(k, c) {
    k.add(cyl(0.6, 0.65, 2.0, 12), c, { y: 1.0 });
    k.add(cone(0.72, 0.9, 12), shade(c, 0.88), { y: 2.45 });
  },
  wallRun(k, c) {
    k.add(box(3.0, 1.0, 0.5), c, { y: 0.5 });
    for (let x = -1.25; x <= 1.3; x += 0.5) k.add(box(0.26, 0.22, 0.5), c, { x, y: 1.1 });
  },
  pine(k, c, rng) {
    k.add(cyl(0.1, 0.14, 0.7, 6), shade(c, 0.6), { y: 0.35 });
    const h = rng.range(0.9, 1.15);
    for (const [r, y] of [[0.95, 0.95], [0.74, 1.6], [0.48, 2.2]]) k.add(cone(r, 1.0, 9), shade(c, 0.66 + y * 0.1), { y: y * h, vary: 0.08 });
  },
  fern(k, c) {
    for (let i = 0; i < 7; i++) k.add(cone(0.13, 0.85, 4), shade(c, 0.86), { x: Math.cos(i * 0.9) * 0.24, z: Math.sin(i * 0.9) * 0.24, y: 0.3, rx: Math.sin(i * 0.9) * 0.7, rz: -Math.cos(i * 0.9) * 0.7 });
  },
  mooring(k, c) {
    for (const x of [-0.4, 0.4]) k.add(cyl(0.1, 0.12, 1.3, 6), c, { x, y: 0.65, rz: x * 0.15 });
  },
  rockPillar(k, c, rng) {
    k.add(lathe([[0, 0], [0.8, 0], [0.62, 0.8], [0.7, 1.4], [0.4, 2.0], [0, 2.1]], 7), c, { ry: rng.next() * 3 });
  },
  propFrame(k, c) {
    for (const x of [-0.8, 0.8]) k.add(box(0.18, 1.8, 0.18), c, { x, y: 0.9 });
    k.add(box(1.9, 0.2, 0.22), c, { y: 1.85 });
  },
  peak(k, c, rng) {
    k.add(cone(1.15, 1.7, 6), '#7F909C', { y: 0.8, ry: rng.next() * 3, vary: 0.12 });
    k.add(cone(0.62, 0.9, 6), '#F6FAFC', { y: 1.24, ry: rng.next() * 3, vary: 0.03 });
    k.add(cone(0.7, 0.8, 5), '#8D9DA8', { x: 0.95, z: 0.3, y: 0.36, vary: 0.12 });
  },
  snowPine(k, c) {
    k.add(cyl(0.1, 0.13, 0.6, 6), '#5B4636', { y: 0.3 });
    for (const [r, y] of [[0.85, 0.85], [0.64, 1.45], [0.42, 2.0]]) {
      k.add(cone(r, 0.9, 9), '#55705F', { y, vary: 0.08 });
      k.add(cone(r * 0.72, 0.66, 9), '#F6FAFC', { y: y + 0.17, vary: 0.02 });
    }
  },
  wallStub(k, c) {
    k.add(box(2.0, 0.8, 0.5), c, { y: 0.4 });
    k.add(box(0.6, 0.5, 0.5), c, { x: -0.6, y: 1.05 });
    k.add(box(0.4, 0.3, 0.5), c, { x: 0.3, y: 0.95 });
  },
  beamPile(k, c) {
    k.add(box(2.0, 0.22, 0.22), c, { y: 0.15, ry: 0.3 });
    k.add(box(1.8, 0.22, 0.22), c, { y: 0.35, ry: -0.4 });
  },
  cloudMound(k, c) {
    for (const [x, s] of [[-0.7, 0.6], [0, 0.85], [0.75, 0.55]]) k.add(blob(s, 1), c, { x, sy: 0.6 });
  },
  farSpire(k, c) {
    k.add(cyl(0.3, 0.4, 2.6, 8), c, { y: 1.3 });
    k.add(cone(0.45, 1.0, 8), shade(c, 0.9), { y: 3.1 });
  },
};

export function buildDecor(name, color, rng) {
  const k = new Kit(rng);
  DECOR[name](k, color, rng);
  return k.build();
}
