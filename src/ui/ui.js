// Screens, HUD and sheets. The game talks to this module only through the API it returns.

import { QUEST, RALLY } from '../data/config.js';
import { art } from '../assets/art.js';
import { heroById } from '../data/heroes.js';
import { TUTORIAL_CARDS } from '../data/tutorial.js';
import { createMenuStage } from './menu-stage.js';
import { hasMap } from './map-spots.js';
import { createMap } from './map-page.js';
import { levelMark, picture, restart, tok } from './parts.js';
import { HOME_AFTER, sparkle, writeWon } from './grail-banner.js';
import { createCoins } from './coins.js';
import { createPeoplePage } from './people-page.js';
import { createRaceMenu } from './race-menu.js';
import { createRacePanel } from './race-panel.js';
import { createTownPage } from './town-page.js';
import { createScroll } from './scroll.js';
import { LINK_COPIED } from './social.js';
import { createKingdomPage } from './kingdom-page.js';
import { countSum } from './side-sum.js';

// Told once each, to new players. Two short lines at most, to be read between two hops.
const LESSON_WORDS = {
  slide: 'No need to slide your finger.\nJust hold and release.',
  sink: 'The marsh pulls you down.\nDo not stand too long.',
  ice: 'Cracked ice is thin.\nHop off before it breaks.',
  crumble: 'The road falls behind you.\nKeep moving.',
  drift: 'The clouds drift.\nThey stop when you jump.',
};

