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

// Whether the hop came up just short, and where the hero meets the edge or leaves the air.
function meet(lp, dir, platform) {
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
  return { kind, from };
}

// How a hop was moving when it came down. A miss carries straight on from there.
export function speedOf(hop) {
  return { down: (4 * hop.H) / hop.T, pull: (8 * hop.H) / (hop.T * hop.T), along: hop.D / hop.T };
}
const TYPICAL = { down: 10, pull: 42, along: 5 };

// Off the edge of the world: no ground to lie on, only down. `hole` says how far a spot is
// outside the broken floor; without one there is nothing but air.
export function planDrop(lp, dir, platform, columns, speed = TYPICAL, hole = null) {
  const { kind, from } = meet(lp, dir, platform);
  const to = { ...from };
  if (kind === 'face') {
    const side = { x: Math.SQRT1_2, z: Math.SQRT1_2 };
    for (let i = 0; i < 6; i++) {
      for (const c of columns) {
        const dx = to.x - c.x;
        const dz = to.z - c.z;
        // Clear of the platforms, so the way down is open.
        const d = Math.hypot(dx, dz) || 1;
        const short = c.r + 0.5 - d;
        if (short > 0) {
          to.x += (dx / d) * short;
          to.z += (dz / d) * short;
        }
        // And out from behind them, if a step to the side is enough.
        const across = dx * side.x + dz * side.z;
        const behind = -(dx * TO_EYE.x + dz * TO_EYE.z);
        const hid = c.r + 0.4 - Math.abs(across);
        if (behind > 0 && behind < 2.6 && hid > 0 && hid < 0.7) {
          to.x += side.x * Math.sign(across || 1) * hid;
          to.z += side.z * Math.sign(across || 1) * hid;
        }
      }
      // Well inside the hole, with room below on the screen as well.
      if (hole) inward(to, hole, 1);
    }
  }
  let run = FALL.reachAir;
  if (hole) {
    run = 0.3;
    while (run < 1.7 && hole(to.x + TO_EYE.x * (run + 0.35), to.z + TO_EYE.z * (run + 0.35)) < -0.3) run += 0.1;
    run += HIDDEN;
  }
  const hang = kind === 'edge' ? FALL.hang : 0;
  return {
    kind, drop: true, hole: !!hole, from, to, face: dir, head: dir, hang, thud: hang + FALL.plunge,
    down: kind === 'edge' ? 0 : speed.down, along: kind === 'edge' ? 0 : speed.along,
    // The picture has no perspective of its own. This is how deep looks half as big.
    vanish: run * Math.tan((CAMERA.pitchDeg * Math.PI) / 180),
  };
}

function inward(at, hole, room) {
  for (let i = 0; i < 12 && hole(at.x, at.z) > -room; i++) {
    const h = 0.05;
    const gx = hole(at.x + h, at.z) - hole(at.x - h, at.z);
    const gz = hole(at.x, at.z + h) - hole(at.x, at.z - h);
    const g = Math.hypot(gx, gz) || 1;
    const step = hole(at.x, at.z) + room;
    at.x -= (gx / g) * step;
    at.z -= (gz / g) * step;
  }
}

export function planFall(lp, dir, platform, columns, solids = [], speed = TYPICAL, hole = null) {
  const all = columns.concat(solids);
  const free = (x, z) => Math.min(gap(x, z, all), hole ? hole(x, z) : Infinity);
  const { kind, from } = meet(lp, dir, platform);
  const way = kind === 'edge' ? -1 : 1;
  // The rest of the hop's own arc, from platform height to the ground.
  const dive = (Math.sqrt(speed.down * speed.down - 2 * speed.pull * SCENE.hazardY) - speed.down) / speed.pull;
  const carry = kind === 'edge' ? 0.25 : Math.max(0.25, speed.along * dive * 0.8);
  const home = { x: from.x + dir.x * carry * way, z: from.z + dir.z * carry * way };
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
        cost += 14 * Math.max(0, 0.12 - free(from.x + (x - from.x) * u, from.z + (z - from.z) * u));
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
          c += 14 * Math.max(0, FALL.girth - free(px, pz));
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
    thud: kind === 'edge' ? FALL.hang + FALL.topple : dive,
    down: speed.down, pull: speed.pull,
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
  const top = fall.hang ? -FALL.dangle - 0.1 : 0;
  const s = Math.min(t, fall.thud) - fall.hang;
  if (fall.drop) {
    // Leaves at the speed it came in with and eases to a steady one, sideways and down.
    const ease = fall.hang ? 0.3 : 0.16;
    out.y = top - FALL.speed * s - (fall.down - FALL.speed) * ease * (1 - Math.exp(-s / ease));
    const glide = 0.16;
    const near = Math.exp(-s / glide);
    const slip = (axis) => fall.to[axis] + (fall.from[axis] - fall.to[axis]) * near * (1 + s / glide) + fall.face[axis] * fall.along * s * near;
    out.x = slip('x');
    out.z = slip('z');
    return out;
  }
  const u = s / (fall.thud - fall.hang);
  out.x = fall.from.x + (fall.to.x - fall.from.x) * u;
  out.z = fall.from.z + (fall.to.z - fall.from.z) * u;
  if (u >= 1) out.y = SCENE.hazardY;
  else if (fall.hang) out.y = top + (SCENE.hazardY - top) * u * u;
  else out.y = -fall.down * s - 0.5 * fall.pull * s * s;
  return out;
}
