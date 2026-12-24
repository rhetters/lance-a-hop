// Camelot itself: the painted town with what has been built, and under it the works still to do.
import { art } from '../assets/art.js';
import { PLOTS, TREES, HOUSES, SPIRE, hallArt, hallPlot } from './plots.js';
import { drawRoads } from './roads.js';
import { action, picture, price, tok, words } from './parts.js';

function sprite(name, [x, y, w], extra = '') {
  const img = document.createElement('img');
  img.alt = '';
  img.src = art(name);
  img.className = `stands ${extra}`;
  img.draggable = false;
  img.style.cssText = `left:${x}%;top:${y}%;width:${w}%;z-index:${Math.round(y)}`;
  return img;
}

// The building under a point, going by its painted shape and not its box, front ones first.
function buildingAt(land, x, y) {
  const list = [...land.querySelectorAll('.building')].sort((a, b) => b.style.zIndex - a.style.zIndex);
  for (const img of list) {
    const r = img.getBoundingClientRect();
    if (x < r.left || x > r.right || y < r.top || y > r.bottom || !img.naturalWidth) continue;
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d');
    g.drawImage(img, ((r.left - x) / r.width) * img.naturalWidth, ((r.top - y) / r.height) * img.naturalHeight);
    if (g.getImageData(0, 0, 1, 1).data[3] > 40) return img;
  }
  return null;
}

export function createTownPage(el, handlers, coins) {
  el.land.addEventListener('click', (e) => {
    // The Grail over the hall rings again whenever it is touched.
    const beacon = el.land.querySelector('.grail-town');
    const b = beacon?.getBoundingClientRect();
    if (b && Math.abs(e.clientX - (b.left + b.width / 2)) < Math.max(22, b.width / 2) && Math.abs(e.clientY - (b.top + b.height / 2)) < Math.max(22, b.height / 2)) {
      handlers.onBeacon();
      beacon.classList.remove('lights');
      void beacon.offsetWidth;
      beacon.classList.add('lights');
      return;
    }
    const img = buildingAt(el.land, e.clientX, e.clientY);
    if (!img) return;
    handlers.onPoke();
    img.classList.remove('springs', 'squish');
    void img.offsetWidth;
    img.classList.add('squish');
  });

  // `fresh` is the id of whatever was just built, so it can spring up.
  function render({ heroId, tier, tierName, have, built, works, beckon }, fresh = '') {
    el.villageTier.textContent = tierName;
    const homes = HOUSES.slice(0, tier);
    el.land.replaceChildren(drawRoads(new Set([...built, ...homes.map((h, i) => `house${i + 1}`)])));
    homes.forEach((home, i) => {
      const img = sprite('b-townHall', home, fresh === 'townHall' && i === tier - 1 ? 'building springs' : 'building');
      img.style.scale = `${home[3]} 1`;
      el.land.append(img);
    });
    const stand = (name, id, plot = PLOTS[id]) => el.land.append(sprite(name, plot, fresh === id ? 'building springs' : 'building'));
    stand(hallArt(tier), 'townHall', hallPlot(tier));
    if (built.includes('beacon')) {
      // Over the tallest point of whichever hall stands, so its height comes from the picture.
      const over = document.createElement('div');
      over.className = fresh === 'beacon' ? 'grail grail-town lights' : 'grail grail-town';
      over.append(document.createElement('i'));
      const [x, y, w] = hallPlot(tier);
      const shape = new Image();
      shape.onload = () => {
        const tall = (w * shape.naturalHeight / shape.naturalWidth) * (1247 / 1063);
        over.style.left = `${x + (SPIRE[tier] || 0)}%`;
        // Never so high that it goes behind the counters on a phone.
        over.style.top = `${Math.max(23.5, y - tall)}%`;
      };
      shape.src = art(hallArt(tier));
      el.land.append(over);
    }
    // What has grown stands in place of what it grew from.
    for (const w of works) if (w.id !== 'townHall' && PLOTS[w.stands]) stand(`b-${w.stands}`, w.stands);
    for (const t of TREES) el.land.append(sprite('d-tree', t));
    el.land.append(sprite(`hero-${heroId}`, [50.5, 71, 7.5], 'rider'));

    el.works.replaceChildren();
    for (const w of works) {
      const locked = w.state === 'locked';
      const li = document.createElement('li');
      // Something that stands and waits to grow is no secret.
      const dark = locked && !w.stands;
      li.classList.toggle('is-locked', locked);
      li.classList.toggle('is-dark', dark);
      const pic = w.id === 'townHall' ? hallArt(w.grows ? tier + 1 : tier) : w.id === 'beacon' ? 'grail' : `b-${w.id}`;
      li.append(picture(pic, dark), words(w.name, locked ? w.wants : w.note));
      if (w.state === 'built') {
        const t = document.createElement('span');
        t.className = 'state-tag';
        t.textContent = 'Built';
        li.append(t);
      } else {
        // Gold enough for the work and for what it lacks: the Market sells the rest, and then the
        // same button builds.
        const b = w.state === 'trade' ? action('Buy materials', true, () => handlers.onTrade(w.id, coins.middle(b))) : action(w.grows ? 'Upgrade' : 'Build', w.state === 'ready', () => (w.id === 'townHall' ? handlers.onUpgrade() : handlers.onBuild(w.id)));
        if (w.state === 'trade') {
          const deal = document.createElement('span');
          deal.append(tok('gold'), String(w.deal));
          b.classList.add('buys');
          b.setAttribute('aria-label', `Buy the materials the ${w.name} lacks for ${w.deal} gold`);
          b.append(deal);
        }
        b.classList.toggle('beckons', beckon === w.id);
        // The Beacon's chime sounds alone, without the tick of a button.
        if (w.id === 'beacon') b.dataset.quiet = 'true';
        li.append(price(w.cost, have), b);
      }
      el.works.append(li);
    }
    if (beckon) el.works.querySelector('.beckons')?.closest('li').scrollIntoView({ block: 'nearest' });
  }

  return { render };
}