const $ = (id) => document.getElementById(id);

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
    intro: $('intro'),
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
    wonBeyond: $('won-beyond'),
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
    rGrown: $('r-grown'),
    pausePanel: $('pause-panel'),
    settings: $('settings'),
    reset: $('reset-foot'),
    confirm: $('reset-confirm'),
    debug: $('debug'),
  };

  let calm = false;
  const coins = createCoins(el, handlers, () => calm);
  const people = createPeoplePage(el, handlers);
  const town = createTownPage(el, handlers, coins);
  const scroll = createScroll(el, handlers, () => calm);
  const kingdom = createKingdomPage(handlers, () => calm);
  const map = createMap(el, handlers);
  const stage = createMenuStage([$('menu-hero'), $('menu-second'), $('menu-third')], $('banner'), [...document.querySelectorAll('.stumps b')]);
  let shownScore = -1;
  let shownStreak = 0;
  // While the gold of the Grail or the score of a Daily is counted up, the count is not the quest's own.
  let tallying = false;
  let sideShown = 0;
  let streakTimer = 0;
  let shownNews = 0;
  let shownHops = -1;
  let shownClock = null;
  let shownFoe = null;
  let signTimer = 0;
  let newsTimer = 0;
  let news = [];
  let homeTimer = 0;
  let askTimer = 0;
  let showing = 0;
  let taught = '';
  let card = 0;
  const show = (node, on) => {
    node.hidden = !on;
  };

  const on = (id, fn) => $(id).addEventListener('click', fn);
  on('crest', () => handlers.onCrest());
  on('to-map', () => handlers.onMap());
  on('to-notice', () => handlers.onNotice());
  on('to-social', () => handlers.onSocial());
  on('to-deeds', () => handlers.onDeeds());
  on('to-board', () => handlers.onLeaders());
  on('to-gift', () => handlers.onGifts());
  on('to-kingdom', () => handlers.onKingdom());
  on('race-leave', () => handlers.onRaceLeave());
  on('race-go', () => handlers.onRaceGo());
  on('race-next', () => handlers.onRaceChange());
  on('race-call', async () => {
    if ((await handlers.onRaceCall()) !== 'copied') return;
    $('race-line').textContent = LINK_COPIED;
    show($('race-line'), true);
  });
  on('notice-back', () => {
    show(el.notice, false);
    handlers.onNoticeClosed();
  });
  on('to-quest', () => handlers.onQuest());
  on('lore-next', () => {
    if (card + 1 < TUTORIAL_CARDS.length) tellCard(card + 1);
    else handlers.onFirstQuest();
  });
  on('skip', () => handlers.onSkip());
  on('lore-skip', () => handlers.onSkip());
  on('play-help', () => handlers.onHowToPlay());
  on('to-side', () => handlers.onSide());
  on('side-go', () => handlers.onSideGo());
  on('side-back', () => handlers.onSideBack());
  on('side-board', () => handlers.onScores());
  on('pick-back', () => handlers.onSideClose());
  on('to-people', () => handlers.onPeople());
  on('to-village', () => handlers.onVillage());
  on('r-people', () => handlers.onPeople());
  on('r-village', () => handlers.onVillage());
  on('people-back', () => handlers.onBack());
  on('village-back', () => handlers.onBack());
  on('again', () => handlers.onAgain());
  on('to-hall', () => handlers.onHall());
  on('won-home', () => handlers.onHall());
  on('won-beyond', () => handlers.onBeyond());
  on('go-on', () => handlers.onGoOn());
  on('give-up', () => handlers.onGiveUp());
  on('return-go', () => handlers.onReturn());
  on('return-no', () => handlers.onForget());
  on('resume', () => handlers.onResume());
  // Both end the quest, which is asked about first once it has come some way.
  let ending = null;
  const askToEnd = (value) => {
    show($('pause-foot'), !value);
    show($('end-confirm'), value);
  };
  for (const [id, end] of [['restart', () => handlers.onRestart()], ['leave', () => handlers.onLeave()]]) {
    on(id, () => {
      if (!handlers.isFar()) return end();
      ending = end;
      askToEnd(true);
      $('end-no').focus();
    });
  }
  on('end-yes', () => ending());
  on('end-no', () => handlers.onResume());
  on('settings-back', () => handlers.onSettingsBack());
  on('privacy', () => handlers.onPrivacy());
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
  for (const id of ['p-buzz', 'opt-buzz']) on(id, () => handlers.onBuzz());
  for (const id of ['r-share', 'won-share']) {
    on(id, async () => {
      $(id).disabled = true;
      await handlers.onShare();
      $(id).disabled = false;
    });
  }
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

  // The red count on a button, where there is something new behind it.
  function mark(note, n) {
    note.textContent = String(n);
    show(note, n > 0);
  }

  // The two signs, on the menu and beside a run's gold: the town as it stands, how much waits at
  // each, and which of them a new player should try.
  function dressSigns({ tier, tierName, toBuild, ready, sides, awaits, beckon }, quiet = false) {
    // New side quests are told of on the menu, and at the end of a run all that is new there, on the way to it.
    mark($('side-news'), sides);
    mark($('to-hall').querySelector('small'), quiet ? 0 : awaits);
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

  function tellCard(n) {
    card = n;
    const { title, art: pictures, line } = TUTORIAL_CARDS[n];
    const last = n + 1 === TUTORIAL_CARDS.length;
    $('lore-title').textContent = title;
    $('lore-line').textContent = line;
    $('lore-art').replaceChildren(...pictures.map((name) => {
      const img = document.createElement('img');
      img.src = art(name);
      img.alt = '';
      return img;
    }));
    $('lore-next').textContent = last ? 'Begin' : 'Next';
    $('lore-skip').textContent = last ? 'Menu' : 'Skip';
  }

  // The results stay up under whatever is opened over them.
  function sheetMode(onSheet) {
    const over = !el.results.hidden;
    el.app.classList.toggle('on-sheet', onSheet || over);
    el.app.classList.toggle('on-over', over);
  }

  // The face of a hero in a ring that fills towards the next level.
  function face(node, id, grown) {
    const img = document.createElement('img');
    img.src = art(`hero-${id}`);
    img.alt = '';
    node.append(img);
    if (!grown) return;
    node.classList.add('ringed');
    node.style.setProperty('--grown', grown.u);
    node.append(levelMark(grown.level));
  }

  function paintScore(n) {
    el.score.textContent = String(n);
    // Smaller as it grows, to stay clear of the map and the purse.
    el.score.parentElement.style.setProperty('--fit', String(Math.min(1, 2.6 / String(n).length)));
    if (shownScore >= 0 && n > shownScore) {
      el.score.classList.remove('bump');
      void el.score.offsetWidth;
      el.score.classList.add('bump');
    }
    shownScore = n;
  }

  // The count at the top climbs to `to`, with coins streaming into it from the Grail's ribbon.
  function climb(to, mine, done) {
    const from = shownScore;
    const long = calm ? 0 : 900;
    const begun = performance.now() + (calm ? 0 : 420);
    coins.shower(el.found);
    const count = (now) => {
      if (mine !== showing) return;
      const u = long ? Math.max(0, Math.min(1, (now - begun) / long)) : 1;
      const n = Math.round(from + (to - from) * u);
      if (n !== shownScore) paintScore(n);
      if (u < 1) requestAnimationFrame(count);
      else done?.();
    };
    requestAnimationFrame(count);
  }

  return {
    setScreen(name) {
      el.app.classList.toggle('on-menu', name === 'menu');
      $('crest').setAttribute('aria-label', name === 'menu' ? 'Settings' : 'Pause');
      el.app.classList.toggle('on-play', name === 'play');
      el.app.classList.toggle('on-page', name === 'people' || name === 'village');
      el.app.classList.toggle('on-people', name === 'people');
      el.app.classList.toggle('on-village', name === 'village');
      el.app.classList.toggle('on-side', name === 'side');
      if (name !== 'side') this.countPoints(false);
      show(el.people, name === 'people');
      show(el.village, name === 'village');
      people.forget();
      clearTimeout(newsTimer);
      news = [];
      show(el.stageSign, false);
      show(el.toMap, name === 'play' && hasMap());
      if (name !== 'play') {
        this.teach('');
        show(el.riders, false);
        show(el.streak, false);
        shownStreak = 0;
      }
    },

    setScore(n) {
      if (n === shownScore || tallying) return;
      paintScore(n);
    },

    // How far along the road, by platforms. Kept in words, so that it is never taken for the gold.
    // `word` is what is counted.
    setHops(n, word = 'Platform') {
      if ($('hops-word').textContent !== word) $('hops-word').textContent = word;
      if (n === shownHops) return;
      shownHops = n;
      show(el.hops, n > 0);
      el.hopsValue.textContent = String(n);
    },

    // Seconds until the bell, or null where there is none.
    // Whoever is fought, with how much strength is left, how many balls of fire it has,
    // how far its flame is drawn (0 to 1), and the gold there is to win just now.
    setFoe(foe) {
      const box = $('foe');
      if (!foe && !shownFoe) return;
      if (!foe !== !shownFoe) show(box, !!foe);
      if (foe) {
        const { health, flame, balls, gold } = foe;
        box.style.setProperty('--health', health);
        box.style.setProperty('--flame', flame);
        box.classList.toggle('is-near', flame > 0.75);
        box.classList.toggle('is-drawing', flame > 0.01);
        if (gold !== shownFoe?.gold) $('foe-gold').firstElementChild.textContent = gold;
        if (balls !== shownFoe?.balls) box.querySelectorAll('u').forEach((u, i) => {
          u.classList.toggle('is-spent', i >= balls);
          u.classList.toggle('is-cold', i > balls);
        });
        if (shownFoe && health < shownFoe.health) restart(box, 'is-hit');
      }
      shownFoe = foe;
    },

    setClock(left) {
      const now = left === null ? null : Math.ceil(left);
      if (now === shownClock) return;
      shownClock = now;
      show($('clock'), now !== null);
      if (now === null) return;
      $('clock').textContent = `${Math.floor(now / 60)}:${String(now % 60).padStart(2, '0')}`;
      $('clock').classList.toggle('is-late', now <= 10);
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

    // Everyone has fallen, but the quest may go on. Shut for a moment, so a thumb still busy with the
    // last hop spends nothing.
    askToGoOn(offer) {
      show($('ask'), !!offer);
      sheetMode(!!offer);
      if (!offer) return;
      const { price, gold, last } = offer;
      $('ask-line').textContent = price > 0 ? `Rise again here for ${price} of the ${gold} gold you earned on this quest.` : 'Rise again here for free.';
      show($('ask-last'), last);
      $('go-on').replaceChildren(...(price > 0 ? [String(price), tok('gold')] : ['Free']));
      for (const id of ['go-on', 'give-up']) $(id).disabled = true;
      clearTimeout(askTimer);
      askTimer = setTimeout(() => {
        for (const id of ['go-on', 'give-up']) $(id).disabled = false;
      }, 600);
    },

    // The game was closed in the middle of a quest.
    askToReturn(found) {
      show($('return'), !!found);
      sheetMode(!!found);
      if (!found) return;
      const { hops, gold, stage } = found;
      $('return-line').textContent = `Your quest waits in ${stage}, on platform ${hops}, with ${gold} gold.`;
    },

    // At the Daily points are counted, not gold: no coins, and the purse is put away.
    countPoints(on) {
      el.app.classList.toggle('on-points', on);
    },

    ...createRacePanel({ app: el.app, show, sheetMode }),
    ...createRaceMenu({ show, sheetMode, map }),

    // Locked, the plank only swings on its chains. With less motion it hangs still.
    rattleSides() {
      if (!calm) restart($('to-side'), 'rattles');
    },

    // Which side quest to play.
    chooseSide(games) {
      show($('pick'), !!games);
      sheetMode(!!games);
      if (!games) return;
      $('pick-list').replaceChildren(...games.map(({ id, name, best, open, fresh, wants }) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = fresh ? 'opt pick is-new' : 'opt pick';
        b.disabled = !open;
        const text = document.createElement('span');
        const line = document.createElement('small');
        if (!open) line.append(wants);
        else if (fresh) line.append('Newly unlocked');
        else if (best > 0) line.append(`Best ${best}`, tok('gold'));
        else line.append('Not played yet');
        text.append(name, line);
        b.append(picture(`side-${id}`, !open), text);
        b.addEventListener('click', () => {
          this.chooseSide(null);
          handlers.onSidePick(id);
        });
        return b;
      }));
    },

    // The panel before and after a side quest. `pay` is what was earned; without it the quest is yet to come.
    showSide(panel) {
      const mine = (sideShown += 1);
      // The count at the top climbs with the one on the panel.
      tallying = !!panel?.sum;
      show($('side'), !!panel);
      sheetMode(!!panel);
      if (!panel) return;
      const { title, line, pay = null, points = false, sum = null, go, board, marks } = panel;
      this.markSide(marks);
      show($('side-board'), !!board);
      $('side-title').textContent = title;
      $('side-line').textContent = line;
      show($('side-pay'), pay !== null);
      if (pay !== null) $('side-pay').replaceChildren(...(points ? [`Score ${pay}`] : [String(pay), tok('gold')]));
      show($('side-sum'), !!sum);
      if (sum) countSum($('side-sum'), $('side-pay'), sum, { calm, current: () => mine === sideShown, onScore: paintScore, onTick: handlers.onTally });
      $('side-go').textContent = go;
      // A thumb still busy with the last throw starts nothing.
      $('side-go').disabled = pay !== null;
      clearTimeout(askTimer);
      askTimer = setTimeout(() => {
        $('side-go').disabled = false;
      }, 600);
    },

    // Skip stands on the screen for as long as How to Play goes on.
    showSkip: (on) => show($('skip'), on),

    // The cards after it.
    showLore(on) {
      show($('lore'), on);
      sheetMode(on);
      if (!on) return;
      tellCard(0);
      // A thumb still busy with the last hop turns no card.
      $('lore-next').disabled = true;
      clearTimeout(askTimer);
      askTimer = setTimeout(() => {
        $('lore-next').disabled = false;
      }, 600);
    },

    markSide({ scores, menu }) {
      mark($('side-board').querySelector('small'), scores);
      mark($('side-back').querySelector('small'), menu);
    },

    // A ribbon for each stage as the hero comes to it. A panel hides it, unless it is `over` the panel.
    announce(words, name, over = false) {
      el.stageSign.classList.toggle('is-over', over);
      el.stageSign.querySelector('small').textContent = words;
      el.stageSign.querySelector('span').textContent = name;
      show(el.stageSign, true);
      restart(el.stageSign, 'unrolls');
      clearTimeout(signTimer);
      signTimer = setTimeout(() => show(el.stageSign, false), 2700);
    },

    // The same ribbon, once whatever else is being told has been read.
    unlocked(name) {
      this.tellLater("You've unlocked", name);
    },

    // At once, if no ribbon is being read. Over whatever page is open.
    tellNow(words, name) {
      this.tellLater(words, name, el.stageSign.hidden ? 0 : 2800);
    },

    // Where a ride stands on the leaderboard.
    tellPlace(words, place) {
      this.tellNow(words, place[0].toUpperCase() + place.slice(1));
    },

    // One after another.
    tellLater(words, name, wait = 2800) {
      news.push([words, name]);
      if (news.length > 1) return;
      const next = () => {
        this.announce(...news[0], true);
        newsTimer = setTimeout(() => {
          news.shift();
          if (news.length) next();
        }, 2900);
      };
      newsTimer = setTimeout(next, wait);
    },

    showMap: map.show,
    showCoach: map.showCoach,

    showNotice: scroll.open,

    kingdom,

    // New friends, and an invitation that waits for an answer.
    markSocial: (n) => mark($('social-news'), n),

    // Shown from two in a row, and on fire from five. The number warms from
    // white to flame until ten. Once broken it stays as it was while first the fire and then the words fade.
    setStreak(n) {
      const v = n >= 2 ? n : 0;
      if (v) el.streak.classList.toggle('is-fire', v >= RALLY.trigger);
      if (v === shownStreak) return;
      const had = shownStreak > 0;
      shownStreak = v;
      if (!v && !had) return;
      clearTimeout(streakTimer);
      show(el.streak, true);
      el.streak.classList.toggle('is-over', !v);
      if (!v) {
        streakTimer = setTimeout(() => show(el.streak, false), 2700);
        return;
      }
      const heat = Math.min(1, (v - 2) / 8);
      const warm = (r, g, b) => `rgb(${[r, g, b].map((c) => Math.round(255 + (c - 255) * heat)).join(' ')})`;
      el.streak.style.setProperty('--heat', heat.toFixed(3));
      el.streak.style.setProperty('--hot-top', warm(255, 238, 70));
      el.streak.style.setProperty('--hot-low', warm(255, 92, 8));
      el.streakValue.dataset.n = v;
      restart(el.streakValue, 'jumps');
    },

    // How many new things there are to see on the map.
    setMapNews(n) {
      if (n === shownNews) return;
      shownNews = n;
      const count = el.toMap.firstElementChild;
      count.textContent = String(n);
      show(count, n > 0);
      if (n) restart(count, 'pops');
    },

    setInk(ink) {
      document.documentElement.style.setProperty('--ink', ink);
    },

    setCalm(value) {
      calm = value;
      el.app.classList.toggle('calm', value);
    },

    // Tells the player what to do: `how` picks the words.
    teach(how, say = LESSON_WORDS) {
      if (how === taught) return;
      taught = how;
      show(el.intro, !!how);
      if (!how) return;
      el.intro.dataset.how = how;
      el.intro.textContent = say[how];
    },

    // The party and who has fallen. `growth` is how far along each is; without it the faces are only a count.
    // A touch on one who still waits puts them on the road.
    setRiders(ids, now, growth) {
      show(el.riders, ids.length > 0);
      el.riders.replaceChildren(...ids.map((id, i) => {
        const li = document.createElement('li');
        li.className = i < now ? 'has-fallen' : i === now ? 'is-now' : '';
        face(li, id, growth?.[i]);
        if (growth && i > now) {
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.quiet = '1';
          b.setAttribute('aria-label', `${heroById(id).name} rides now`);
          b.addEventListener('click', () => handlers.onRider(i));
          li.append(b);
        }
        return li;
      }));
    },

    // One of them has learned something. `at` is given when it was enough for a new level.
    grow(i, { level, u }, at) {
      const li = el.riders.children[i];
      if (li) {
        li.style.setProperty('--grown', u);
        li.querySelector('.level').textContent = String(level);
        if (at) restart(li, 'rises');
      }
      if (!at) return;
      const words = document.createElement('b');
      words.className = 'gained';
      words.textContent = `Level ${level}`;
      words.style.left = `${at.x}px`;
      words.style.top = `${at.y}px`;
      words.addEventListener('animationend', () => words.remove());
      el.flyers.append(words);
    },

    earn: coins.earn,
    pourFlame: () => coins.trickle($('foe-gold').lastElementChild),
    setPurse: coins.setPurse,
    fly: coins.fly,
    blow: coins.blow,

    renderMenu({ party, heroName, best, grail, justWon, calls, evening, signs, news, level, levels, tutored, kingdom: gives, noSides }) {
      show($('to-kingdom'), gives);
      show($('quest-news'), news.quest > 0);
      $('quest-name').textContent = tutored ? 'Quest' : 'How to Play';
      $('to-quest').classList.toggle('beckons', !tutored);
      show(el.menuGrail, grail);
      stage.setParty(party, levels);
      dressSigns(signs);
      mark($('to-notice').querySelector('small'), news.notice);
      $('to-side').classList.toggle('is-locked', noSides);
      show($('to-side').querySelector('.lock'), noSides);
      $('to-side').setAttribute('aria-label', noSides ? 'Side Quests, locked' : 'Side Quests');
      mark($('to-board').querySelector('small'), news.board);
      mark($('to-deeds').querySelector('small'), news.level);
      $('own-level').textContent = String(level);
      $('to-deeds').setAttribute('aria-label', `Your level: ${level}. Achievements`);
      el.greet.textContent = justWon ? `You did it, ${heroName}!` : `${evening ? 'Good evening' : 'Good morrow'}, ${heroName}`;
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

    renderPeople: people.render,

    renderVillage: town.render,

    showResults({ world, hops, score, best, topStreak, isBest, haul, signs, grown }) {
      el.rWorld.textContent = world;
      el.rScore.classList.toggle('is-long', score > 999);
      el.rHops.textContent = String(hops);
      el.rBest.textContent = String(best);
      el.rStreak.textContent = String(topStreak);
      el.rGrown.replaceChildren(...grown.map((g) => {
        const li = document.createElement('li');
        const pic = document.createElement('div');
        pic.className = 'face';
        face(pic, g.id, g);
        const text = document.createElement('span');
        const small = document.createElement('small');
        small.textContent = `+${g.gained} XP`;
        const now = document.createElement('b');
        now.textContent = g.rose ? 'Level up' : `Level ${g.level}`;
        text.append(now, small);
        li.classList.toggle('rises', g.rose);
        pic.classList.toggle('rises', g.rose);
        li.append(pic, text);
        return li;
      }));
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
          coins.pour(score, el.rBag);
          dressSigns(signs);
        }, calm ? 0 : 280);
      };
      requestAnimationFrame(count);
    },

    // First the Grail's gold goes on to the count. If nobody fell, that is told, and the whole of it
    // multiplied. Only then does it pour into the purse.
    showGrail({ earned, points, flawless, score }) {
      showing += 1;
      const mine = showing;
      const then = (wait, fn) => setTimeout(() => mine === showing && fn(), wait);
      const tell = (what, worth) => {
        el.found.firstElementChild.textContent = what;
        $('found-points').textContent = worth;
      };
      tallying = true;
      paintScore(earned);
      tell('The Holy Grail', `+${points}`);
      el.found.classList.remove('is-flawless');
      show(el.found, true);
      const finish = () => {
        tallying = false;
        then(500, () => coins.pour(score, el.found));
      };
      then(800, () => climb(earned + points, mine, flawless ? null : finish));
      if (flawless) {
        then(3000, () => {
          tell('Nobody fell', `${QUEST.flawless}x gold`);
          restart(el.found, 'is-flawless');
          handlers.onFlawless();
        });
        then(4300, () => climb(score, mine, finish));
      }
      writeWon(el.won);
      show(el.won, true);
      clearTimeout(homeTimer);
      homeTimer = setTimeout(() => {
        show(el.wonHome, true);
        show(el.wonBeyond, el.app.classList.contains('has-beyond'));
        show($('won-share'), true);
      }, HOME_AFTER + (flawless ? 2000 : 0));
    },

    // Called with the Grail: the way on is shown below the way home.
    offerBeyond() {
      el.app.classList.add('has-beyond');
    },

    showPause(value) {
      show(el.pausePanel, value);
      askToEnd(false);
      $('resume').textContent = el.results.hidden ? 'Resume' : 'Back';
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
      tallying = false;
      show(el.found, false);
      show(el.won, false);
      clearTimeout(homeTimer);
      show(el.wonHome, false);
      show(el.wonBeyond, false);
      el.app.classList.remove('has-beyond');
      show($('won-share'), false);
      show(el.results, false);
      show(el.settings, false);
      show(el.pausePanel, false);
      show($('ask'), false);
      sheetMode(false);
    },

    setOptions({ sound, music, motion, soundLevel, musicLevel, buzz }) {
      // Only for phones that can.
      for (const id of ['p-buzz', 'opt-buzz']) {
        show($(id), buzz !== null);
        $(id).setAttribute('aria-pressed', String(!!buzz));
        $(id).querySelector('.state').textContent = buzz ? 'On' : 'Off';
      }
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
