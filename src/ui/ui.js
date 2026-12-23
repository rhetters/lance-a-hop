// Screens, HUD and sheets. The game talks to this module only through the API it returns.

import { art } from './art.js';
import { PLOTS, TREES, HOUSES, SPIRE, hallArt, hallPlot } from './plots.js';
import { drawRoads } from './roads.js';
import { createMenuStage } from './menu-stage.js';

const $ = (id) => document.getElementById(id);
const RES_NAME = { wood: 'wood', stone: 'stone', prestige: 'prestige' };

function tok(res) {
  const i = document.createElement('i');
  i.className = `tok tok-${res === 'prestige' ? 'flag' : res}`;
  return i;
}

function costLine(cost, have) {
  const wrap = document.createElement('div');
  wrap.className = 'cost';
  for (const res of ['wood', 'stone', 'prestige']) {
    if (!cost[res]) continue;
    const s = document.createElement('span');
    if ((have[res] || 0) < cost[res]) s.classList.add('lack');
    s.append(String(cost[res]), tok(res));
    wrap.append(s);
  }
  return wrap;
}

function lacking(short) {
  if (!short || !short.length) return '';
  const parts = short.map((s) => `${s.need} ${RES_NAME[s.res]}`);
  return `Thou lackest ${parts.join(' and ')}`;
}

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

// The banner for the Grail: a ribbon that unrolls out of a glow, written on a letter at a time.
const WON = ['You found the Holy Grail!', 'Congratulations!'];
const SPARKS = 16;
// Milliseconds until the way home is offered: about 2 seconds after the last letter is down.
const HOME_AFTER = 5600;

function writeWon(at) {
  at.replaceChildren();
  at.setAttribute('role', 'status');
  at.setAttribute('aria-label', WON.join(' '));
  const ribbon = document.createElement('p');
  ribbon.setAttribute('aria-hidden', 'true');
  let n = 0;
  for (const line of WON) {
    const row = document.createElement('span');
    for (const word of line.split(' ')) {
      const w = document.createElement('span');
      w.className = 'word';
      for (const letter of word) {
        const c = document.createElement('i');
        c.textContent = letter;
        c.style.setProperty('--n', n++);
        w.append(c);
      }
      row.append(w, ' ');
    }
    ribbon.append(row);
  }
  at.append(ribbon);
  sparkle(at, SPARKS, 1.1);
}

// Glowing sparks spread along an element, each rising in its own time.
function sparkle(at, count, wait) {
  for (let i = 0; i < count; i++) {
    const s = document.createElement('i');
    s.className = 'spark';
    s.style.left = `${4 + (92 * (i + 0.5)) / count}%`;
    s.style.top = `${i % 2 ? 68 + ((i * 5) % 14) : 2 + ((i * 5) % 12)}%`;
    s.style.setProperty('--size', `${14 + ((i * 7) % 15)}px`);
    s.style.setProperty('--wait', `${wait + ((i * 0.41) % 1.7)}s`);
    s.style.setProperty('--up', `${-26 - ((i * 23) % 38)}px`);
    at.append(s);
  }
}

function picture(name, locked) {
  const box = document.createElement('div');
  box.className = 'pic';
  const img = document.createElement('img');
  img.alt = '';
  img.src = art(name);
  box.append(img);
  if (locked) {
    const l = document.createElement('i');
    l.className = 'lock';
    box.append(l);
  }
  return box;
}

function action(label, enabled, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'act';
  b.disabled = !enabled;
  b.append(label);
  b.addEventListener('click', fn);
  return b;
}

function words(name, line) {
  const box = document.createElement('div');
  box.className = 'who';
  const b = document.createElement('b');
  b.textContent = name;
  const s = document.createElement('span');
  s.textContent = line;
  box.append(b, s);
  return box;
}

