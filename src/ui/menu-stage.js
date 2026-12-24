import { art } from '../assets/art.js';

// The painted party on the menu, one to a stump. Plume, cape, pennon and banner are drawn in thin
// upright slices, each shifted a little, so cloth ripples from where it is tied.
const W = 445;
const H = 585;
const FOOT = { x: 220, y: 560 };
// How far across each picture the middle of the two feet is.
const STANCE = { galahop: 0.466, percivault: 0.364, bounceivere: 0.405, guinevault: 0.44, uther: 0.449, lady: 0.382, merlin: 0.452, arthur: 0.448 };

// Loose parts of each picture: box, the side it is tied on, and how far it swings.
const LOOSE = {
  lance: [{ box: [8, 352, 112, 122], tied: 'right', swing: 5, pace: 2.1 }],
  galahop: [{ box: [0, 0, 135, 97], tied: 'right', swing: 7, pace: 2.6 }],
  bounceivere: [{ box: [0, 0, 98, 76], tied: 'right', swing: 5, pace: 2.6 }],
  lady: [{ box: [0, 60, 62, 170], tied: 'right', swing: 3, pace: 1.8 }],
  guinevault: [{ box: [0, 225, 62, 125], tied: 'right', swing: 4, pace: 2 }],
};

const images = new Map();

function picture(name) {
  let img = images.get(name);
  if (!img) {
    img = new Image();
    img.src = art(name);
    images.set(name, img);
  }
  return img.complete && img.naturalWidth ? img : null;
}

function ripple(ctx, img, src, x, y, tied, swing, pace, t) {
  const [sx, sy, sw, sh] = src;
  const step = 2;
  for (let i = 0; i < sw; i += step) {
    const w = Math.min(step, sw - i);
    const d = tied === 'left' ? i / sw : 1 - (i + w) / sw;
    const gust = 0.75 + 0.25 * Math.sin(t * 0.7);
    const dy = swing * gust * Math.pow(Math.max(0, d), 1.4) * (Math.sin(t * pace - d * 4.2) + 0.35 * Math.sin(t * pace * 1.9 - d * 7));
    ctx.drawImage(img, sx + i, sy, w, sh, x + i, y + dy, w + 0.6, sh);
  }
}

export function createMenuStage(heroCanvases, bannerCanvas, plates) {
  const banner = bannerCanvas.getContext('2d');
  for (const c of heroCanvases) {
    c.width = W;
    c.height = H;
  }
  bannerCanvas.width = 240;
  bannerCanvas.height = 370;
  let party = ['lance'];

  function drawLance(hero, t) {
    const body = picture('lance-body');
    const plume = picture('lance-plume');
    const pennon = picture('lance-pennon');
    if (!body || !plume || !pennon) return;
    const cape = LOOSE.lance[0];
    drawWithLoose(hero, body, 0, 0, [cape], t);
    ripple(hero, pennon, [0, 0, pennon.width, pennon.height], 252, 64, 'right', 8, 3.1, t);
    ripple(hero, plume, [0, 0, plume.width, plume.height], 20, 85, 'right', 7, 2.6, t);
  }

  function drawWithLoose(hero, img, x, y, loose, t) {
    hero.save();
    hero.beginPath();
    hero.rect(x, y, img.width, img.height);
    for (const l of loose) hero.rect(x + l.box[0], y + l.box[1], l.box[2], l.box[3]);
    hero.clip('evenodd');
    hero.drawImage(img, x, y);
    hero.restore();
    for (const l of loose) ripple(hero, img, l.box, x + l.box[0], y + l.box[1], l.tied, l.swing, l.pace, t);
  }

  function drawHero(hero, id, now, calm) {
    const t = calm ? 0.6 : now;
    const breath = calm ? 0 : Math.sin(now * 2.1) * 0.006;
    hero.setTransform(1, 0, 0, 1, 0, 0);
    hero.clearRect(0, 0, W, H);
    const shade = hero.createRadialGradient(0, 0, 4, 0, 0, 100);
    shade.addColorStop(0, 'rgba(92, 56, 24, 0.5)');
    shade.addColorStop(1, 'rgba(92, 56, 24, 0)');
    hero.setTransform(1.15, 0, 0, 0.26, FOOT.x, FOOT.y - 8);
    hero.fillStyle = shade;
    hero.fillRect(-100, -100, 200, 200);
    hero.setTransform(1 - breath * 0.5, 0, 0, 1 + breath, FOOT.x * breath * 0.5, -FOOT.y * breath);
    if (id === 'lance') {
      drawLance(hero, t);
    } else {
      const img = picture(`hero-${id}`);
      if (img) {
        const s = 510 / img.height;
        hero.transform(s, 0, 0, s, FOOT.x - img.width * s * (STANCE[id] || 0.45), FOOT.y - img.height * s);
        drawWithLoose(hero, img, 0, 0, LOOSE[id] || [], t);
      }
    }
  }

  return {
    setParty(ids, levels) {
      party = ids;
      plates.forEach((b, i) => {
        b.hidden = i >= ids.length;
        b.textContent = `Level ${levels[i]}`;
      });
      heroCanvases.forEach((c, i) => {
        c.hidden = i >= ids.length;
      });
    },

    draw(now, calm) {
      const t = calm ? 0.6 : now;
      // Each breathes and flutters in their own time.
      party.forEach((id, i) => drawHero(heroCanvases[i].getContext('2d'), id, now + i * 1.7, calm));
      const pole = picture('pole');
      const cloth = picture('pole-flag');
      banner.clearRect(0, 0, 240, 370);
      if (pole && cloth) {
        ripple(banner, cloth, [0, 0, cloth.width, cloth.height], 82, 24, 'left', 9, 2.7, t + 1.3);
        banner.drawImage(pole, 0, 4);
      }
    },
  };
}
