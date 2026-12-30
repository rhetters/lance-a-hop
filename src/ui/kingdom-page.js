// Expand the Kingdom: four bars that all players fill together. Holding Give pours, faster the longer it is held.
import { HANDFUL, KINGDOM } from '../data/kingdom.js';
import { openStep, roomFor, timeLeft } from '../sim/kingdom.js';
import { shower } from './grail-banner.js';
import { make, pic } from './leaves.js';
import { restart, tok } from './parts.js';

const NAMES = { gold: 'Gold', wood: 'Wood', stone: 'Stone', prestige: 'Prestige' };
// From one handful to the next while Give is held, and how long until it pours at its fastest, in milliseconds.
const EVERY = 75;
const FASTEST = 1800;
// The part of the purse that goes with each handful by then.
const PART = 0.035;
const FLIGHT = 520;
// How long a filled step is looked at before the next one.
const GROWN = 3400;

const $ = (id) => document.getElementById(id);
const count = (n) => n.toLocaleString('en-US');
// Two large numbers do not fit beside one another.
const goal = (n) => (n < 1e5 ? count(n) : n < 1e6 ? `${n / 1e3}K` : `${n / 1e6}M`);

export function createKingdomPage(handlers, isCalm) {
  const page = $('kingdom');
  const body = $('kingdom-body');
  const layer = make('div', 'motes');
  page.append(layer);
  let kingdom = null;
  let save = null;
  let rows = {};
  let pouring = null;
  let growing = false;
  // How many gifts are in the air. Until they have landed the bars are behind what has been given.
  let air = { n: 0 };
  // What the page was last laid out as: 'open', 'asking' or 'away', and for which step.
  let mode = 'open';
  let laid = 0;
  // The step whose bars are looked at. Only the one being filled can be given to.
  let shown = 0;
  // Once all are full, the last one is looked at.
  const atStep = () => Math.min(kingdom.step, KINGDOM.length - 1);

  function middle(node, u = 0.5) {
    const host = layer.getBoundingClientRect();
    const at = node.getBoundingClientRect();
    return { x: at.left - host.left + at.width * u, y: at.top - host.top + at.height / 2 };
  }

  const left = (step, long) => timeLeft(kingdom.until[step], Date.now(), long);
  // What has been filled comes when its countdown has run out, and not before.
  const comes = (step) => (left(step) ? `In ${left(step, false)}` : 'Coming soon');

  // The three things that wait: those that are open, the one being filled for, and those still ahead.
  function rewards() {
    return make('ol', 'grows', ...KINGDOM.map((step, i) => {
      const open = i < kingdom.step;
      const box = make('div', 'grows-pic', pic(step.art), ...(step.unknown && !open ? [make('b', '', '?')] : []), ...(open ? [] : [make('i', 'lock')]));
      const pick = make('button', '', box, make('span', '', step.opens), make('small', '', open ? comes(i) : `Step ${i + 1}`));
      pick.type = 'button';
      pick.setAttribute('aria-pressed', String(i === shown));
      pick.addEventListener('click', () => {
        if (pouring || growing || i === shown) return;
        handlers.onStepPicked();
        shown = i;
        lay();
      });
      return make('li', open ? 'is-open' : i === kingdom.step ? 'is-next' : 'is-ahead', pick);
    }));
  }

  // `filled` and `own` are what has landed, which is a little behind what has been given.
  function paint(row) {
    const { need, filled, own, bar } = row;
    bar.style.setProperty('--all', filled / need);
    bar.style.setProperty('--own', own / need);
    row.total.textContent = `${count(filled)} / ${goal(need)}`;
    row.mine.textContent = shown === kingdom.step || growing ? `You gave ${count(own)}` : '';
    row.node.classList.toggle('is-full', filled >= need);
  }

  function purse(row) {
    if (shown !== kingdom.step || !openStep(kingdom)) {
      row.hold.textContent = `You have ${count(save[row.res])}`;
      row.give.disabled = true;
      row.give.textContent = shown < kingdom.step ? 'Full' : 'Locked';
      return;
    }
    const full = kingdom.filled[row.res] >= row.need;
    // The server takes no more than the rides it has seen can have brought.
    const waits = !full && !!save.boardName && save[row.res] > 0 && kingdom.may[row.res] <= 0;
    row.hold.textContent = waits ? 'Ride to give more' : `You have ${count(save[row.res])}`;
    row.give.disabled = !roomFor(kingdom, save, row.res);
    row.give.textContent = full ? 'Full' : 'Give';
  }

  function line(res, need) {
    const row = {
      res, need, filled: shown < kingdom.step ? need : shown > kingdom.step ? 0 : kingdom.filled[res], own: shown === kingdom.step ? kingdom.own[res] : 0,
      bar: make('div', 'fills', make('i', 'all'), make('i', 'own')),
      total: make('b'), mine: make('small'), hold: make('small'), give: make('button', 'plate give', 'Give'),
    };
    row.give.type = 'button';
    row.give.setAttribute('aria-label', `Give ${NAMES[res]}`);
    row.node = make('li', `is-${res}`, tok(res), make('div', 'mid', make('p', '', make('span', '', NAMES[res]), row.total), row.bar, row.mine), make('div', 'hand', row.give, row.hold));
    row.give.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      row.give.setPointerCapture(e.pointerId);
      begin(row);
    });
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture']) row.give.addEventListener(kind, end);
    row.give.addEventListener('contextmenu', (e) => e.preventDefault());
    // From a keyboard, where there is no holding.
    row.give.addEventListener('click', (e) => {
      if (e.detail) return;
      begin(row);
      end();
    });
    paint(row);
    purse(row);
    return row;
  }

  function begin(row) {
    if (pouring || growing || row.give.disabled) return;
    pouring = { row, had: save[row.res], since: performance.now(), n: 0, timer: 0 };
    row.node.classList.add('is-pouring');
    handlers.onPourBegin(row.res);
    handful();
  }

  function handful() {
    const { row, had, since } = pouring;
    const u = Math.min(1, (performance.now() - since) / FASTEST);
    const { given, grew } = handlers.onGive(row.res, Math.max(HANDFUL[row.res], Math.round(had * PART * u * u)));
    if (!given) return end();
    throwOne(row, given, pouring.n, u, grew);
    pouring.n += 1;
    purse(row);
    if (grew) {
      growing = true;
      // The counts are already those of the next step.
      row.give.disabled = true;
      row.give.textContent = 'Full';
      return end();
    }
    if (row.give.disabled) return end();
    pouring.timer = setTimeout(handful, EVERY);
  }

  function end() {
    if (!pouring) return;
    const { row, n, timer } = pouring;
    clearTimeout(timer);
    pouring = null;
    row.node.classList.remove('is-pouring');
    if (!n) return;
    handlers.onPourEnd();
    // The bar flares once the last of it is in.
    setTimeout(() => {
      if (!row.node.isConnected) return;
      restart(row.node, 'is-given');
      if (!isCalm()) burst(row, Math.min(26, 6 + n));
      handlers.onGiven(row.res, n);
    }, isCalm() ? 0 : FLIGHT + 40);
  }

  const tip = (row) => middle(row.bar, Math.max(0.02, Math.min(0.98, row.filled / row.need)));

  function burst(row, size) {
    const at = tip(row);
    const from = make('span', 'burst');
    from.style.translate = `${at.x}px ${at.y}px`;
    layer.append(from);
    shower(from, size);
    setTimeout(() => from.remove(), 1500);
  }

  function throwOne(row, given, n, u, grew) {
    const mine = air;
    mine.n += 1;
    const land = () => {
      mine.n -= 1;
      row.filled += given;
      row.own += given;
      if (!row.node.isConnected) return;
      if (!mine.n) sync();
      paint(row);
      restart(row.bar, 'beats');
      handlers.onLanded(row.res, Math.min(1, n / 24));
      if (grew) grow();
    };
    if (isCalm()) return land();
    const a = middle(row.give);
    const b = tip(row);
    const side = ((n * 37) % 70) - 35;
    // More of them fly at once the faster it pours, but only the first carries the gift.
    for (let i = 0; i <= Math.floor(u * 2.5); i++) {
      const node = tok(row.res);
      node.classList.add('gift-flies');
      layer.append(node);
      const lift = 46 + ((n * 23 + i * 31) % 44);
      const x = (a.x + b.x) / 2 + side + i * 14;
      const anim = node.animate([
        { transform: `translate(${a.x}px, ${a.y}px) scale(0.6)`, easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' },
        { transform: `translate(${x}px, ${Math.min(a.y, b.y) - lift}px) scale(1.25) rotate(${side * 4}deg)`, offset: 0.45, easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
        { transform: `translate(${b.x}px, ${b.y}px) scale(0.5) rotate(${side * 9}deg)` },
      ], { duration: FLIGHT + i * 30, fill: 'both' });
      anim.onfinish = () => {
        node.remove();
        if (!i) land();
      };
    }
  }

  // The step is full: its lock springs open, and after a while the next one is laid out.
  function grow() {
    growing = true;
    handlers.onGrew();
    const won = body.querySelectorAll('.grows li')[laid];
    won.className = 'is-won';
    won.querySelector('small').textContent = comes(laid);
    body.querySelector('.kingdom-word').replaceChildren(make('b', '', 'The kingdom has grown'));
    if (!isCalm()) {
      for (const [i, wait] of [0, 260, 620, 1100].entries()) {
        setTimeout(() => {
          const at = middle(i % 2 ? body : won);
          const from = make('span', 'burst');
          from.style.translate = `${at.x}px ${i % 2 ? at.y : at.y - 12}px`;
          layer.append(from);
          shower(from, 34);
          setTimeout(() => from.remove(), 1500);
        }, wait);
      }
    }
    setTimeout(() => {
      growing = false;
      shown = atStep();
      if (!page.hidden) lay();
    }, GROWN);
  }

  // After word from the server: what others gave, and what of a gift was not taken. It waits until the bars are at rest.
  function sync() {
    if (page.hidden || mode !== 'open' || pouring || growing || air.n) return;
    if (laid !== kingdom.step && shown !== laid) return lay();
    if (laid !== kingdom.step) {
      // Someone else has filled the rest, and all who look on see it grow.
      for (const row of Object.values(rows)) {
        row.filled = row.need;
        paint(row);
        row.give.disabled = true;
        row.give.textContent = 'Full';
      }
      return grow();
    }
    if (shown !== laid) return void Object.values(rows).forEach(purse);
    const clock = body.querySelector('.kingdom-clock');
    if (clock) clock.textContent = clockNow();
    for (const row of Object.values(rows)) {
      row.need = kingdom.needs[kingdom.step][row.res];
      row.filled = kingdom.filled[row.res];
      row.own = kingdom.own[row.res];
      paint(row);
      purse(row);
    }
  }

  // Before the server has answered, and when it cannot be reached.
  const told = () => make('div', 'card no-word', make('p', '', mode === 'asking' ? 'Word is sent to all the kingdom.' : 'The kingdom cannot be reached. Try again when you are online.'));

  const clockNow = () => (left(kingdom.step) ? `${left(kingdom.step)} left` : '');

  function word() {
    if (shown < kingdom.step) return make('p', 'kingdom-word', 'You have all built this together.');
    if (shown > kingdom.step) return make('p', 'kingdom-word', `This opens when step ${shown} is full.`);
    const clock = clockNow() ? [make('b', 'kingdom-clock', clockNow())] : [];
    if (save.boardName) return make('div', 'kingdom-word', ...clock, make('p', '', 'All players fill these together. Hold Give to pour.'));
    const take = make('button', 'plate take-name', 'Take a name to give');
    take.type = 'button';
    take.addEventListener('click', () => {
      close();
      handlers.onKingdomName();
    });
    return make('div', 'kingdom-word', ...(clock.length ? clock : [make('p', '', 'All players fill these together.')]), take);
  }

  function lay() {
    layer.replaceChildren();
    air = { n: 0 };
    laid = kingdom.step;
    if (mode !== 'open') return void body.replaceChildren(told());
    rows = Object.fromEntries(Object.entries(kingdom.needs[shown]).map(([res, need]) => [res, line(res, need)]));
    body.replaceChildren(
      rewards(),
      word(),
      make('ul', 'fill-list', ...Object.values(rows).map((r) => r.node)),
    );
  }

  function close() {
    end();
    page.hidden = true;
    handlers.onKingdomClosed();
  }
  $('kingdom-back').addEventListener('click', close);

  return {
    sync,
    open(all, own, how) {
      // Already there, and perhaps in the middle of pouring.
      if (!page.hidden && mode === 'open' && how === 'open') return sync();
      kingdom = all;
      save = own;
      mode = how;
      shown = atStep();
      growing = false;
      page.hidden = false;
      lay();
    },
  };
}