export function createUI(handlers) {
  const el = {
    app: $('app'),
    crest: $('crest'),
    score: $('score'),
    streak: $('streak'),
    streakValue: $('streak-value'),
    intro: $('intro'),
    toast: $('toast'),
    flyers: $('flyers'),
    purse: {
      prestige: $('purse-prestige'),
      wood: $('purse-wood'),
      stone: $('purse-stone'),
    },
    greet: $('greet'),
    menuGrail: $('menu-grail'),
    found: $('found'),
    won: $('won'),
    wonHome: $('won-home'),
    questNote: $('quest-note'),
    peopleNote: $('people-note'),
    villageName: $('village-name'),
    toVillage: $('to-village'),
    villageNote: $('village-note'),
    villageSparks: $('village-sparks'),
    land: $('land'),
    people: $('people'),
    roster: $('roster'),
    village: $('village'),
    villageTier: $('village-tier'),
    works: $('works'),
    results: $('results'),
    rWorld: $('r-world'),
    rScore: $('r-score'),
    rLabel: $('r-label'),
    rBest: $('r-best'),
    rStreak: $('r-streak'),
    rHaul: $('r-haul'),
    pausePanel: $('pause-panel'),
    settings: $('settings'),
    reset: $('reset-foot'),
    confirm: $('reset-confirm'),
    debug: $('debug'),
  };

  const stage = createMenuStage($('menu-hero'), $('banner'));
  let shownScore = -1;
  let shownStreak = -1;
  let toastTimer = 0;
  let calm = false;
  let homeTimer = 0;
  const purse = { wood: 0, stone: 0, prestige: 0 };
  const inFlight = new Set();
  const show = (node, on) => {
    node.hidden = !on;
  };

  const on = (id, fn) => $(id).addEventListener('click', fn);
  on('crest', () => handlers.onCrest());
  on('to-quest', () => handlers.onQuest());
  on('to-people', () => handlers.onPeople());
  on('to-village', () => handlers.onVillage());
  on('people-back', () => handlers.onBack());
  on('village-back', () => handlers.onBack());
  on('again', () => handlers.onAgain());
  on('to-hall', () => handlers.onHall());
  on('won-home', () => handlers.onHall());
  on('resume', () => handlers.onResume());
  on('restart', () => handlers.onRestart());
  on('leave', () => handlers.onLeave());
  on('settings-back', () => handlers.onSettingsBack());
  for (const id of ['p-sound', 'opt-sound']) on(id, () => handlers.onSound());
  for (const id of ['p-music', 'opt-music']) on(id, () => handlers.onMusic());
  for (const [name, handler] of [['sound', 'onSoundLevel'], ['music', 'onMusicLevel']]) {
    for (const at of ['p', 'opt']) {
      const bar = $(`${at}-${name}-level`);
      bar.addEventListener('input', () => handlers[handler](Number(bar.value) / 100, false));
      bar.addEventListener('change', () => handlers[handler](Number(bar.value) / 100, true));
    }
  }
  for (const id of ['p-motion', 'opt-motion']) on(id, () => handlers.onMotion());
  on('opt-reset', () => {
    show(el.reset, false);
    show(el.confirm, true);
    $('reset-no').focus();
  });
  on('reset-no', () => {
    show(el.confirm, false);
    show(el.reset, true);
  });
  on('reset-yes', () => {
    handlers.onReset();
    show(el.confirm, false);
    show(el.reset, true);
  });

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

  function setPurseValue(res, v) {
    purse[res] = v;
    el.purse[res].querySelector('b').textContent = String(v);
  }

  function bumpCoin(res) {
    const node = el.purse[res];
    node.classList.remove('bump');
    void node.offsetWidth;
    node.classList.add('bump');
  }

  function sheetMode(onSheet) {
    el.app.classList.toggle('on-sheet', onSheet);
  }

  return {
    setScreen(name) {
      el.app.classList.toggle('on-menu', name === 'menu');
      $('crest').setAttribute('aria-label', name === 'menu' ? 'Settings' : 'Pause');
      el.app.classList.toggle('on-play', name === 'play');
      el.app.classList.toggle('on-page', name === 'people' || name === 'village');
      el.app.classList.toggle('on-people', name === 'people');
      el.app.classList.toggle('on-village', name === 'village');
      show(el.people, name === 'people');
      show(el.village, name === 'village');
      if (name !== 'play') {
        show(el.intro, false);
        show(el.streak, false);
        shownStreak = -1;
      }
    },

    setScore(n) {
      if (n === shownScore) return;
      el.score.textContent = String(n);
      if (shownScore >= 0 && n > shownScore) {
        el.score.classList.remove('bump');
        void el.score.offsetWidth;
        el.score.classList.add('bump');
      }
      shownScore = n;
    },

    setStreak(n, rally) {
      const v = n >= 2 ? n : 0;
      el.streak.classList.toggle('rally', !!rally);
      if (v === shownStreak) return;
      shownStreak = v;
      show(el.streak, v >= 2);
      el.streakValue.textContent = String(v);
    },

    setInk(ink) {
      document.documentElement.style.setProperty('--ink', ink);
    },

    setCalm(value) {
      calm = value;
      el.app.classList.toggle('calm', value);
    },

    showIntro(value) {
      show(el.intro, value);
    },

    setPurse(values) {
      for (const f of inFlight) {
        f.anim.cancel();
        f.node.remove();
      }
      inFlight.clear();
      for (const res of ['wood', 'stone', 'prestige']) setPurseValue(res, values[res] || 0);
    },

    // A token rises from where it was found, then flies to its counter and is counted on arrival.
    fly(res, from, count = 1) {
      const target = el.purse[res].querySelector('.tok');
      const host = el.flyers.getBoundingClientRect();
      const n = Math.min(count, 4);
      for (let i = 0; i < n; i++) {
        if (calm || !from) {
          setPurseValue(res, purse[res] + 1);
          bumpCoin(res);
          continue;
        }
        const node = tok(res);
        node.classList.add('fly');
        el.flyers.append(node);
        const r = target.getBoundingClientRect();
        const tx = r.left - host.left;
        const ty = r.top - host.top;
        const sx = from.x - 10 + (i - (n - 1) / 2) * 14;
        const sy = from.y - 8;
        const anim = node.animate([
          { transform: `translate(${sx}px, ${sy}px) scale(0.4)`, offset: 0 },
          { transform: `translate(${sx}px, ${sy - 46}px) scale(1.35)`, offset: 0.32, easing: 'cubic-bezier(0.55, 0, 0.8, 0.25)' },
          { transform: `translate(${sx}px, ${sy - 50}px) scale(1.25)`, offset: 0.42, easing: 'cubic-bezier(0.5, 0, 0.75, 0)' },
          { transform: `translate(${tx}px, ${ty}px) scale(0.9)`, offset: 1 },
        ], { duration: 720, delay: i * 90, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'both' });
        const entry = { anim, node };
        inFlight.add(entry);
        anim.onfinish = () => {
          inFlight.delete(entry);
          node.remove();
          setPurseValue(res, purse[res] + 1);
          bumpCoin(res);
        };
      }
    },

    toast(text) {
      el.toast.textContent = text;
      show(el.toast, true);
      el.toast.style.animation = 'none';
      void el.toast.offsetWidth;
      el.toast.style.animation = '';
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => show(el.toast, false), 1900);
    },

    renderMenu({ heroId, heroName, best, grail, justWon, tier, tierName, toBuild, calls, evening, ready }) {
      show(el.menuGrail, grail);
      stage.setHero(heroId);
      el.greet.textContent = justWon ? `You did it, ${heroName}!` : `${evening ? 'Good even' : 'Good morrow'}, ${heroName}`;
      el.questNote.textContent = best > 0 ? `Best ${best}` : '';
      el.villageName.textContent = tierName;
      // The Hamlet has the windmill; every rank after it shows its own hall.
      el.toVillage.style.setProperty('--badge', `url("${art(tier > 0 ? `badge-place-${tier}` : 'badge-village')}")`);
      if (calls && !el.villageSparks.childElementCount) sparkle(el.villageSparks, 18, 0);
      show(el.villageSparks, calls);
      el.peopleNote.textContent = ready > 0 ? String(ready) : '';
      show(el.peopleNote, ready > 0);
      el.villageNote.textContent = toBuild > 0 ? String(toBuild) : '';
      show(el.villageNote, toBuild > 0);
    },

    drawMenu(now) {
      stage.draw(now, calm);
    },

    renderPeople(rows) {
      el.roster.replaceChildren();
      for (const r of rows) {
        const joined = r.state === 'recruited';
        const li = document.createElement('li');
        li.classList.toggle('is-locked', !joined);
        li.classList.toggle('is-riding', r.riding);
        let line = r.riding ? 'Rideth with thee' : 'At thy service';
        if (r.state === 'locked') line = `Requireth the ${r.building}`;
        else if (r.state === 'short') line = lacking(r.short);
        else if (r.state === 'ready') line = 'Would join thee';
        li.append(picture(`hero-${r.id}`, !joined), words(r.name, line));
        if (joined) {
          // The whole line is the button.
          const pick = document.createElement('button');
          pick.type = 'button';
          pick.className = 'pick';
          pick.setAttribute('aria-label', r.name);
          pick.setAttribute('aria-pressed', String(r.riding));
          pick.addEventListener('click', () => handlers.onChoose(r.id));
          const t = document.createElement('i');
          t.className = 'riding';
          li.append(t, pick);
        } else {
          const b = action(`Recruit ${r.cost}`, r.state === 'ready', () => handlers.onRecruit(r.id));
          const mark = document.createElement('i');
          mark.className = 'mark';
          b.append(mark);
          li.append(b);
        }
        el.roster.append(li);
      }
    },

    // `fresh` is the id of whatever was just built, so it can spring up.
    renderVillage({ heroId, tier, tierName, next, have, works }, fresh = '') {
      el.villageTier.textContent = tierName;
      const homes = HOUSES.slice(0, tier);
      const built = works.filter((w) => w.state === 'built').map((w) => w.id);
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
      for (const w of works) if (w.state === 'built' && PLOTS[w.id]) stand(`b-${w.id}`, w.id);
      for (const t of TREES) el.land.append(sprite('d-tree', t));
      el.land.append(sprite(`hero-${heroId}`, [50.5, 71, 7.5], 'rider'));

      el.works.replaceChildren();
      const row = (pic, name, line, locked) => {
        const li = document.createElement('li');
        li.classList.toggle('is-locked', locked);
        li.append(picture(pic, locked), words(name, line));
        el.works.append(li);
        return li;
      };
      const hall = row(hallArt(tier), 'Town Hall', next ? `Grow to ${next.name}` : 'Thy Kingdom standeth', false);
      if (next) {
        hall.querySelector('.who').append(costLine(next.cost, have));
        hall.append(action('Enlarge', next.affordable, () => handlers.onUpgrade()));
      }
      for (const w of works) {
        const locked = w.state === 'locked';
        const line = locked ? `Requireth ${w.wants}` : w.note;
        const li = row(PLOTS[w.id] ? `b-${w.id}` : 'grail', w.name, line, locked);
        if (w.state === 'built') {
          const t = document.createElement('span');
          t.className = 'state-tag';
          t.textContent = 'Built';
          li.append(t);
          continue;
        }
        if (!locked) li.querySelector('.who').append(costLine(w.cost, have));
        const b = action('Build', w.state === 'ready', () => handlers.onBuild(w.id));
        // The Beacon's chime sounds alone, without the tick of a button.
        if (w.id === 'beacon') b.dataset.quiet = 'true';
        li.append(b);
      }
    },

    showResults({ world, score, best, topStreak, isBest, haul }) {
      el.rWorld.textContent = world;
      el.rScore.textContent = String(score);
      el.rScore.classList.toggle('is-long', score > 999);
      el.rBest.textContent = String(best);
      el.rStreak.textContent = String(topStreak);
      el.rHaul.replaceChildren();
      for (const res of ['wood', 'stone', 'prestige']) {
        const s = document.createElement('span');
        s.append(String(haul[res] || 0), tok(res));
        el.rHaul.append(s);
      }
      el.rLabel.textContent = isBest ? 'New best' : 'Score';
      el.results.classList.toggle('is-best', isBest);
      show(el.settings, false);
      show(el.results, true);
      sheetMode(true);
    },

    showGrail(points) {
      $('found-points').textContent = `+${points}`;
      show(el.found, true);
      writeWon(el.won);
      show(el.won, true);
      clearTimeout(homeTimer);
      homeTimer = setTimeout(() => show(el.wonHome, true), HOME_AFTER);
    },

    showPause(value) {
      show(el.pausePanel, value);
      sheetMode(value);
    },

    showSettings(value) {
      show(el.settings, value);
      show(el.confirm, false);
      show(el.reset, true);
      sheetMode(value);
    },

    hidePanels() {
      show(el.found, false);
      show(el.won, false);
      clearTimeout(homeTimer);
      show(el.wonHome, false);
      show(el.results, false);
      show(el.settings, false);
      show(el.pausePanel, false);
      sheetMode(false);
    },

    setOptions({ sound, music, motion, soundLevel, musicLevel }) {
      for (const [name, on, level] of [['sound', sound, soundLevel], ['music', music, musicLevel]]) {
        for (const at of ['p', 'opt']) {
          const button = $(`${at}-${name}`);
          button.setAttribute('aria-pressed', String(on));
          button.textContent = on ? 'On' : 'Off';
          const bar = $(`${at}-${name}-level`);
          bar.value = String(Math.round(level * 100));
          bar.style.setProperty('--at', level);
          bar.classList.toggle('is-off', !on);
        }
      }
      for (const id of ['p-motion', 'opt-motion']) {
        $(id).setAttribute('aria-pressed', String(motion));
        $(id).querySelector('.state').textContent = motion ? 'Full' : 'Less';
      }
    },

    debug(text) {
      el.debug.hidden = false;
      el.debug.textContent = text;
    },
  };
}
