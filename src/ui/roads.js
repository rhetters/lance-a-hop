import { mulberry32 } from '../sim/rng.js';

// The dirt roads of Camelot, laid to suit whatever has been built. Every road runs from a doorway
// back to the ring round the great hall, so any building makes sense alone and all of them join up.
const W = 1247;
const H = 1063;

// Points in percent of the painting, the same measure as the plots.
const RING = [[50, 62.2], [41, 60.8], [34.2, 57], [33, 52.5], [37, 48.5], [44, 46.5], [56, 46.5], [63, 48.5], [67, 52.5], [65.8, 57], [59, 60.8], [50, 62.2]];
const ROADS = [
  { for: [], line: RING },
  // The high road, over the green to the front of the hill.
  { for: [], line: [[52, 62], [54, 66.5], [55, 72], [55.6, 78], [57, 84]], tail: true },
  { for: ['bower'], line: [[12.2, 41.6], [15, 45], [21, 47.2], [28, 48.6], [34, 51]] },
  { for: ['vault'], line: [[33, 38.4], [36.8, 41.5], [38.6, 45], [39, 48]] },
  { for: ['keep'], line: [[72, 40], [69, 43], [65.5, 46], [63.5, 48.8]] },
  { for: ['roundTable'], line: [[89.7, 46.2], [86, 48.6], [79, 49.6], [72, 50.4], [66.5, 51.6]] },
  // The low road on the west side, past the mill to the tower.
  { for: ['tower', 'lumbermill', 'smithy', 'stables'], line: [[43.5, 67.5], [46.4, 64.6], [47.5, 62.6]] },
  { for: ['tower', 'smithy', 'stables'], line: [[34, 72.6], [39, 71], [43.5, 67.5]] },
  { for: ['tower', 'smithy'], line: [[34, 72.6], [27, 73.6], [20, 72.4], [15.6, 69]] },
  { for: ['tower'], line: [[15.6, 69], [13.6, 65.4]] },
  { for: ['lumbermill'], line: [[33.4, 66.6], [35.6, 69.2], [39, 71], [43.5, 67.5]] },
  // The forge has a door at each side: one to the crossing by the stables, one to the tower's lane.
  { for: ['smithy', 'stables'], line: [[33.4, 84.4], [33.6, 80], [33, 76], [34, 72.6]] },
  { for: ['smithy'], line: [[27.2, 85.4], [30.5, 86], [33.4, 84.4]] },
  { for: ['smithy'], line: [[18, 85.6], [13, 84.4], [10.8, 79], [12, 73.6], [15.6, 69]] },
  { for: ['stables'], line: [[37.6, 88.2], [35, 87], [33.4, 84.4]] },
  { for: ['stables'], line: [[52, 88], [55, 87], [57, 84]] },
  { for: ['tiltyard'], line: [[66.4, 75.4], [64.8, 78], [63, 80.6], [60.4, 82.8], [57, 84]] },
  // Carts leave the quarry by the front road, and take stone up the east lane to the masons.
  { for: ['quarry'], line: [[76.4, 85], [71, 86], [64, 85.6], [57, 84]] },
  { for: ['quarry'], line: [[87, 84.6], [92.4, 82], [94.8, 76], [93.6, 71.4], [90, 69.2]] },
  { for: ['stoneworks', 'quarry'], line: [[90, 69.2], [85, 69.4], [80, 66.8], [77, 62.4], [73, 57.8], [66, 55.4]] },
  // The masons' yard is open at both sides.
  { for: ['stoneworks'], line: [[83, 62.8], [81.4, 64.8], [80, 66.8]] },
  { for: ['stoneworks'], line: [[90.6, 63], [92.4, 65.2], [92.4, 67.8], [90, 69.2]] },
  // A footpath to each house.
  { for: ['house1'], thin: true, line: [[19.6, 55.6], [23, 52.4], [28, 48.6], [34, 51]] },
  { for: ['house2'], thin: true, line: [[79.6, 46.6], [77.6, 49.4], [72, 50.4], [66.5, 51.6]] },
  { for: ['house3'], thin: true, line: [[60, 93.6], [58.4, 89.4], [57, 84]] },
  { for: ['house4'], thin: true, line: [[41, 32], [42.4, 36], [44, 41], [45, 46.5]] },
];

