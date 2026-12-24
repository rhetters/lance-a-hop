// Draws Save the Village: the hill, the logs, the huts and the hero, all from the game's own paintings.
import { art } from '../assets/art.js';
import { VILLAGE } from '../data/side-quests.js';

// Parts of the screen's height: the top of the hill, the foot of the huts.
const TOP = 0.242;
const FOOT = 0.93;
// How much smaller things are at the top of the hill.
const FAR = 0.5;

const images = new Map();
function picture(name) {
  if (!images.has(name)) {
    const img = new Image();
    img.src = art(name);
    images.set(name, img);
  }
  const img = images.get(name);
  return img.complete && img.naturalWidth ? img : null;
}

export function createVillageView(canvas) {
  const ctx = canvas.getContext('2d');
  let W = 0;
  let H = 0;
  let charred = null;
  let bits = [];
  let coins = [];
  let stuck = [];
  let thrown = 0;

  function place(x, d) {
    const small = 1 / (1 + d * (1 / FAR - 1));
    return { x: W / 2 + x * (W / 2) * (0.35 + 0.65 * small), y: H * (FOOT - (FOOT - TOP) * ((1 - small) / (1 - FAR))), s: small };
  }

  // The hut after the fire.
  function burntHut(hut) {
    if (charred) return charred;
    charred = document.createElement('canvas');
    charred.width = hut.width;
    charred.height = hut.height;
    const c = charred.getContext('2d');
    c.drawImage(hut, 0, 0);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = 'rgba(38, 22, 14, 0.78)';
    c.fillRect(0, 0, hut.width, hut.height);
    return charred;
  }

  function flame(x, y, size, t, seed) {
    for (const [colour, scale] of [['#d8421c', 1], ['#ff9a2a', 0.68], ['#ffe98a', 0.36]]) {
      const lean = Math.sin(t * 7 + seed) * size * 0.16;
      const tall = size * scale * (1.45 + 0.25 * Math.sin(t * 11 + seed * 2.3));
      const w = size * scale * 0.5;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(x + lean, y - tall);
      ctx.bezierCurveTo(x + w * 0.4, y - tall * 0.6, x + w * 1.3, y - tall * 0.35, x + w * 0.7, y);
      ctx.quadraticCurveTo(x, y + w * 0.5, x - w * 0.7, y);
      ctx.bezierCurveTo(x - w * 1.3, y - tall * 0.35, x - w * 0.3, y - tall * 0.55, x + lean, y - tall);
      ctx.fill();
    }
  }

  function shade(x, y, rx) {
    ctx.fillStyle = 'rgba(40, 50, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, rx * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Point down, `turn` from upright.
  function lance(x, y, long, turn) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    const w = long * 0.055;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3a2412';
    ctx.lineWidth = Math.max(1, long * 0.018);
    ctx.fillStyle = '#9a6233';
    ctx.fillRect(-w / 2, -long, w, long * 0.8);
    ctx.strokeRect(-w / 2, -long, w, long * 0.8);
    ctx.fillStyle = '#d9432b';
    ctx.beginPath();
    ctx.moveTo(w / 2, -long * 0.5);
    ctx.lineTo(long * 0.3, -long * 0.58);
    ctx.lineTo(w / 2, -long * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dfe4e6';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 1.2, -long * 0.2);
    ctx.lineTo(-w * 1.2, -long * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHill() {
    const hill = picture('village-bg');
    if (!hill) return;
    const s = Math.max((H * TOP) / 225, W / hill.width);
    ctx.drawImage(hill, W / 2 - (hill.width * s) / 2, H * TOP - 225 * s, hill.width * s, hill.height * s);
  }

  function drawLog(log, t) {
    const img = picture('o-log');
    if (!img) return;
    const { x, y, s } = place(log.x, log.d);
    const w = W * 0.25 * s;
    const h = (w * img.height) / img.width;
    // It bumps down the hill, and rocks from end to end.
    const hop = Math.abs(Math.sin(t * 6 + log.id)) * h * 0.22;
    shade(x, y, w * 0.5);
    ctx.save();
    ctx.translate(x, y - hop - h * 0.45);
    ctx.rotate(Math.sin(t * 6 + log.id * 2) * 0.09);
    for (const k of [-0.3, 0.02, 0.32]) flame(k * w, -h * 0.18, w * 0.19, t, log.id + k * 9);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    flame(-w * 0.14, h * 0.2, w * 0.1, t, log.id + 4);
    flame(w * 0.2, h * 0.16, w * 0.12, t, log.id + 7);
    ctx.restore();
  }

  function drawAim(run) {
    const at = run.aim();
    const from = place(0, VILLAGE.stand);
    const to = place(at.x, at.d);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 11]);
    for (const [colour, wide] of [['rgba(60, 40, 10, 0.55)', 7], ['#fff6d6', 4]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = wide;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const r = W * 0.105 * to.s;
    for (const [colour, wide] of [['rgba(60, 40, 10, 0.6)', 8], ['#ffd65a', 5]]) {
      ctx.strokeStyle = colour;
      ctx.lineWidth = wide * (0.5 + to.s / 2);
      ctx.beginPath();
      ctx.ellipse(to.x, to.y, r, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHero(run, heroId, t) {
    const img = picture(`hero-${heroId}`);
    if (!img) return;
    const { x, y } = place(0, VILLAGE.stand);
    const h = Math.min(H * 0.17, W * 0.36);
    const w = (h * img.width) / img.height;
    // Leans back while the lance is held, and forward as it goes.
    const lean = run.reach !== null ? -0.05 - run.reach * 0.22 : Math.max(0, thrown) * 0.9;
    shade(x, y, w * 0.36);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(lean);
    const breath = 1 + Math.sin(t * 2.1) * 0.008;
    ctx.scale(1, breath);
    ctx.drawImage(img, -w * 0.45, -h, w, h);
    ctx.restore();
  }

  function burst(x, d, count, colours) {
    const p = place(x, d);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (60 + Math.random() * 150) * p.s;
      bits.push({ x: p.x, y: p.y - 10 * p.s, vx: Math.cos(a) * v, vy: -Math.abs(Math.sin(a)) * v * 1.5 - 40, r: (3 + Math.random() * 6) * p.s, turn: a, left: 0.6 + Math.random() * 0.3, colour: colours[i % colours.length] });
    }
  }

  return {
    resize() {
      const box = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = box.width;
      H = box.height;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },

    fresh() {
      bits = [];
      coins = [];
      stuck = [];
      thrown = 0;
      this.resize();
    },

    onEvent(e) {
      if (e.type === 'throw') thrown = 0.2;
      if (e.type === 'miss') stuck.push({ x: e.x, d: e.d, left: 1.6 });
      if (e.type === 'hit') {
        burst(e.x, e.d, e.perfect ? 22 : 12, ['#7a4a26', '#a86a38', '#ff9a2a', '#d8421c']);
        const p = place(e.x, e.d);
        coins.push({ x: p.x, y: p.y - 24, pay: e.pay, left: 0.9 });
      }
      if (e.type === 'burn') burst(VILLAGE.huts[e.hut], 0.04, 26, ['#ff9a2a', '#d8421c', '#ffe98a', '#c9a045']);
    },

    draw(run, heroId, dt, t) {
      if (!W) this.resize();
      ctx.clearRect(0, 0, W, H);
      drawHill();
      if (run.reach !== null) drawAim(run);
      stuck = stuck.filter((l) => (l.left -= dt) > 0);
      for (const l of stuck) {
        const p = place(l.x, l.d);
        ctx.globalAlpha = Math.min(1, l.left * 2);
        lance(p.x, p.y, H * 0.11 * p.s, 0.35);
        ctx.globalAlpha = 1;
      }
      for (const log of [...run.logs].sort((a, b) => b.d - a.d)) if (log.d > 0.12) drawLog(log, t);
      thrown = Math.max(0, thrown - dt);
      drawHero(run, heroId, t);
      const hut = picture('d-hut');
      if (hut) {
        const w = W * 0.31;
        const h = (w * hut.height) / hut.width;
        for (const { x, stands } of run.huts) {
          const p = place(x, 0);
          shade(p.x, p.y - h * 0.08, w * 0.42);
          ctx.drawImage(stands ? hut : burntHut(hut), p.x - w * 0.55, p.y - h, w, h);
          if (!stands) for (const [fx, fy, size] of [[-0.18, 0.42, 0.2], [0.12, 0.5, 0.26], [0.02, 0.2, 0.17]]) flame(p.x + fx * w, p.y - fy * h, w * size, t, x * 5 + fx * 20);
        }
      }
      for (const log of run.logs) if (log.d <= 0.12) drawLog(log, t);
      for (const l of run.lances) {
        const from = place(0, VILLAGE.stand);
        const to = place(l.x, l.d);
        const u = 1 - l.left / l.flight;
        const lift = Math.sin(u * Math.PI) * H * 0.07;
        const s = from.s + (to.s - from.s) * u;
        const x = from.x + (to.x - from.x) * u;
        const y = from.y - H * 0.08 * (1 - u) + (to.y - from.y) * u - lift;
        const heading = Math.atan2(to.x - from.x, from.y - to.y);
        lance(x, y, H * 0.12 * s, heading + Math.PI);
      }
      bits = bits.filter((b) => (b.left -= dt) > 0);
      for (const b of bits) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vy += 520 * dt;
        b.turn += dt * 9;
        ctx.save();
        ctx.globalAlpha = Math.min(1, b.left * 3);
        ctx.translate(b.x, b.y);
        ctx.rotate(b.turn);
        ctx.fillStyle = b.colour;
        ctx.fillRect(-b.r, -b.r * 0.4, b.r * 2, b.r * 0.8);
        ctx.restore();
      }
      coins = coins.filter((c) => (c.left -= dt) > 0);
      const gold = picture('tok-gold');
      for (const c of coins) {
        const y = c.y - (0.9 - c.left) * 55;
        ctx.globalAlpha = Math.min(1, c.left * 3);
        for (let i = 0; i < c.pay && gold; i++) ctx.drawImage(gold, c.x - 15 * c.pay + i * 30, y - 15, 30, 30);
        ctx.globalAlpha = 1;
      }
    },
  };
}
