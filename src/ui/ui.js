// Screens, HUD and sheets. The game talks to this module only through the API it returns.

import { art } from './art.js';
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

// Where each building stands in the painted village: foot point and width, in percent.
const PLOTS = {
  tower: [23, 59, 9.5], lumbermill: [28, 92, 14], stoneworks: [80, 62, 12.5], quarry: [81, 92, 14],
  bower: [24, 40, 9], tiltyard: [65.5, 80, 22], smithy: [42.5, 88, 13], stables: [56, 99, 15],
  vault: [35.5, 36, 10], keep: [66, 36, 14], roundTable: [78, 44, 13],
};
const COTTAGES = [[18, 75], [71, 99], [47, 27], [57, 27], [18, 95], [83, 74], [18, 52], [74, 28]];
const HALL = [50, 56, 24.5];

function sprite(name, [x, y, w], extra = '') {
  const img = document.createElement('img');
  img.alt = '';
  img.src = art(name);
  img.className = `stands ${extra}`;
  img.style.cssText = `left:${x}%;top:${y}%;width:${w}%;z-index:${Math.round(y)}`;
  return img;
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
    questNote: $('quest-note'),
    peopleNote: $('people-note'),
    villageName: $('village-name'),
    land: $('land'),
    people: $('people'),
    roster: $('roster'),
    village: $('village'),
    villageTier: $('village-tier'),
    works: $('works'),
    results: $('results'),
    rWorld: $('r-world'),
    rScore: $('r-score'),
    rBest: $('r-best'),
    rStreak: $('r-streak'),
    rHaul: $('r-haul'),
    pausePanel: $('pause-panel'),
    settings: $('settings'),
    reset: $('opt-reset'),
    confirm: $('reset-confirm'),
    debug: $('debug'),
  };

  const stage = createMenuStage($('menu-hero'), $('banner'));
  let shownScore = -1;
  let shownStreak = -1;
  let toastTimer = 0;
  let calm = false;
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
  on('resume', () => handlers.onResume());
  on('restart', () => handlers.onRestart());
  on('leave', () => handlers.onLeave());
  on('settings-back', () => handlers.onSettingsBack());
  for (const id of ['p-sound', 'opt-sound']) on(id, () => handlers.onSound());
  for (const id of ['p-music', 'opt-music']) on(id, () => handlers.onMusic());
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

    renderMenu({ heroId, heroName, best, tierName, evening, ready }) {
      stage.setHero(heroId);
      el.greet.textContent = `${evening ? 'Good even' : 'Good morrow'}, ${heroName}`;
      el.questNote.textContent = best > 0 ? `Best ${best}` : '';
      el.villageName.textContent = tierName;
      el.peopleNote.textContent = ready > 0 ? String(ready) : '';
      show(el.peopleNote, ready > 0);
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
        if (r.riding) {
          const t = document.createElement('i');
          t.className = 'riding';
          li.append(t);
        } else if (joined) {
          li.append(action('Ride', true, () => handlers.onChoose(r.id)));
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

    // `fresh` is the id of whatever was just raised, so it can spring up.
    renderVillage({ heroId, tier, tierName, cottages, next, have, works }, fresh = '') {
      el.villageTier.textContent = tierName;
      el.land.replaceChildren();
      if (tier > 0) el.land.append(sprite('b-townHall', [HALL[0], HALL[1] + tier * 0.8, HALL[2] * (1 + tier * 0.07)], fresh === 'hall' ? 'springs' : ''));
      COTTAGES.slice(0, cottages).forEach(([x, y], i) => el.land.append(sprite('b-townHall', [x, y, 8], fresh === 'hall' && i >= cottages - 2 ? 'springs' : '')));
      for (const w of works) if (w.state === 'built') el.land.append(sprite(`b-${w.id}`, PLOTS[w.id], fresh === w.id ? 'springs' : ''));
      el.land.append(sprite(`hero-${heroId}`, [36.5, 58.5, 6.4], 'rider'));

      el.works.replaceChildren();
      const row = (id, name, line, locked) => {
        const li = document.createElement('li');
        li.classList.toggle('is-locked', locked);
        li.append(picture(`b-${id}`, locked), words(name, line));
        el.works.append(li);
        return li;
      };
      const hall = row('townHall', 'Town Hall', next ? `Grow to ${next.name}` : 'Thy Kingdom standeth', false);
      if (next) {
        hall.querySelector('.who').append(costLine(next.cost, have));
        hall.append(action('Enlarge', next.affordable, () => handlers.onUpgrade()));
      }
      for (const w of works) {
        const locked = w.state === 'locked';
        const line = locked ? `Requireth ${w.wants}` : w.note;
        const li = row(w.id, w.name, line, locked);
        if (w.state === 'built') {
          const t = document.createElement('span');
          t.className = 'state-tag';
          t.textContent = 'Raised';
          li.append(t);
          continue;
        }
        if (!locked) li.querySelector('.who').append(costLine(w.cost, have));
        li.append(action('Raise', w.state === 'ready', () => handlers.onBuild(w.id)));
      }
    },

    showResults({ world, score, best, topStreak, isBest, haul }) {
      el.rWorld.textContent = world;
      el.rScore.textContent = String(score);
      el.rBest.textContent = String(best);
      el.rStreak.textContent = String(topStreak);
      el.rHaul.replaceChildren();
      let any = false;
      for (const res of ['wood', 'stone', 'prestige']) {
        if (!haul[res]) continue;
        any = true;
        const s = document.createElement('span');
        s.append(String(haul[res]), tok(res));
        el.rHaul.append(s);
      }
      if (!any) el.rHaul.textContent = 'Naught';
      el.results.classList.toggle('is-best', isBest);
      show(el.settings, false);
      show(el.results, true);
      sheetMode(true);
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
      show(el.results, false);
      show(el.settings, false);
      show(el.pausePanel, false);
      sheetMode(false);
    },

    setOptions({ sound, music, motion }) {
      for (const id of ['p-sound', 'opt-sound']) {
        $(id).setAttribute('aria-pressed', String(sound));
        $(id).querySelector('.state').textContent = sound ? 'On' : 'Off';
      }
      for (const id of ['p-music', 'opt-music']) {
        $(id).setAttribute('aria-pressed', String(music));
        $(id).querySelector('.state').textContent = music ? 'On' : 'Off';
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
