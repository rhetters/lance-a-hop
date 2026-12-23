import { CAMERA, FALL, SCENE } from '../config.js';

// Works out how a missed hop ends. A hop that comes up just short meets the edge, hangs there
// and goes over backwards. Any other miss is flat on the face. Either way the hero needs a clear
// patch of ground to lie on: off the platforms, off the scenery and not hidden behind either.
const YAW = (CAMERA.yawDeg * Math.PI) / 180;
const TO_EYE = { x: -Math.sin(YAW), z: Math.cos(YAW) };
const HIDDEN = -SCENE.hazardY / Math.tan((CAMERA.pitchDeg * Math.PI) / 180);

function gap(x, z, list) {
  let best = Infinity;
  for (const c of list) best = Math.min(best, Math.hypot(x - c.x, z - c.z) - c.r);
  return best;
}

export function planFall(lp, dir, platform, columns, solids = []) {
  const all = columns.concat(solids);
  const from = { x: lp.x, z: lp.z };
  let kind = 'face';
  if (platform) {
    const nx = lp.x - platform.x;
    const nz = lp.z - platform.z;
    const d = Math.hypot(nx, nz) || 1;
    if (nx * dir.x + nz * dir.z < 0 && d - platform.r < FALL.reach) {
      kind = 'edge';
      from.x = platform.x + (nx / d) * (platform.r + FALL.chest);
      from.z = platform.z + (nz / d) * (platform.r + FALL.chest);
    }
  }
  const way = kind === 'edge' ? -1 : 1;
  const home = { x: from.x + dir.x * 0.25 * way, z: from.z + dir.z * 0.25 * way };
  const lie = Math.atan2(dir.z * way, dir.x * way);
  let best = null;
  for (let ring = 0; ring <= 9; ring++) {
    const spots = ring ? 14 : 1;
    for (let k = 0; k < spots; k++) {
      const a = (k / spots) * Math.PI * 2;
      const x = home.x + Math.cos(a) * ring * 0.25;
      const z = home.z + Math.sin(a) * ring * 0.25;
      let cost = ring * 0.25;
      // The way there must not pass through anything.
      for (let i = 1; i <= 5; i++) {
        const u = i / 5;
        cost += 14 * Math.max(0, 0.12 - gap(from.x + (x - from.x) * u, from.z + (z - from.z) * u, all));
      }
      if (best && cost >= best.cost) continue;
      for (let t = -8; t < 8; t++) {
        const turn = (t / 8) * Math.PI;
        const hx = Math.cos(lie + turn);
        const hz = Math.sin(lie + turn);
        let c = cost + 0.35 * Math.abs(turn);
        for (let i = 0; i <= 4; i++) {
          const s = (i / 4) * FALL.length;
          const px = x + hx * s;
          const pz = z + hz * s;
          c += 14 * Math.max(0, FALL.girth - gap(px, pz, all));
          for (const f of [0.35, 0.7]) if (gap(px + TO_EYE.x * HIDDEN * f, pz + TO_EYE.z * HIDDEN * f, all) < 0.1) c += 0.35;
        }
        if (!best || c < best.cost) best = { cost: c, x, z, hx, hz };
      }
    }
  }
  return {
    kind, from, to: { x: best.x, z: best.z },
    // Which way the hero faces once down: along the body on the face, back along it on the back.
    face: { x: best.hx * way, z: best.hz * way }, head: { x: best.hx, z: best.hz },
    hang: kind === 'edge' ? FALL.hang : 0,
    thud: kind === 'edge' ? FALL.hang + FALL.topple : FALL.dive,
  };
}

// Where the feet are, `t` seconds into the fall.
export function fallAt(fall, t, out) {
  if (t < fall.hang) {
    const u = Math.min(1, t / 0.06);
    out.x = fall.start.x + (fall.from.x - fall.start.x) * u;
    out.z = fall.start.z + (fall.from.z - fall.start.z) * u;
    out.y = -FALL.dangle * u - 0.1 * Math.max(0, t / fall.hang);
    return out;
  }
  const u = Math.min(1, (t - fall.hang) / (fall.thud - fall.hang));
  const top = fall.hang ? -FALL.dangle - 0.1 : 0;
  const drop = fall.hang ? u * u : 0.5 * u + 0.5 * u * u;
  out.x = fall.from.x + (fall.to.x - fall.from.x) * u;
  out.z = fall.from.z + (fall.to.z - fall.from.z) * u;
  out.y = top + (SCENE.hazardY - top) * drop;
  return out;
}
