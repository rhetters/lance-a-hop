// Screens, HUD and sheets. The game talks to this module only through the API it returns.

const $ = (id) => document.getElementById(id);
const RES_NAME = { wood: 'wood', stone: 'stone', prestige: 'prestige' };

function tok(res) {
  const i = document.createElement('i');
  i.className = `tok tok-${res}`;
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
    villageNote: $('village-note'),
    people: $('people'),
    roster: $('roster'),
    village: $('village'),
    villageTier: $('village-tier'),
    hall: $('hall'),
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

    renderMenu({ heroName, best, tierName, evening, ready }) {
      el.greet.textContent = `${evening ? 'Good even' : 'Good morrow'}, ${heroName}`;
      el.questNote.textContent = best > 0 ? `Best ${best}` : '';
      el.villageNote.textContent = `Now a ${tierName}`;
      el.peopleNote.textContent = ready > 0 ? `${ready} may join` : '';
    },

    renderPeople(rows, portraits) {
      el.roster.replaceChildren();
      for (const r of rows) {
        const li = document.createElement('li');
        li.classList.toggle('is-locked', r.state === 'locked');
        li.classList.toggle('is-riding', r.riding);
        const p = portraits[r.id];
        if (p) {
          const img = document.createElement('img');
          img.alt = '';
          img.src = r.state === 'locked' || r.state === 'short' || r.state === 'ready' ? p.dark : p.color;
          li.append(img);
        } else {
          const ph = document.createElement('div');
          ph.className = 'noimg';
          li.append(ph);
        }
        const who = document.createElement('div');
        who.className = 'who';
        const name = document.createElement('b');
        name.textContent = r.name;
        const line = document.createElement('span');
        if (r.state === 'locked') line.textContent = `Requireth the ${r.building}`;
        else if (r.state === 'short') line.textContent = lacking(r.short);
        else line.textContent = r.perk;
        who.append(name, line);
        li.append(who);
        if (r.riding) {
          const t = document.createElement('span');
          t.className = 'state-tag';
          t.textContent = 'Riding';
          li.append(t);
        } else if (r.state === 'recruited') {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'act act-quiet';
          b.textContent = 'Ride';
          b.addEventListener('click', () => handlers.onChoose(r.id));
          li.append(b);
        } else {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'act';
          b.disabled = r.state !== 'ready';
          b.append('Recruit', document.createTextNode(` ${r.cost}`), tok('prestige'));
          b.addEventListener('click', () => handlers.onRecruit(r.id));
          li.append(b);
        }
        el.roster.append(li);
      }
    },

    renderVillage({ tierName, next, have, works }) {
      el.villageTier.textContent = tierName;
      el.hall.replaceChildren();
      const label = document.createElement('b');
      if (next) {
        label.textContent = `Town Hall: grow to ${next.name}`;
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'act';
        b.textContent = 'Enlarge';
        b.disabled = !next.affordable;
        b.addEventListener('click', () => handlers.onUpgrade());
        el.hall.append(label, b, costLine(next.cost, have));
      } else {
        label.textContent = 'Thy Kingdom standeth';
        el.hall.append(label);
      }
      el.works.replaceChildren();
      for (const w of works) {
        const li = document.createElement('li');
        li.classList.toggle('is-locked', w.state === 'locked');
        const name = document.createElement('b');
        name.textContent = w.name;
        li.append(name);
        if (w.state === 'built') {
          const t = document.createElement('span');
          t.className = 'state-tag';
          t.textContent = 'Raised';
          li.append(t);
        } else {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'act';
          b.textContent = 'Raise';
          b.disabled = w.state !== 'ready';
          b.addEventListener('click', () => handlers.onBuild(w.id));
          li.append(b);
        }
        const note = document.createElement('div');
        note.className = 'note';
        if (w.state === 'locked') note.textContent = `Wanteth a ${w.tierName}`;
        else if (w.state !== 'built') note.append(costLine(w.cost, have));
        else note.textContent = w.houses ? `Home of ${w.houses}` : '';
        li.append(note);
        el.works.append(li);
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
