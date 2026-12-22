// DOM user interface: main menu, People, Quest, Village, HUD, settings, results, toasts.
import { HEROES, BUILDINGS, TIERS, MATERIALS, TEXT } from '../data.js';
import { ICON, matIcon } from './icons.js';
import { heroStatus, buildingStatus, hallStatus, tierOf, decreeText } from '../state.js';

const $ = (sel, root = document) => root.querySelector(sel);
const fmt = (n) => (n >= 10000 ? (n / 1000).toFixed(1) + 'k' : String(Math.floor(n)));
const costChips = (cost, save) => Object.entries(cost || {}).map(([k, v]) => {
  const have = k === 'prestige' ? save.prestige : save.mats[k];
  return `<span class="chip cost ${have >= v ? '' : 'short'}">${matIcon(k)}${v}</span>`;
}).join('');

export function createUI(h) {
  const root = $('#ui');
  root.innerHTML = TEMPLATE;
  const screens = { menu: $('#screen-menu'), people: $('#screen-people'), quest: $('#screen-quest'), village: $('#screen-village'), game: $('#hud') };
  let current = 'menu';
  let portraits = {};
  const click = (fn) => (e) => { e.stopPropagation(); h.sfx?.(); fn(e); };

  // nav buttons
  root.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav) { e.stopPropagation(); h.sfx?.(); h.onNav(nav.dataset.nav); }
  });
  $('#btn-settings').addEventListener('click', click(() => h.onOpenSettings(false)));
  $('#btn-pause').addEventListener('click', click(() => h.onPause()));
  $('#btn-pause').addEventListener('pointerdown', (e) => e.stopPropagation());
  $('#btn-venture').addEventListener('click', click(() => h.onPlay()));

  // ---------- settings ----------
  const settingsEl = $('#modal-settings');
  function bindSettings() {
    settingsEl.querySelectorAll('[data-set]').forEach((el) => {
      const key = el.dataset.set;
      const ev = el.type === 'range' ? 'input' : 'change';
      el.addEventListener(ev, () => {
        const v = el.type === 'range' ? Number(el.value) / 100 : el.type === 'checkbox' ? el.checked : el.value;
        h.onSetting(key, v);
      });
    });
    settingsEl.querySelectorAll('[data-quality]').forEach((b) => b.addEventListener('click', click(() => { h.onSetting('quality', b.dataset.quality); syncSettings(h.getSave().settings); })));
    $('#set-resume').addEventListener('click', click(() => h.onResume()));
    $('#set-abandon').addEventListener('click', click(() => h.onAbandon()));
    $('#set-reset').addEventListener('click', click(async () => { if (await confirm('Wilt thou truly cast away all thy progress? This cannot be undone.')) h.onReset(); }));
  }
  function syncSettings(s) {
    settingsEl.querySelector('[data-set=sfx]').value = Math.round(s.sfx * 100);
    settingsEl.querySelector('[data-set=music]').value = Math.round(s.music * 100);
    settingsEl.querySelector('[data-set=haptics]').checked = s.haptics;
    settingsEl.querySelector('[data-set=reducedMotion]').checked = s.reducedMotion;
    settingsEl.querySelector('[data-set=hints]').checked = s.hints;
    settingsEl.querySelectorAll('[data-quality]').forEach((b) => b.classList.toggle('on', b.dataset.quality === s.quality));
  }
  bindSettings();

  function confirm(text) {
    const m = $('#modal-confirm');
    $('#confirm-text', m).textContent = text;
    open(m);
    return new Promise((res) => {
      const done = (v) => () => { close(m); res(v); };
      $('#confirm-yes', m).onclick = done(true);
      $('#confirm-no', m).onclick = done(false);
    });
  }
  function open(m) { m.classList.add('open'); m.setAttribute('aria-hidden', 'false'); }
  function close(m) { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); }

  // ---------- HUD ----------
  const hud = {
    shown: {}, chips: {},
    setup(mats, save) {
      const box = $('#counters');
      box.innerHTML = '';
      hud.chips = {}; hud.shown = {};
      for (const m of [...mats, 'prestige']) {
        const chip = document.createElement('div');
        chip.className = 'counter'; chip.dataset.mat = m;
        hud.shown[m] = m === 'prestige' ? save.prestige : save.mats[m];
        chip.innerHTML = `${matIcon(m)}<b>${fmt(hud.shown[m])}</b>`;
        box.appendChild(chip); hud.chips[m] = chip;
      }
      $('#streak').className = '';
      $('#score').textContent = '0';
    },
    setScore(n, bump = false) {
      const el = $('#score'); el.textContent = n;
      if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    },
    setStreak(n) {
      const el = $('#streak');
      if (n >= 1) { el.innerHTML = `Perfect <b>×${n}</b>`; el.className = 'on'; void el.offsetWidth; el.classList.add('pop'); }
      else el.className = '';
    },
    hint(text) { const el = $('#hint'); if (text) { el.textContent = text; el.classList.add('on'); } else el.classList.remove('on'); },
    /** Icon pops up at (x,y), then flies into its counter, which then ticks up. */
    fly(mat, x, y, amount, { delay = 0, onArrive } = {}) {
      const chip = hud.chips[mat] || $(`#menu-res [data-mat=${mat}]`);
      const layer = $('#flyers');
      const count = Math.min(amount, 5);
      for (let i = 0; i < count; i++) {
        const el = document.createElement('div');
        el.className = 'flyer';
        el.innerHTML = ICON[mat];
        el.style.left = x + 'px'; el.style.top = y + 'px';
        layer.appendChild(el);
        const target = chip ? chip.querySelector('.ico').getBoundingClientRect() : { left: innerWidth - 40, top: 20, width: 24, height: 24 };
        const tx = target.left + target.width / 2 - x, ty = target.top + target.height / 2 - y;
        const spread = (i - (count - 1) / 2) * 26;
        const anim = el.animate([
          { transform: 'translate(-50%,-50%) scale(0.2)', opacity: 0 },
          { transform: `translate(calc(-50% + ${spread}px),calc(-50% - 60px)) scale(1.35)`, opacity: 1, offset: 0.3 },
          { transform: `translate(calc(-50% + ${spread}px),calc(-50% - 70px)) scale(1.2)`, opacity: 1, offset: 0.45 },
          { transform: `translate(calc(-50% + ${tx}px),calc(-50% + ${ty}px)) scale(0.55)`, opacity: 0.9 },
        ], { duration: 950, delay: delay + i * 90, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' });
        anim.onfinish = () => {
          el.remove();
          if (i === count - 1) {
            hud.shown[mat] = (hud.shown[mat] || 0) + amount;
            if (chip) {
              chip.querySelector('b').textContent = fmt(hud.shown[mat]);
              chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump');
            }
            onArrive?.();
          }
        };
      }
    },
    popup(text, x, y, cls = '') {
      const el = document.createElement('div');
      el.className = 'popup ' + cls; el.textContent = text;
      el.style.left = x + 'px'; el.style.top = y + 'px';
      $('#flyers').appendChild(el);
      el.addEventListener('animationend', () => el.remove());
    },
  };

  function toast(html, cls = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + cls; el.innerHTML = html;
    $('#toasts').appendChild(el);
    setTimeout(() => el.classList.add('out'), 2200);
    setTimeout(() => el.remove(), 2700);
    return el;
  }

  // ---------- screens ----------
  function show(name) {
    current = name;
    for (const [k, el] of Object.entries(screens)) el.classList.toggle('active', k === name);
    document.body.dataset.screen = name;
  }

  function resBar(save) {
    return ['wood', 'stone', 'gold', 'prestige'].map((m) =>
      `<div class="counter" data-mat="${m}" title="${MATERIALS[m].name}">${matIcon(m)}<b>${fmt(m === 'prestige' ? save.prestige : save.mats[m])}</b></div>`).join('');
  }

  function renderMenu(save) {
    const hero = HEROES.find((x) => x.id === save.hero);
    const tier = tierOf(save);
    $('#menu-res').innerHTML = resBar(save);
    $('#menu-realm').textContent = `The ${tier.name} of Camelot`;
    $('#menu-hero-name').textContent = hero.name;
    $('#menu-hero-title').textContent = hero.title;
    $('#menu-best').innerHTML = save.stats.runs ? `Best score: <b>${save.best}</b>` : 'No quest yet undertaken';
    const canRecruit = HEROES.some((x) => heroStatus(save, x) === 'ready');
    const canBuild = BUILDINGS.some((b) => buildingStatus(save, b) === 'ready') || hallStatus(save).state === 'ready';
    $('#nav-people').classList.toggle('badge', canRecruit);
    $('#nav-village').classList.toggle('badge', canBuild);
  }

  function heroCard(save, x) {
    const st = heroStatus(save, x);
    const sil = st === 'owned' ? '' : 'sil';
    const sel = save.hero === x.id;
    let foot = '';
    if (st === 'owned') foot = sel ? `<span class="tag sel">${ICON.check} Questing</span>` : `<button class="btn small" data-act="select" data-id="${x.id}">Choose</button>`;
    else if (st === 'ready') foot = `<button class="btn small gold" data-act="recruit" data-id="${x.id}">Recruit ${costChips({ prestige: x.prestige }, save)}</button>`;
    else if (st === 'poor') foot = `<div class="req ok">${ICON.check} ${x.reqText}</div><button class="btn small" disabled>Recruit ${costChips({ prestige: x.prestige }, save)}</button>`;
    else if (st === 'locked') foot = `<div class="req">${ICON.lock} ${x.reqText}</div><div class="needs">then ${costChips({ prestige: x.prestige }, save)}</div>`;
    else foot = `<div class="req rumour">${x.reqText}</div>`;
    const gathers = x.mats ? `<div class="gathers">Gathereth ${x.mats.map(matIcon).join('')}</div>` : `<div class="gathers">Rumoured</div>`;
    const img = portraits[x.id] ? `<img src="${portraits[x.id]}" alt="" class="${sil}">` : `<div class="ph ${sil}"></div>`;
    return `<article class="card hero-card ${sel ? 'selected' : ''} ${st}" data-id="${x.id}">
      <div class="portrait">${img}</div>
      <h3>${st === 'future' ? '???' : x.name}</h3>
      <p class="title">${st === 'future' ? x.name : x.title}</p>
      ${gathers}
      <div class="foot">${foot}</div></article>`;
  }

  function renderPeople(save) {
    $('#people-res').innerHTML = resBar(save);
    const list = $('#people-list');
    list.innerHTML = HEROES.map((x) => heroCard(save, x)).join('');
    list.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', click(() => {
      if (b.dataset.act === 'recruit') h.onRecruit(b.dataset.id); else h.onSelectHero(b.dataset.id);
    })));
    list.querySelectorAll('.hero-card.owned').forEach((c) => c.addEventListener('click', () => { if (h.getSave().hero !== c.dataset.id) { h.sfx?.(); h.onSelectHero(c.dataset.id); } }));
  }

  function renderQuest(save, decreeProgress = null) {
    const hero = HEROES.find((x) => x.id === save.hero);
    $('#quest-hero').innerHTML = `
      <div class="portrait">${portraits[hero.id] ? `<img src="${portraits[hero.id]}" alt="">` : ''}</div>
      <div><h3>${hero.name}</h3><p class="title">${hero.title}</p>
      <p class="bio">${hero.bio}</p>
      <div class="gathers">Seeketh ${hero.mats.map((m) => `${matIcon(m)} ${MATERIALS[m].name}`).join(' ')}</div>
      <button class="btn small" data-nav="people">Choose another</button></div>`;
    $('#quest-best').innerHTML = `Thy best: <b>${save.best}</b> · Quests undertaken: <b>${save.stats.runs}</b>`;
    $('#decrees').innerHTML = save.decrees.map((d) => `
      <li class="decree"><span class="seal"></span><span class="txt">${decreeText(d)}</span>
      <span class="chip reward">+${d.reward * (save.buildings.roundTable ? 2 : 1)} ${matIcon('prestige')}</span></li>`).join('');
  }

  function renderVillage(save) {
    const tier = tierOf(save);
    $('#village-title').textContent = `The ${tier.name} of Camelot`;
    $('#village-pips').innerHTML = TIERS.map((t) => `<span class="pip ${save.hall >= t.lvl ? 'on' : ''}" title="${t.name}">${t.name}</span>`).join('');
    $('#village-res').innerHTML = resBar(save);
    const hs = hallStatus(save);
    let hallFoot;
    if (hs.state === 'max') hallFoot = `<span class="tag sel">${ICON.check} A Kingdom in full!</span>`;
    else if (hs.state === 'locked') hallFoot = `<div class="req">${ICON.lock} ${hs.reason}</div>`;
    else hallFoot = `<div class="costs">${costChips(hs.next.cost, save)}</div><button class="btn small ${hs.state === 'ready' ? 'gold' : ''}" data-act="hall" ${hs.state === 'ready' ? '' : 'disabled'}>Raise to ${hs.next.name}</button>`;
    const hall = `<article class="card bcard hall" data-focus="hall">
      <div class="bicon">${ICON.village}</div>
      <div class="bbody"><h3>${tier.hall} <span class="lvl">Lv ${save.hall}</span></h3>
      <p>The heart of thy realm. Raise it to grow from ${TIERS.map((t) => t.name).join(' → ')}.</p>
      <div class="foot">${hallFoot}</div></div></article>`;
    const cards = BUILDINGS.map((b) => {
      const st = buildingStatus(save, b);
      let foot;
      if (st === 'built') foot = `<span class="tag sel">${ICON.check} Built</span>`;
      else if (st === 'locked') foot = `<div class="req">${ICON.lock} Requireth a ${TIERS[b.tier - 1].name}</div>`;
      else foot = `<div class="costs">${costChips(b.cost, save)}</div><button class="btn small ${st === 'ready' ? 'gold' : ''}" data-act="build" data-id="${b.id}" ${st === 'ready' ? '' : 'disabled'}>${ICON.hammer} Build</button>`;
      return `<article class="card bcard ${st}" data-focus="${b.id}">
        <div class="bicon">${st === 'built' ? ICON.check : st === 'locked' ? ICON.lock : ICON.hammer}</div>
        <div class="bbody"><h3>${b.name}</h3><p>${b.perk}</p><div class="foot">${foot}</div></div></article>`;
    }).join('');
    const list = $('#village-list');
    list.innerHTML = hall + cards;
    list.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', click(() => {
      if (b.dataset.act === 'hall') h.onUpgradeHall(); else h.onBuild(b.dataset.id);
    })));
    list.querySelectorAll('[data-focus]').forEach((c) => c.addEventListener('click', () => h.onFocusBuilding(c.dataset.focus)));
  }

  function showResults(r) {
    const m = $('#modal-results');
    $('#res-title').textContent = r.newBest ? TEXT.newBest : TEXT.fallen[Math.floor(Math.random() * TEXT.fallen.length)];
    $('#res-score').textContent = r.score;
    $('#res-best').innerHTML = `Best: <b>${r.best}</b>`;
    const goods = Object.entries(r.gathered).filter(([, v]) => v > 0).map(([k, v]) => `<span class="chip">${matIcon(k)}+${v}</span>`).join('');
    const pr = r.prestige ? `<span class="chip">${matIcon('prestige')}+${r.prestige}</span>` : '';
    $('#res-goods').innerHTML = goods || pr ? goods + pr : '<em>No goods this time. Courage!</em>';
    $('#res-stats').innerHTML = `<span>Hops <b>${r.hops}</b></span><span>Perfects <b>${r.perfects}</b></span><span>Best streak <b>${r.maxStreak}</b></span><span>Arches <b>${r.arches}</b></span>`;
    $('#res-decrees').innerHTML = r.decrees.map((d) => `<li>${ICON.check} ${decreeText(d)} <b>+${d.reward}</b></li>`).join('');
    m.classList.toggle('best', r.newBest);
    open(m);
    $('#res-again').onclick = click(() => { close(m); h.onPlay(); });
    $('#res-home').onclick = click(() => { close(m); h.onNav('menu'); });
  }

  return {
    show, get current() { return current; }, hud, toast, confirm,
    renderMenu, renderPeople, renderQuest, renderVillage, showResults,
    setPortraits(p) { portraits = p; },
    openSettings(inGame, save) {
      syncSettings(save.settings);
      settingsEl.classList.toggle('in-game', inGame);
      $('#set-title').textContent = inGame ? 'Thou hast paused' : 'The Royal Settings';
      $('#set-resume').textContent = inGame ? 'Resume the Quest' : 'Close';
      open(settingsEl);
    },
    closeSettings() { close(settingsEl); },
    closeResults() { close($('#modal-results')); },
    isModalOpen() { return !!root.querySelector('.modal.open'); },
  };
}