// A smooth line through the points, a step every few pixels.
function trace(line) {
  const out = [];
  const at = (i) => line[Math.max(0, Math.min(line.length - 1, i))];
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const steps = Math.ceil(Math.hypot((c[0] - b[0]) * W, (c[1] - b[1]) * H) / 3 / 100);
    for (let k = 0; k < steps; k++) {
      const t = k / steps;
      const mix = (n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t);
      out.push([(mix(0) * W) / 100, (mix(1) * H) / 100]);
    }
  }
  const [x, y] = line[line.length - 1];
  out.push([(x * W) / 100, (y * H) / 100]);
  return out;
}

function sheet() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  return [c, c.getContext('2d')];
}

// `built` holds the ids that stand. Returns a canvas the size of the painting.
export function drawRoads(built) {
  const rng = mulberry32(2207);
  const [mask, m] = sheet();
  const dots = [];
  for (const road of ROADS) {
    // Drawn from the same dice whether it is laid or not, so no road changes when another is added.
    const laid = !road.for.length || road.for.some((id) => built.has(id));
    const path = trace(road.line);
    path.forEach(([x, y], i) => {
      const near = 0.62 + (0.5 * y) / H;
      const end = road.tail ? Math.min(1, (path.length - i) / 9) : 1;
      const r = (road.thin ? 12 : 19) * near * (0.88 + rng.next() * 0.24) * (0.35 + 0.65 * end);
      const dot = [x + (rng.next() - 0.5) * 3, y + (rng.next() - 0.5) * 2, r, rng.next(), rng.next()];
      if (laid) dots.push(dot);
    });
  }
  const stamp = (ctx, grow, down = 0) => {
    ctx.beginPath();
    for (const [x, y, r] of dots) {
      ctx.moveTo(x + r + grow, y + down);
      ctx.ellipse(x, y + down, r + grow, (r + grow) * 0.6, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  };
  const [out, o] = sheet();
  // Worn grass at the verge, a darker lip, then the dirt itself.
  o.fillStyle = 'rgba(190, 180, 84, 0.2)';
  for (const grow of [9, 7, 5, 3]) stamp(o, grow);
  o.fillStyle = 'rgba(120, 118, 44, 0.32)';
  for (const grow of [2.2, 1.2]) stamp(o, grow, -1);
  m.fillStyle = '#d6b473';
  stamp(m, 0);
  m.globalCompositeOperation = 'source-atop';
  for (const [x, y, r, a, b] of dots) {
    m.fillStyle = a < 0.5 ? 'rgba(236, 208, 148, 0.28)' : 'rgba(176, 134, 78, 0.17)';
    m.beginPath();
    m.ellipse(x + (a - 0.5) * r * 1.5, y + (b - 0.5) * r * 0.8, r * (0.35 + b * 0.4), r * 0.2, 0, 0, Math.PI * 2);
    m.fill();
  }
  for (const [x, y, r, a, b] of dots) {
    if (a * 7 % 1 > 0.2) continue;
    const px = x + (b - 0.5) * r * 1.5;
    const py = y + (a - 0.5) * r * 0.9;
    const s = 1.3 + b * 1.8;
    m.fillStyle = 'rgba(120, 88, 48, 0.55)';
    m.beginPath();
    m.ellipse(px, py + 1, s + 0.6, s * 0.7, 0, 0, Math.PI * 2);
    m.fill();
    m.fillStyle = '#d9cdb2';
    m.beginPath();
    m.ellipse(px, py, s, s * 0.65, 0, 0, Math.PI * 2);
    m.fill();
  }
  o.drawImage(mask, 0, 0);
  // Blades of grass lean over the edges, except where one road runs into another.
  o.lineCap = 'round';
  for (const [x, y, r, a, b] of dots) {
    if (b > 0.42) continue;
    const t = a * Math.PI * 2;
    const gx = x + Math.cos(t) * r;
    const gy = y + Math.sin(t) * r * 0.6;
    if (dots.some((d) => Math.hypot(d[0] - gx, (d[1] - gy) / 0.6) < d[2] * 0.9)) continue;
    for (let k = -1; k <= 1; k++) {
      o.strokeStyle = k ? '#8fa63c' : '#a9bd4c';
      o.lineWidth = 1.7;
      o.beginPath();
      o.moveTo(gx + k * 2, gy + 2);
      o.quadraticCurveTo(gx + k * 2.4, gy - 3, gx + k * 4.5, gy - 5 - b * 7);
      o.stroke();
    }
  }
  out.className = 'roads';
  out.setAttribute('aria-hidden', 'true');
  return out;
}
