// What the pages of the scroll are made of.
import { art } from '../assets/art.js';

export function make(tag, name, ...inside) {
  const node = document.createElement(tag);
  if (name) node.className = name;
  node.append(...inside);
  return node;
}

export function leaf(label, fn, name = 'leaf') {
  const b = make('button', name, label);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
}

export function pic(name, look = '') {
  const img = make('img', look);
  img.alt = '';
  img.src = art(name);
  return img;
}

// The badge of someone who has given the maker a gift: a small one beside a name, or the large one that says so itself.
export function contributor(size = 'small') {
  const img = pic(size === 'large' ? 'scroll-contributor' : 'scroll-contributor-small', `contributor is-${size}`);
  img.alt = 'Contributor';
  return img;
}

// A name, with the small badge held to its last word, so that it never stands on a line alone.
export function titled(name, badge) {
  if (!badge) return make('b', '', name);
  const cut = name.lastIndexOf(' ') + 1;
  return make('b', '', name.slice(0, cut), make('span', 'last-word', name.slice(cut), contributor()));
}

// The name of a page or of a part of it, on a ribbon.
export const ribbon = (words, look = '') => make('h3', `ribbon ${look}`, make('span', '', words));

// With a red 1, for something still to be done there.
export function marked(button, n = 1) {
  button.append(make('small', '', String(n)));
  return button;
}

// Says so above `list` if `answer` takes longer than most do, and gives the answer.
export async function patient(list, answer) {
  const word = make('p', 'board-word', 'One moment.');
  const timer = setTimeout(() => list.before(word), 700);
  const got = await answer;
  clearTimeout(timer);
  word.remove();
  return got;
}
