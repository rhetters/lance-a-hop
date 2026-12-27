// Small pieces the pages are put together from.
import { art } from '../assets/art.js';

export function tok(res) {
  const i = document.createElement('i');
  i.className = `tok tok-${res === 'prestige' ? 'flag' : res}`;
  return i;
}

// The player's own level, in the gem that experience goes into. A shield would be a hero's.
export function gem(level) {
  const i = document.createElement('i');
  i.className = 'level-gem';
  i.textContent = String(level);
  return i;
}

// What something costs, one kind to a line, standing next to its button.
export function price(cost, have) {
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

export function picture(name, locked) {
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

export function action(label, enabled, fn) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'act';
  b.disabled = !enabled;
  b.append(label);
  b.addEventListener('click', fn);
  return b;
}

export function words(name, line) {
  const box = document.createElement('div');
  box.className = 'who';
  const b = document.createElement('b');
  b.textContent = name;
  const s = document.createElement('span');
  s.textContent = line;
  box.append(b, s);
  return box;
}

// The small gold shield with a hero's level.
export function levelMark(level) {
  const b = document.createElement('b');
  b.className = 'level';
  b.textContent = String(level);
  return b;
}

// Plays a class's animation from the start, even if it is already on.
export function restart(node, name) {
  node.classList.remove(name);
  void node.offsetWidth;
  node.classList.add(name);
}
