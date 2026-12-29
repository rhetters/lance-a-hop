// Everything that flies to a counter: coins, wood, stone and prestige, and the counters themselves.
// The counters always show what has landed, so they run a little behind the save.
import { restart, tok } from './parts.js';

// Flags out of a trumpet: how long each flies and how far apart they come, in ms, and how far out and up they are blown, in pixels.
const BLOWN = { time: 1700, apart: 260, out: 110, up: 40 };
const PURSE = ['gold', 'prestige', 'wood', 'stone'];

export function createCoins(el, handlers, isCalm) {
  const purse = { gold: 0, wood: 0, stone: 0, prestige: 0 };
  const inFlight = new Set();
  const show = (node, on) => {
    node.hidden = !on;
  };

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

  // The bag is emptied: coins leap out of it and stream up to the treasury, which counts them in.
  function pour(amount, from) {
    if (!amount) return;
    if (isCalm()) {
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

  // Coins stream from something on the screen up into the count.
  function shower(from) {
    if (isCalm()) return;
    const a = middle(from);
    const b = middle(el.scoreCoin);
    for (let i = 0; i < 16; i++) {
      const side = (((i * 37) % 100) / 100 - 0.5) * 220;
      const low = 20 + ((i * 53) % 40);
      throwToken('gold', [
        { transform: `translate(${a.x}px, ${a.y}px) scale(0.4)`, offset: 0, easing: 'cubic-bezier(0.15, 0.7, 0.4, 1)' },
        { transform: `translate(${a.x + side}px, ${a.y + low}px) scale(1.35) rotate(${side}deg)`, offset: 0.45, easing: 'cubic-bezier(0.6, 0, 0.8, 0.35)' },
        { transform: `translate(${b.x}px, ${b.y}px) scale(0.8)`, offset: 1 },
      ], { duration: 640, delay: i * 45 }, () => {
        restart(el.scoreCoin, 'bump');
        handlers.onBanked();
      });
    }
  }

  // One coin of many that leave a spot on the screen for the count, one after another.
  let trickled = 0;
  function trickle(from) {
    if (isCalm()) return void handlers.onBanked();
    const a = middle(from);
    const b = middle(el.scoreCoin);
    const side = ((((trickled += 1) * 37) % 100) / 100 - 0.5) * 90;
    throwToken('gold', [
      { transform: `translate(${a.x}px, ${a.y}px) scale(0.8)`, offset: 0, easing: 'cubic-bezier(0.15, 0.7, 0.4, 1)' },
      { transform: `translate(${a.x + side}px, ${a.y + 38}px) scale(1.25) rotate(${side}deg)`, offset: 0.4, easing: 'cubic-bezier(0.6, 0, 0.8, 0.35)' },
      { transform: `translate(${b.x}px, ${b.y}px) scale(0.8)`, offset: 1 },
    ], { duration: 560 }, () => {
      restart(el.scoreCoin, 'bump');
      handlers.onBanked();
    });
  }

  // Gold for a landing: what it was worth, and coins that leap up into the count.
  function earn(from, points, perfect) {
    const label = document.createElement('b');
    label.className = perfect ? 'plus is-perfect' : 'plus';
    label.textContent = `+${points}`;
    label.style.left = `${from.x}px`;
    label.style.top = `${from.y}px`;
    label.addEventListener('animationend', () => label.remove());
    el.flyers.append(label);
    if (isCalm() || el.app.classList.contains('on-points')) return;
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
  }

  // `shown` is what the player has met so far, so a new player sees only gold.
  function setPurse(values, shown) {
    for (const f of inFlight) {
      f.anim.cancel();
      f.node.remove();
    }
    inFlight.clear();
    for (const res of PURSE) {
      setPurseValue(res, values[res] || 0);
      show(el.purse[res], shown.includes(res));
    }
  }

  // A token rises from where it was found, then flies to its counter and is counted on arrival.
  function fly(res, from, count = 1) {
    show(el.purse[res], true);
    const n = Math.min(count, 4);
    const { x: tx, y: ty } = middle(el.purse[res].querySelector('.tok'));
    for (let i = 0; i < n; i++) {
      const share = Math.floor((count * (i + 1)) / n) - Math.floor((count * i) / n);
      const arrive = () => {
        setPurseValue(res, purse[res] + share);
        bumpCoin(res);
      };
      if (isCalm() || !from) {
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
  }

  // Flags blown out of a trumpet: slowly out of its mouth, the way it points, then round and ever faster up to their counter.
  // `bell` tells where the mouth is now, as the picture still slides along after a landing.
  function blow(res, bell, count) {
    if (isCalm() || !bell()) return void fly(res, null, count);
    show(el.purse[res], true);
    for (let i = 0; i < count; i++) {
      const node = tok(res);
      node.classList.add('fly');
      node.style.visibility = 'hidden';
      el.flyers.append(node);
      const entry = { node, anim: { cancel: () => cancelAnimationFrame(next) } };
      inFlight.add(entry);
      let from = bell();
      let began = 0;
      const step = (now) => {
        began ||= now + i * BLOWN.apart;
        const t = Math.min(1, (now - began) / BLOWN.time);
        if (t >= 1) {
          inFlight.delete(entry);
          node.remove();
          setPurseValue(res, purse[res] + 1);
          return void bumpCoin(res);
        }
        next = requestAnimationFrame(step);
        if (t < 0) return;
        from = bell() || from;
        const half = node.offsetWidth / 2;
        const to = middle(el.purse[res].querySelector('.tok'));
        const u = 0.3 * t + 0.7 * t ** 3;
        const [a, b, c, d] = [(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3];
        const x = (a + b) * from.x + b * from.side * BLOWN.out + (c + d) * (to.x + 13);
        const y = (a + b) * from.y - b * BLOWN.up + c * (to.y + 13 + (from.y - to.y) * 0.45) + d * (to.y + 13);
        const size = t < 0.25 ? 0.35 + 3.4 * t : 1.2 - 0.4 * (t - 0.25);
        node.style.visibility = '';
        node.style.transform = `translate(${x - half}px, ${y - half}px) scale(${size})`;
      };
      let next = requestAnimationFrame(step);
    }
  }

  return { earn, trickle, fly, blow, middle, pour, setPurse, shower };
}
