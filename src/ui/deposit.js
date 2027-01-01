// What new achievements are worth flies up into the player's own level, one achievement after another, each as soon as
// all of it is in sight. Until the last has paid in, the level and its bar stay at the top of the page.
import { RANK } from '../data/deeds.js';
import { levelAt } from '../sim/record.js';
import { shower } from './grail-banner.js';
import { make } from './leaves.js';
import { restart } from './parts.js';

// How long a mote flies, and how long after it the next one leaves, in milliseconds.
const FLIGHT = 780;
const APART = 36;
// The part of the flight, from 0 to 1, in which it leaps out of the achievement.
const LEAP = 0.42;
// How far one achievement has paid in, from 0 to 1, when the next begins.
const NEXT_AT = 0.25;
// How soon the bar has caught up with a mote that landed, and how long a full one is seen, in milliseconds.
const CATCH_UP = 70;
const FULL = 60;
// What each mote adds to the glow of the bar, how soon that fades, and the time from one beat to the next, in milliseconds.
const GLOW_EACH = 0.3;
const GLOW_FADES = 260;
const BEAT = 340;
// Levels gained closer together than this share one sound.
const SOUND_APART = 200;

const motesFor = (points) => Math.min(24, 9 + Math.ceil(points / 6));
const longFor = (points) => FLIGHT + (motesFor(points) - 1) * APART;

const wait = (long) => new Promise((done) => setTimeout(done, long));
const frame = () => new Promise(requestAnimationFrame);

// A player's level on a shield, and how far it is to the next.
export function createStanding(points) {
  const number = make('b');
  const word = make('span');
  const badge = make('div', 'badge', number, word);
  const bar = make('div', 'rank-bar', make('i'), make('b', '', 'XP'));
  const xp = make('p', 'rank-xp');
  const paint = ({ level, u, left, need }) => {
    number.textContent = String(level);
    word.textContent = `Level ${level}`;
    bar.style.setProperty('--u', u);
    xp.textContent = level === RANK.most ? 'The highest level' : `${Math.floor(left)} / ${need} XP`;
  };
  paint(levelAt(points));
  return { node: make('div', 'standing', badge, bar, xp), badge, number, bar, paint };
}

