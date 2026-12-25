// The picture of a quest for the player to share: the valley of the menu, the party, and how they did.
import { art } from '../assets/art.js';

const W = 1080;
const H = 1350;

const load = (name) => new Promise((done) => {
  const img = new Image();
  img.onload = () => done(img);
  img.onerror = () => done(null);
  img.src = art(name);
});

export async function questPicture({ party, gold, hops, stage, grail }) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const names = ['menu-bg', 'stumps', 'ribbon-greet', 'tok-gold', 'grail', ...party.map((id) => `hero-${id}`)];
  const [pics] = await Promise.all([Promise.all(names.map(load)), document.fonts.load("700 80px 'Grenze Gotisch'"), document.fonts.load("700 60px 'Grenze'")]);
  const [bg, , ribbon, coin, cup, ...heroes] = pics;

  if (bg) {
    const s = Math.max(W / bg.width, H / bg.height);
    g.drawImage(bg, (W - bg.width * s) / 2, (H - bg.height * s) * 0.6, bg.width * s, bg.height * s);
  }
  const write = (text, x, y, size, { font = 'Grenze Gotisch', fill = '#fff3c4', edge = '#3a1f08', wide = 0.2 } = {}) => {
    g.font = `700 ${size}px '${font}'`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    if (wide) {
      g.strokeStyle = edge;
      g.lineWidth = size * wide;
      g.strokeText(text, x, y);
    }
    g.fillStyle = fill;
    g.fillText(text, x, y);
    return g.measureText(text).width;
  };
  const place = (img, x, foot, tall) => {
    if (!img) return;
    const wide = (img.width / img.height) * tall;
    g.fillStyle = 'rgba(30, 40, 10, 0.32)';
    g.beginPath();
    g.ellipse(x, foot - 6, wide * 0.42, tall * 0.055, 0, 0, Math.PI * 2);
    g.fill();
    g.drawImage(img, x - wide / 2, foot - tall, wide, tall);
  };

  write('Lance-a-Hop', W / 2, 190, 168, { fill: '#1d3049', edge: '#f3cf6d', wide: 0.09 });
  // The leader in front, the others behind on either side.
  if (heroes[1]) place(heroes[1], W * 0.24, 880, 360);
  if (heroes[2]) place(heroes[2], W * 0.76, 880, 360);
  place(heroes[0], W / 2, 930, 540);
  if (grail && cup) {
    const glow = g.createRadialGradient(W * 0.83, 370, 10, W * 0.83, 370, 190);
    glow.addColorStop(0, 'rgba(255, 236, 150, 0.95)');
    glow.addColorStop(1, 'rgba(255, 220, 110, 0)');
    g.fillStyle = glow;
    g.fillRect(W * 0.83 - 190, 180, 380, 380);
    g.drawImage(cup, W * 0.83 - 85, 260, 170, 216);
  }
  if (ribbon) g.drawImage(ribbon, 90, 930, 900, 250);
  write(grail ? 'Found the Holy Grail' : `Reached the ${stage}`, W / 2, 1052, 74, { font: 'Grenze', fill: '#4a2c17', wide: 0 });
  const size = 132;
  g.font = `700 ${size}px 'Grenze Gotisch'`;
  const shift = coin ? 62 : 0;
  const wide = write(String(gold), W / 2 + shift, 1246, size);
  if (coin) g.drawImage(coin, W / 2 + shift - wide / 2 - 132, 1144, 112, 112);
  write(`Platform ${hops}`, W / 2, 1316, 50, { font: 'Grenze' });
  return c;
}
