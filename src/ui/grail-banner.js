import { make } from './leaves.js';

// The banner for the Grail: a ribbon that unrolls out of a glow, written on a letter at a time.
const WON = ['You found the Holy Grail!', 'Congratulations!'];
const SPARKS = 16;
// Milliseconds until the way home is offered: about 2 seconds after the last letter is down.
export const HOME_AFTER = 5600;

export function writeWon(at) {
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
export function sparkle(at, count, wait) {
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

// Sparks that fly out of something all at once, to every side.
export function shower(at, count) {
  for (let i = 0; i < count; i++) {
    const s = make('i', 'fleck');
    const turn = (i / count) * Math.PI * 2;
    const far = 72 + ((i * 29) % 70);
    s.style.setProperty('--x', `${Math.round(Math.cos(turn) * far * 1.35)}px`);
    s.style.setProperty('--y', `${Math.round(Math.sin(turn) * far * 0.85)}px`);
    s.style.setProperty('--size', `${18 + ((i * 7) % 19)}px`);
    s.style.setProperty('--long', `${800 + ((i * 97) % 500)}ms`);
    at.append(s);
    setTimeout(() => s.remove(), 1400);
  }
}
