// What a race shows: who is in it, the line at the top with everyone's face on it, their names, and the count.
import { art } from '../assets/art.js';

const $ = (id) => document.getElementById(id);

function make(tag, name, ...inside) {
  const node = document.createElement(tag);
  if (name) node.className = name;
  node.append(...inside);
  return node;
}

function face(hero) {
  const img = make('img', '');
  img.src = art(`hero-${hero}`);
  img.alt = '';
  return img;
}

// How many arrows light up before they start again in the next colour, and how much speed lights one.
const ARROWS = 5;
const STEP = 0.2;
const HUES = ['#ffe173', '#ffab2e', '#ff5a2a', '#ff4fa8', '#a86bff', '#4fc3ff', '#ffffff'];

export function createRacePanel({ app, show, sheetMode }) {
  let speed = null;
  let track = '';
  const riders = new Map();
  let tags = [];
  let timer = 0;

  return {
    raceOn(on) {
      app.classList.toggle('on-race', on);
      show($('track'), on);
      if (on) return;
      this.questOn(false);
      this.setSpeed(null);
      this.setTrack([]);
      this.setTags([]);
      show($('count'), false);
    },

    // In the quest the gold and the party are shown, as when riding alone, and nobody is ahead of anybody.
    questOn(on) {
      app.classList.toggle('on-quest', on);
      if (!on) $('riders').replaceChildren();
    },

    // How fast the horse is, as arrows with no end to them, or null.
    setSpeed(now) {
      if (now === speed) return;
      const box = $('speed');
      const lit = (s) => Math.floor((s - 1) / STEP + 1e-6);
      show(box, now !== null);
      const before = speed;
      speed = now;
      if (now === null) return;
      const n = lit(now);
      const tier = Math.floor(Math.max(0, n - 1) / ARROWS);
      const full = n - tier * ARROWS;
      if (!box.firstChild) box.append(make('div', 'arrows', ...Array.from({ length: ARROWS }, () => make('i', ''))), make('b', ''));
      box.style.setProperty('--now', HUES[Math.min(HUES.length - 1, tier)]);
      box.style.setProperty('--was', tier ? HUES[Math.min(HUES.length - 1, tier - 1)] : 'rgba(40, 20, 5, 0.35)');
      [...box.firstChild.children].forEach((i, k) => i.classList.toggle('is-lit', k < full));
      box.lastChild.textContent = `${now.toFixed(1)}\u00d7`;
      if (before === null) return;
      box.classList.remove('is-up', 'is-down');
      void box.offsetWidth;
      box.classList.add(now > before ? 'is-up' : 'is-down');
    },

    // `on` is what is raced on, and `change` whether they may go on to something else. `go` is what the button of the one who leads says, and `can` whether it is theirs to press.
    showRace(panel) {
      if (!panel && $('race').hidden) return;
      show($('race'), !!panel);
      sheetMode(!!panel);
      if (!panel) return;
      show($('pause-panel'), false);
      const { title, line, rows, on = '', change = false, go = '', can = false, call = false } = panel;
      $('race-title').textContent = title;
      $('race-on').textContent = on;
      show($('race-next'), change);
      show($('race-on'), !!on);
      $('race-line').textContent = line;
      show($('race-line'), !!line);
      $('race-list').classList.toggle('has-places', rows.some((r) => r.place));
      $('race-list').replaceChildren(...rows.map(({ hero, name, me, away, note, place }) => (
        make('li', [me && 'is-me', away && 'is-away'].filter(Boolean).join(' '), make('b', 'race-place', place), face(hero), make('span', '', name), make('small', '', note)))));
      show($('race-go'), can);
      $('race-go').textContent = go;
      show($('race-call'), call);
    },

    setTrack(list) {
      const now = JSON.stringify(list);
      if (now === track) return;
      track = now;
      riders.clear();
      $('track').replaceChildren(...list.map(({ n, hero, me, away }) => {
        const node = make('i', [me && 'is-me', away && 'is-away'].filter(Boolean).join(' '), face(hero));
        riders.set(n, { node, at: -1 });
        return node;
      }));
    },

    // From 0 to 1 along the way.
    moveTrack(all) {
      for (const [n, at] of all) {
        const it = riders.get(n);
        if (!it || it.at === at) continue;
        it.at = at;
        it.node.style.setProperty('--at', at);
      }
    },

    // The names over the friends' heroes. `at` is where on the screen, or null. Each is a line higher than the last, as
    // they often stand together.
    setTags(list) {
      while (tags.length > list.length) tags.pop().remove();
      while (tags.length < list.length) {
        const node = make('span', 'race-tag');
        $('race-tags').append(node);
        tags.push(node);
      }
      list.forEach(({ name, at, up }, i) => {
        const node = tags[i];
        if (node.textContent !== name) node.textContent = name;
        node.hidden = !at;
        if (at) node.style.transform = `translate(${at.x.toFixed(1)}px, ${(at.y - up * 17).toFixed(1)}px) translate(-50%, -100%)`;
      });
    },

    countDown(words) {
      const node = $('count');
      node.textContent = words;
      show(node, true);
      node.classList.remove('is-new');
      void node.offsetWidth;
      node.classList.add('is-new');
      clearTimeout(timer);
      timer = setTimeout(() => show(node, false), 950);
    },
  };
}