// `rows` are the new achievements, each a `node` on the page and its `deed`. `from` is what the player had without them.
export async function deposit({ standing, rows, from, body, layer, isCalm, onTaken, handlers }) {
  const { node, badge, number, bar, paint } = standing;
  const waiting = rows.slice();
  // The points that have arrived, and those the bar shows by now.
  let landed = from;
  let shown = from;
  let over = false;
  // How brightly the bar glows, from 0 to 1: every mote adds to it, and it fades by itself.
  let glow = 0;
  let rang = 0;
  let dims = 0;
  const alive = () => node.isConnected && layer.offsetParent !== null;

  function middle(rect) {
    const host = layer.getBoundingClientRect();
    return { x: rect.left - host.left + rect.width / 2, y: rect.top - host.top + rect.height / 2 };
  }

  // One the player has already scrolled past counts too, or the bar would never let go.
  const reached = (row) => row.node.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom;

  // It leaps out to `out`, and from there it is drawn into `b`.
  async function fly(mote, a, out, b, delay) {
    mote.style.opacity = 0;
    const begun = performance.now() + delay;
    while (alive()) {
      const u = Math.min(1, (performance.now() - begun) / FLIGHT);
      if (u >= 1) return;
      if (u > 0) {
        const leap = Math.min(1, u / LEAP);
        const far = 1 - (1 - leap) ** 3;
        const pull = (Math.max(0, u - LEAP) / (1 - LEAP)) ** 2.4;
        const x = a.x + (out.x - a.x) * far;
        const y = a.y + (out.y - a.y) * far;
        mote.style.opacity = Math.min(1, u * 12);
        mote.style.transform = `translate(${x + (b.x - x) * pull}px, ${y + (b.y - y) * pull}px) scale(${0.3 + 1.1 * far - 0.7 * pull})`;
      }
      await frame();
    }
  }

  async function pour(row) {
    const { points } = row.deed;
    if (isCalm()) {
      landed += points;
      handlers.onXp(1);
      row.node.classList.add('is-paid');
      return;
    }
    restart(row.node, 'gives');
    handlers.onXpPour();
    const a = middle(row.node.querySelector('.gem').getBoundingClientRect());
    // From under the bar, if the achievement itself is behind it.
    a.y = Math.max(a.y, middle(node.getBoundingClientRect()).y + node.offsetHeight / 2);
    // All of them go into the gem at the foot of the bar.
    const b = middle(bar.lastChild.getBoundingClientRect());
    const n = motesFor(points);
    await Promise.all(Array.from({ length: n }, async (_, i) => {
      const share = Math.floor((points * (i + 1)) / n) - Math.floor((points * i) / n);
      const side = ((i * 37) % 100) * 1.5 - 28;
      const up = ((i * 53) % 90) - 45;
      const mote = make('i', `mote mote-${i % 3}`);
      mote.style.setProperty('--size', `${15 + ((i * 7) % 12)}px`);
      layer.append(mote);
      await fly(mote, a, { x: a.x + side, y: a.y - up }, b, i * APART);
      mote.remove();
      landed += share;
      if (!alive()) return;
      glow = Math.min(1, glow + GLOW_EACH);
      handlers.onXp((i + 1) / n);
    }));
    row.node.classList.add('is-paid');
  }

  // The next number drops onto the shield. Nothing waits for it: the bar goes on with the motes.
  function levelUp() {
    const now = performance.now();
    if (now - rang > SOUND_APART) {
      rang = now;
      handlers.onRankUp();
    }
    if (isCalm()) return;
    badge.querySelector('.old')?.remove();
    const old = make('b', 'old', number.textContent);
    old.addEventListener('animationend', () => old.remove());
    badge.append(old);
    // Where the phone asks for less motion it does not fly off, and would lie over the new number.
    if (!old.getAnimations().length) old.remove();
    const at = middle(badge.getBoundingClientRect());
    const burst = make('span', 'burst');
    burst.style.translate = `${at.x}px ${at.y}px`;
    layer.append(burst);
    shower(burst, 22);
    setTimeout(() => burst.remove(), 1500);
    restart(badge, 'rises-to');
    restart(bar, 'is-full');
    clearTimeout(dims);
    dims = setTimeout(() => bar.classList.remove('is-full'), 420);
  }

  // Keeps the bar with what has landed, through every level on the way.
  async function climb() {
    let before = performance.now();
    while (!over && alive()) {
      await frame();
      const now = performance.now();
      const long = now - before;
      before = now;
      if (shown !== landed) {
        const { level, left, need } = levelAt(shown);
        const full = level === RANK.most ? Infinity : Math.round(shown - left + need);
        const step = Math.max(need * long / 1000, (landed - shown) * (1 - Math.exp(-long / CATCH_UP)));
        shown = isCalm() ? landed : Math.min(landed, full, shown + step);
        if (shown < full) paint(levelAt(shown));
        else {
          levelUp();
          paint({ ...levelAt(full), u: 1 });
          await wait(FULL);
          paint(levelAt(full));
        }
      }
      glow *= Math.exp(-long / GLOW_FADES);
      // It beats while it glows.
      bar.style.setProperty('--glow', (glow * (0.65 + 0.35 * Math.sin((now / BEAT) * Math.PI * 2))).toFixed(3));
    }
  }

  // Back to its own place on the page, out over the top edge if that has been scrolled past.
  async function letGo() {
    const held = node.getBoundingClientRect();
    node.classList.remove('is-held');
    const far = held.top - node.getBoundingClientRect().top;
    if (far < 1 || isCalm()) return;
    node.classList.add('is-held');
    await node.animate([{ translate: '0 0' }, { translate: `0 ${-Math.min(far, held.height + 24)}px` }], { duration: 480, easing: 'cubic-bezier(0.5, 0, 0.8, 0.4)' }).finished;
    node.classList.remove('is-held');
  }

  node.classList.add('is-held');
  climb();
  await wait(500);
  const pours = [];
  while (waiting.length && alive()) {
    const at = waiting.findIndex(reached);
    if (at < 0) {
      await frame();
      continue;
    }
    const [row] = waiting.splice(at, 1);
    onTaken(row.deed);
    pours.push(pour(row));
    await wait(longFor(row.deed.points) * NEXT_AT);
  }
  await Promise.all(pours);
  while (shown !== landed && alive()) await frame();
  if (!alive()) return;
  await wait(900);
  over = true;
  if (alive()) await letGo();
}