const TEMPLATE = `
<div id="hud" class="screen">
  <button id="btn-pause" class="cute-btn" aria-label="Pause and settings"><span class="crown">${ICON.crownTiny}</span>${ICON.pause}</button>
  <div id="score-wrap"><div id="score">0</div><div id="streak"></div></div>
  <div id="counters"></div>
  <div id="hint"></div>
</div>

<section id="screen-menu" class="screen active">
  <div class="topbar">
    <button id="btn-settings" class="cute-btn" aria-label="Settings"><span class="crown">${ICON.crownTiny}</span>${ICON.gear}</button>
    <div id="menu-res" class="resbar"></div>
  </div>
  <header class="title-block">
    <h1 class="logo"><span>Lance</span><i>-a-</i><span>Hop</span></h1>
    <div class="ribbon">${TEXT.tagline}</div>
    <div id="menu-realm" class="realm"></div>
  </header>
  <div class="hero-plaque">
    <div id="menu-hero-name" class="name"></div>
    <div id="menu-hero-title" class="sub"></div>
    <div id="menu-best" class="best"></div>
  </div>
  <nav class="main-nav">
    <button id="nav-people" class="nav-btn" data-nav="people">${ICON.people}<b>People</b><small>${TEXT.menu.people}</small></button>
    <button id="nav-quest" class="nav-btn primary" data-nav="quest">${ICON.quest}<b>Quest</b><small>${TEXT.menu.quest}</small></button>
    <button id="nav-village" class="nav-btn" data-nav="village">${ICON.village}<b>Village</b><small>${TEXT.menu.village}</small></button>
  </nav>
</section>

<section id="screen-people" class="screen sheet-screen">
  <header class="sheet-head">
    <button class="cute-btn back" data-nav="menu" aria-label="Back">${ICON.back}</button>
    <div><h2>Thy People</h2><p class="sub">Recruit heroes with Prestige won beneath the royal arches.</p></div>
  </header>
  <div id="people-res" class="resbar center"></div>
  <div id="people-list" class="grid"></div>
</section>

<section id="screen-quest" class="screen sheet-screen">
  <header class="sheet-head">
    <button class="cute-btn back" data-nav="menu" aria-label="Back">${ICON.back}</button>
    <div><h2>The Quest Board</h2><p class="sub">Choose thy champion and hear the King's decrees.</p></div>
  </header>
  <div id="quest-hero" class="card quest-hero"></div>
  <div class="card decree-card">
    <h3>Royal Decrees</h3>
    <ul id="decrees"></ul>
    <p class="fine">Fulfil a decree within a single quest to earn Prestige. New decrees grow ever bolder.</p>
  </div>
  <p id="quest-best" class="quest-best"></p>
  <button id="btn-venture" class="btn big gold">Venture Forth!</button>
</section>

<section id="screen-village" class="screen village-screen">
  <header class="sheet-head floating">
    <button class="cute-btn back" data-nav="menu" aria-label="Back">${ICON.back}</button>
    <div><h2 id="village-title"></h2><div id="village-pips" class="pips"></div></div>
  </header>
  <div class="village-sheet">
    <div id="village-res" class="resbar center"></div>
    <div id="village-list"></div>
  </div>
</section>

<div id="modal-settings" class="modal" aria-hidden="true">
  <div class="card dialog">
    <h2 id="set-title">Settings</h2>
    <label class="row"><span>Sound effects</span><input type="range" min="0" max="100" data-set="sfx"></label>
    <label class="row"><span>Music</span><input type="range" min="0" max="100" data-set="music"></label>
    <label class="row"><span>Haptics</span><input type="checkbox" class="toggle" data-set="haptics"></label>
    <label class="row"><span>Reduced motion</span><input type="checkbox" class="toggle" data-set="reducedMotion"></label>
    <label class="row"><span>Show hints</span><input type="checkbox" class="toggle" data-set="hints"></label>
    <div class="row"><span>Graphics</span><div class="seg"><button data-quality="fancy">Fancy</button><button data-quality="swift">Swift</button></div></div>
    <div class="actions">
      <button id="set-resume" class="btn gold">Resume</button>
      <button id="set-abandon" class="btn only-game">Abandon Quest</button>
      <button id="set-reset" class="btn danger only-menu">Reset all progress</button>
    </div>
  </div>
</div>

<div id="modal-results" class="modal" aria-hidden="true">
  <div class="card dialog results">
    <h2 id="res-title"></h2>
    <div id="res-score" class="big-score"></div>
    <div id="res-best" class="best"></div>
    <div id="res-goods" class="goods"></div>
    <div id="res-stats" class="stats"></div>
    <ul id="res-decrees" class="res-decrees"></ul>
    <div class="actions">
      <button id="res-again" class="btn gold big">Hop Again</button>
      <button id="res-home" class="btn">Return to Court</button>
    </div>
  </div>
</div>

<div id="modal-confirm" class="modal" aria-hidden="true">
  <div class="card dialog">
    <h2>Art thou certain?</h2>
    <p id="confirm-text"></p>
    <div class="actions"><button id="confirm-no" class="btn">Nay</button><button id="confirm-yes" class="btn danger">Aye</button></div>
  </div>
</div>
<div id="toasts"></div>
<div id="flyers"></div>
`;
