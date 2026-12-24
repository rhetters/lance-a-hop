// Screens, HUD and sheets. The game talks to this module only through the API it returns.

import { art } from './art.js';
import { PLOTS, TREES, HOUSES, SPIRE, hallArt, hallPlot } from './plots.js';
import { drawRoads } from './roads.js';
import { createMenuStage } from './menu-stage.js';
import { TIDINGS, GIFT_LINK } from './notices.js';
import { SPOTS, hasMap } from './map-spots.js';

const $ = (id) => document.getElementById(id);
const PURSE = ['gold', 'prestige', 'wood', 'stone'];
// How many pieces the Market sells at a time.
const LOTS = [5, 25];
const PLACE = ['first', 'second', 'third'];

function tok(res) {
  const i = document.createElement('i');
  i.className = `tok tok-${res === 'prestige' ? 'flag' : res}`;
  return i;
}

// What something costs, one kind to a line, standing next to its button.
function price(cost, have) {
  const wrap = document.createElement('div');
  wrap.className = 'price';
  for (const res of ['wood', 'stone', 'gold', 'prestige']) {
    if (!cost[res]) continue;
    const s = document.createElement('span');
    if ((have[res] || 0) < cost[res]) s.classList.add('lack');
    s.append(tok(res), String(cost[res]));
    wrap.append(s);
  }
  return wrap;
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
    hops: $('hops'),
    hopsValue: $('hops-value'),
    stageSign: $('stage-sign'),
    toMap: $('to-map'),
    map: $('map'),
    notice: $('notice'),
    streak: $('streak'),
    streakValue: $('streak-value'),
    scoreCoin: $('score-coin'),
    riders: $('riders'),
    lesson: $('lesson'),
    intro: $('intro'),
    toast: $('toast'),
    flyers: $('flyers'),
    purse: {
      gold: $('purse-gold'),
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
    villageSparks: $('village-sparks'),
    land: $('land'),
    people: $('people'),
    partyBar: $('party-bar'),
    partyLine: $('party-line'),
    party: $('party'),
    roster: $('roster'),
    village: $('village'),
    villageTier: $('village-tier'),
    works: $('works'),
    results: $('results'),
    rWorld: $('r-world'),
    rScore: $('r-score'),
    rLabel: $('r-label'),
    rBag: $('r-bag'),
    rHaulBox: $('r-haul-box'),
    rBest: $('r-best'),
    rHops: $('r-hops'),
    rStreak: $('r-streak'),
    rHaul: $('r-haul'),
    pausePanel: $('pause-panel'),
    settings: $('settings'),
    reset: $('reset-foot'),
    confirm: $('reset-confirm'),
    debug: $('debug'),
  };

  const stage = createMenuStage([$('menu-hero'), $('menu-second'), $('menu-third')], $('banner'));
  let shownScore = -1;
  let shownStreak = -1;
  let shownHops = -1;
  let signTimer = 0;
  let toastTimer = 0;
  let calm = false;
  let homeTimer = 0;
  let showing = 0;
  let taught = '';
  // Who has been picked to join a full party, until it is said whose place they take.
  let joining = '';
  let peopleModel = null;
  const purse = { gold: 0, wood: 0, stone: 0, prestige: 0 };
  const inFlight = new Set();
  const show = (node, on) => {
    node.hidden = !on;
  };

  const on = (id, fn) => $(id).addEventListener('click', fn);
  on('crest', () => handlers.onCrest());
  on('to-map', () => handlers.onMap());
  // A touch anywhere on the open map puts it away, like its button.
  on('map', () => handlers.onMapBack());
  on('to-notice', () => handlers.onNotice());
  on('notice-back', () => show(el.notice, false));
  on('to-quest', () => handlers.onQuest());
  on('to-people', () => handlers.onPeople());
  on('to-village', () => handlers.onVillage());
  on('r-people', () => handlers.onPeople());
  on('r-village', () => handlers.onVillage());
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
    // The stall itself opens the Market too.
    if (img.src === art('b-market') || img.src.endsWith(art('b-market'))) {
      handlers.onPoke();
      handlers.onTrade();
      return;
    }
    handlers.onPoke();
    img.classList.remove('springs', 'squish');
    void img.offsetWidth;
    img.classList.add('squish');
  });

  // The town and its Market share a page: the hill above, and one list or the other below.
  function setTownPage(title, town) {
    el.village.querySelector('h2').textContent = title;
    show(el.villageTier, town);
  }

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

  // Sends one token along a path to a target, and says when it is there.
  function throwToken(res, frames, options, arrive) {
    const node = tok(res);
    node.classList.add('fly');
    el.flyers.append(node);
    const anim = node.animate(frames, { fill: 'both', ...options });
    const entry = { anim, node };
    inFlight.add(entry);
    anim.onfinish = () => {
      inFlight.delete(entry);
      node.remove();
      arrive();
    };
  }

  function middle(node) {
    const host = el.flyers.getBoundingClientRect();
    const at = node.getBoundingClientRect();
    return { x: at.left - host.left + at.width / 2 - 13, y: at.top - host.top + at.height / 2 - 13 };
  }

  function restart(node, name) {
    node.classList.remove(name);
    void node.offsetWidth;
    node.classList.add(name);
  }

  // The bag is emptied: coins leap out of it and stream up to the treasury, which counts them in.
  function pour(amount, from) {
    if (!amount) return;
    if (calm) {
      setPurseValue('gold', purse.gold + amount);
      bumpCoin('gold');
      handlers.onTreasure();
      return;
    }
    handlers.onPour();
    const n = Math.min(amount, 18);
    const a = middle(from);
    const b = middle(el.purse.gold.querySelector('.tok'));
    let landed = 0;
    for (let i = 0; i < n; i++) {
      const share = Math.floor((amount * (i + 1)) / n) - Math.floor((amount * i) / n);
      const side = (((i * 37) % 100) / 100 - 0.5) * 130;
      const up = 34 + ((i * 53) % 46);
      throwToken('gold', [
        { transform: `translate(${a.x}px, ${a.y}px) scale(0.5)`, offset: 0, easing: 'cubic-bezier(0.15, 0.7, 0.4, 1)' },
        { transform: `translate(${a.x + side}px, ${a.y - up}px) scale(1.35) rotate(${side}deg)`, offset: 0.4, easing: 'cubic-bezier(0.6, 0, 0.8, 0.35)' },
        { transform: `translate(${b.x}px, ${b.y}px) scale(0.95)`, offset: 1 },
      ], { duration: 680, delay: i * 48 }, () => {
        landed += 1;
        setPurseValue('gold', purse.gold + share);
        bumpCoin('gold');
        if (landed < n) handlers.onBanked(landed / n);
        else {
          restart(el.purse.gold, 'shines');
          handlers.onTreasure();
        }
      });
    }
  }

  function renderPeople() {
    const { rows, slots, have, beckon } = peopleModel;
    const names = Object.fromEntries(rows.map((r) => [r.id, r.name]));
    el.partyBar.classList.toggle('is-choosing', !!joining);
    el.partyLine.textContent = joining ? `Whose place shall ${names[joining]} take?` : 'Thy party. Shouldst one fall, the next rideth on';
    el.party.replaceChildren();
    slots.forEach((slot, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'place';
      b.disabled = !slot.id;
      if (slot.id) {
        b.append(picture(`hero-${slot.id}`, false));
        b.setAttribute('aria-label', joining ? `Replace ${names[slot.id]}` : `${names[slot.id]} to the front`);
        b.addEventListener('click', () => {
          const who = joining;
          joining = '';
          if (who) handlers.onSwap(who, slot.id);
          else handlers.onLead(slot.id);
        });
      } else b.append(slot.wants ? picture('lock', false) : '');
      const small = document.createElement('small');
      small.textContent = slot.wants || (slot.id ? ['1st', '2nd', '3rd'][i] : 'Open');
      li.classList.toggle('is-shut', !slot.id);
      li.append(b, small);
      el.party.append(li);
    });
    el.roster.replaceChildren();
    for (const r of rows) {
      const joined = r.state === 'recruited';
      const li = document.createElement('li');
      li.classList.toggle('is-locked', !joined);
      li.classList.toggle('is-riding', r.place >= 0);
      let line = r.place >= 0 ? `Rideth ${PLACE[r.place]}` : 'At thy service';
      if (r.state === 'locked') line = `Requireth the ${r.building}`;
      else if (!joined) line = 'Would join thee';
      li.append(picture(`hero-${r.id}`, !joined), words(r.name, line));
      if (r.place >= 0) {
        // The whole line is the button.
        const pick = document.createElement('button');
        pick.type = 'button';
        pick.className = 'pick';
        pick.setAttribute('aria-label', `${r.name} to the front`);
        pick.setAttribute('aria-pressed', String(r.place === 0));
        pick.addEventListener('click', () => {
          joining = '';
          handlers.onLead(r.id);
        });
        const t = document.createElement('i');
        t.className = 'riding';
        li.append(t, pick);
      } else if (joined) {
        li.append(action(joining === r.id ? 'Not now' : 'Add to party', true, () => {
          // With only one place there is nobody else to ask about.
          const riding = slots.filter((s) => s.id);
          if (riding.length === 1) {
            handlers.onSwap(r.id, riding[0].id);
            return;
          }
          joining = joining === r.id ? '' : r.id;
          renderPeople();
        }));
      } else {
        const b = action('Recruit', r.state === 'ready', () => handlers.onRecruit(r.id));
        b.classList.toggle('beckons', beckon === r.id);
        li.append(price(r.cost, have), b);
      }
      el.roster.append(li);
    }
  }

  // The two signs, on the menu and beside a run's gold: the town as it stands, how much waits at
  // each, and which of them a new player should try.
  function dressSigns({ tier, tierName, toBuild, ready, beckon }, quiet = false) {
    for (const [people, village, name] of [['to-people', 'to-village', 'village-name'], ['r-people', 'r-village', 'r-village-name']]) {
      $(name).textContent = tierName;
      // The Hamlet has the windmill; every rank after it shows its own hall.
      $(village).style.setProperty('--badge', `url("${art(tier > 0 ? `badge-place-${tier}` : 'badge-village')}")`);
      for (const [sign, count, page] of [[people, ready, 'people'], [village, toBuild, 'village']]) {
        const note = $(sign).querySelector('small');
        note.textContent = String(count);
        show(note, count > 0 && !quiet);
        $(sign).classList.toggle('beckons', beckon === page && !quiet);
      }
    }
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
      joining = '';
      show(el.toMap, name === 'play' && hasMap());
      if (name !== 'play') {
        show(el.stageSign, false);
        this.teach('');
        show(el.riders, false);
        show(el.streak, false);
        shownStreak = -1;
      }
    },

    setScore(n) {
      if (n === shownScore) return;
      el.score.textContent = String(n);
      // Smaller as it grows, to stay clear of the map and the purse.
      el.score.parentElement.style.setProperty('--fit', String(Math.min(1, 2.6 / String(n).length)));
      if (shownScore >= 0 && n > shownScore) {
        el.score.classList.remove('bump');
        void el.score.offsetWidth;
        el.score.classList.add('bump');
      }
      shownScore = n;
    },

    // How far along the road, by platforms. Kept in words, so that it is never taken for the gold.
    setHops(n) {
      if (n === shownHops) return;
      shownHops = n;
      show(el.hops, n > 0);
      el.hopsValue.textContent = String(n);
    },

    // The menu's buttons come in.
    enter() {
      show($('enter'), false);
      el.app.classList.remove('on-door');
    },

    askToEnter(entered) {
      const door = $('enter');
      door.addEventListener('click', () => {
        entered();
        this.enter();
      }, { once: true });
      show(door, true);
      door.focus({ preventScroll: true });
    },

    setVeil(drawn) {
      $('veil').classList.toggle('is-drawn', drawn);
    },

    // A ribbon for each stage as the hero comes to it.
    announce(number, name, words = 'Stage') {
      el.stageSign.querySelector('small').textContent = `${words} ${number}`;
      el.stageSign.querySelector('span').textContent = name;
      show(el.stageSign, true);
      restart(el.stageSign, 'unrolls');
      clearTimeout(signTimer);
      signTimer = setTimeout(() => show(el.stageSign, false), 2700);
    },

    // The painted map: the hero on the stone of the stage they are in, and the names of all the
    // stages ever reached.
    showMap(model) {
      show(el.map, !!model);
      el.app.classList.toggle('on-map', !!model);
      if (!model) return;
      const { stage, name, line, heroId, farthest, names } = model;
      $('map-title').textContent = `Stage ${stage + 1}: ${name}`;
      $('map-line').textContent = line;
      const land = $('map-land');
      land.style.backgroundImage = `url("${art('map')}")`;
      land.replaceChildren();
      SPOTS.forEach(([x, y], i) => {
        const at = document.createElement('div');
        at.className = i === stage ? 'spot is-here' : i > farthest ? 'spot is-ahead' : 'spot';
        at.style.left = `${x}%`;
        at.style.top = `${y}%`;
        const number = document.createElement('b');
        number.textContent = String(i + 1);
        at.append(number);
        if (i <= farthest) {
          const label = document.createElement('span');
          label.textContent = names[i];
          at.append(label);
        }
        if (i === stage) {
          const img = document.createElement('img');
          img.src = art(`hero-${heroId}`);
          img.alt = '';
          at.append(img);
        }
        land.append(at);
      });
    },

    showNotice(deeds) {
      const body = $('notice-body');
      body.replaceChildren();
      const head = (text) => {
        const h = document.createElement('h3');
        h.textContent = text;
        body.append(h);
      };
      head('Tidings');
      const list = document.createElement('ul');
      for (const line of TIDINGS) {
        const li = document.createElement('li');
        li.textContent = line;
        list.append(li);
      }
      body.append(list);
      head('Thy deeds');
      const table = document.createElement('dl');
      for (const [name, value] of deeds) {
        const dt = document.createElement('dt');
        dt.textContent = name;
        const dd = document.createElement('dd');
        dd.textContent = value;
        table.append(dt, dd);
      }
      body.append(table);
      if (GIFT_LINK) {
        const a = document.createElement('a');
        a.href = GIFT_LINK;
        a.target = '_blank';
        a.rel = 'noopener';
        a.className = 'gift';
        a.textContent = 'Leave a gift for the maker';
        body.append(a);
      }
      show(el.notice, true);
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

    // The first lesson: a gauntlet that shows the press, then answers the player's own. `how` is
    // show, hold, now or still, and `u` how much of the hold is done.
    teach(how, u = 0) {
      if (how) el.lesson.style.setProperty('--held', Math.min(1, u).toFixed(3));
      if (how === taught) return;
      taught = how;
      show(el.lesson, !!how);
      if (!how) return;
      el.lesson.dataset.how = how;
      el.intro.textContent = { show: 'Hold, then release.', hold: 'Hold', now: 'Let go', still: 'Hold still. No need to pull.' }[how];
    },

    // Who rides, who has fallen and who still waits. Nothing while the hero rides alone.
    // The party, who has fallen, and under them a gate for each checkpoint.
    setRiders(ids, now, gates = 0, spent = 0) {
      show(el.riders, ids.length > 1 || gates > 0);
      el.riders.replaceChildren(...ids.map((id, i) => {
        const li = document.createElement('li');
        li.className = i < now ? 'has-fallen' : i === now ? 'is-now' : '';
        const img = document.createElement('img');
        img.src = art(`hero-${id}`);
        img.alt = '';
        li.append(img);
        return li;
      }), ...Array.from({ length: gates }, (_, i) => {
        const li = document.createElement('li');
        li.className = i < gates - spent ? 'gate' : 'gate is-spent';
        return li;
      }));
    },

    // Gold for a landing: what it was worth, and coins that leap up into the count.
    earn(from, points, perfect) {
      const label = document.createElement('b');
      label.className = perfect ? 'plus is-perfect' : 'plus';
      label.textContent = `+${points}`;
      label.style.left = `${from.x}px`;
      label.style.top = `${from.y}px`;
      label.addEventListener('animationend', () => label.remove());
      el.flyers.append(label);
      if (calm) return;
      const to = middle(el.scoreCoin);
      const n = perfect ? Math.min(2 + Math.ceil(points / 2), 8) : 1;
      for (let i = 0; i < n; i++) {
        const side = (i - (n - 1) / 2) * 24;
        const up = 40 + ((i * 29) % 34);
        throwToken('gold', [
          { transform: `translate(${from.x - 13}px, ${from.y}px) scale(0.3)`, offset: 0, easing: 'cubic-bezier(0.15, 0.7, 0.4, 1)' },
          { transform: `translate(${from.x - 13 + side}px, ${from.y - up}px) scale(1)`, offset: 0.42, easing: 'cubic-bezier(0.6, 0, 0.8, 0.35)' },
          { transform: `translate(${to.x}px, ${to.y}px) scale(0.8)`, offset: 1 },
        ], { duration: 520, delay: i * 30 }, () => restart(el.scoreCoin, 'bump'));
      }
    },

    pourFrom(node, amount) {
      pour(amount, $(node));
    },

    // `shown` is what the player has met so far, so a new player sees only gold.
    setPurse(values, shown) {
      for (const f of inFlight) {
        f.anim.cancel();
        f.node.remove();
      }
      inFlight.clear();
      for (const res of PURSE) {
        setPurseValue(res, values[res] || 0);
        show(el.purse[res], shown.includes(res));
      }
    },

    // A token rises from where it was found, then flies to its counter and is counted on arrival.
    fly(res, from, count = 1) {
      show(el.purse[res], true);
      const n = Math.min(count, 4);
      const { x: tx, y: ty } = middle(el.purse[res].querySelector('.tok'));
      for (let i = 0; i < n; i++) {
        const share = Math.floor((count * (i + 1)) / n) - Math.floor((count * i) / n);
        const arrive = () => {
          setPurseValue(res, purse[res] + share);
          bumpCoin(res);
        };
        if (calm || !from) {
          arrive();
          continue;
        }
        const sx = from.x - 10 + (i - (n - 1) / 2) * 14;
        const sy = from.y - 8;
        throwToken(res, [
          { transform: `translate(${sx}px, ${sy}px) scale(0.4)`, offset: 0 },
          { transform: `translate(${sx}px, ${sy - 46}px) scale(1.35)`, offset: 0.32, easing: 'cubic-bezier(0.55, 0, 0.8, 0.25)' },
          { transform: `translate(${sx}px, ${sy - 50}px) scale(1.25)`, offset: 0.42, easing: 'cubic-bezier(0.5, 0, 0.75, 0)' },
          { transform: `translate(${tx}px, ${ty}px) scale(0.9)`, offset: 1 },
        ], { duration: 720, delay: i * 90, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }, arrive);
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

    renderMenu({ party, heroName, best, grail, justWon, calls, evening, signs }) {
      show(el.menuGrail, grail);
      stage.setParty(party);
      dressSigns(signs);
      el.greet.textContent = justWon ? `You did it, ${heroName}!` : `${evening ? 'Good even' : 'Good morrow'}, ${heroName}`;
      el.questNote.replaceChildren(...(best > 0 ? [`Best ${best}`, tok('gold')] : []));
      if (calls && !el.villageSparks.childElementCount) sparkle(el.villageSparks, 18, 0);
      show(el.villageSparks, calls);
    },

    // Whatever was still being counted is done with, as when the player has gone to look at the town.
    settleResults(score, signs) {
      showing += 1;
      el.rScore.textContent = String(score);
      dressSigns(signs);
    },

    drawMenu(now) {
      stage.draw(now, calm);
    },

    renderPeople(model) {
      peopleModel = model;
      renderPeople();
    },

    // `fresh` is the id of whatever was just built, so it can spring up.
    renderVillage({ heroId, tier, tierName, have, built, works, beckon }, fresh = '') {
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

      setTownPage('Camelot', true);
      el.works.replaceChildren();
      for (const w of works) {
        const locked = w.state === 'locked';
        const li = document.createElement('li');
        // Something that stands and waits to grow is no secret.
        const dark = locked && !w.stands;
        li.classList.toggle('is-locked', locked);
        li.classList.toggle('is-dark', dark);
        const pic = w.id === 'townHall' ? hallArt(tier) : w.id === 'beacon' ? 'grail' : `b-${w.stands || w.id}`;
        li.append(picture(pic, dark), words(w.name, locked ? `Requireth ${w.wants}` : w.note));
        if (w.trades) {
          li.append(action('Trade', true, () => handlers.onTrade()));
        } else if (w.state === 'built') {
          const t = document.createElement('span');
          t.className = 'state-tag';
          t.textContent = 'Built';
          li.append(t);
        } else {
          // Gold enough for the work and for what it lacks: the Market is one step away.
          const b = w.state === 'trade' ? action('Trade', true, () => handlers.onTrade(w.id)) : action(w.grows ? 'Upgrade' : 'Build', w.state === 'ready', () => (w.id === 'townHall' ? handlers.onUpgrade() : handlers.onBuild(w.id)));
          b.classList.toggle('beckons', beckon === w.id);
          // The Beacon's chime sounds alone, without the tick of a button.
          if (w.id === 'beacon') b.dataset.quiet = 'true';
          li.append(price(w.cost, have), b);
        }
        el.works.append(li);
      }
      if (beckon) el.works.querySelector('.beckons')?.closest('li').scrollIntoView({ block: 'nearest' });
    },

    // The Market's page, in the same rows as the town's. `fresh` when it has just been opened.
    renderMarket({ gold, tier, goods, works }, fresh = false) {
      setTownPage('Market', false);
      if (fresh) el.works.scrollTop = 0;
      const buy = (label, cost, open, wares, work) => {
        const b = action('', open && gold >= cost, () => handlers.onBuy(wares, middle(b), work));
        b.classList.add('buys');
        const top = document.createElement('b');
        top.textContent = label;
        const foot = document.createElement('span');
        foot.append(tok('gold'), String(cost));
        b.append(top, foot);
        return b;
      };
      const shelf = goods.map(({ res, each, open }) => {
        const li = document.createElement('li');
        li.className = open ? 'is-goods' : 'is-goods is-locked';
        li.append(picture(`tok-${res}`, !open), words(res === 'wood' ? 'Wood' : 'Stone', open ? `${each} gold each` : 'Requireth the Stone Works'));
        for (const n of LOTS) {
          const b = buy(`+${n}`, n * each, open, { [res]: n });
          b.setAttribute('aria-label', `Buy ${n} ${res} for ${n * each} gold`);
          li.append(b);
        }
        return li;
      });
      const orders = works.map((w) => {
        const li = document.createElement('li');
        li.className = 'is-order';
        const b = buy('Buy', w.price, true, w.goods, w.line);
        b.setAttribute('aria-label', `Buy what the ${w.name} lacks for ${w.price} gold`);
        li.append(picture(w.line === 'townHall' ? hallArt(tier) : `b-${w.stands || w.line}`), words(`For the ${w.name}`, `Then ${w.gold} gold to ${w.grows ? 'upgrade' : 'build'}`), price(w.goods, w.goods), b);
        return li;
      });
      el.works.replaceChildren(...shelf, ...orders);
    },

    showResults({ world, hops, score, best, topStreak, isBest, haul, signs }) {
      el.rWorld.textContent = world;
      el.rScore.classList.toggle('is-long', score > 999);
      el.rHops.textContent = String(hops);
      el.rBest.textContent = String(best);
      el.rStreak.textContent = String(topStreak);
      el.rHaul.replaceChildren();
      for (const res of ['wood', 'stone', 'prestige']) {
        if (el.purse[res].hidden) continue;
        const s = document.createElement('span');
        s.append(String(haul[res] || 0), tok(res));
        el.rHaul.append(s);
      }
      el.rLabel.textContent = isBest ? 'New best' : 'Gold';
      el.results.classList.toggle('is-best', isBest);
      show(el.settings, false);
      show(el.results, true);
      sheetMode(true);
      show(el.rHaulBox, el.rHaul.childElementCount > 0);
      dressSigns(signs, true);
      // First the gold is counted into the bag, then the bag is emptied into the treasury.
      showing += 1;
      const mine = showing;
      const ticks = Math.min(score, 14);
      const long = calm ? 0 : Math.min(900, 220 + score * 14);
      const wait = calm ? 0 : 260;
      const begun = performance.now();
      let ticked = 0;
      el.rScore.textContent = calm ? String(score) : '0';
      const count = (now) => {
        if (mine !== showing) return;
        const u = long ? Math.max(0, Math.min(1, (now - begun - wait) / long)) : 1;
        el.rScore.textContent = String(Math.round(score * u));
        if (Math.floor(u * ticks) > ticked) {
          ticked = Math.floor(u * ticks);
          handlers.onTally(u);
          restart(el.rBag, 'bump');
        }
        if (u < 1) {
          requestAnimationFrame(count);
          return;
        }
        setTimeout(() => {
          if (mine !== showing) return;
          pour(score, el.rBag);
          dressSigns(signs);
        }, calm ? 0 : 280);
      };
      requestAnimationFrame(count);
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
      showing += 1;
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
