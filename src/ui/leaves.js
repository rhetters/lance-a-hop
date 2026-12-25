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

// The name of a page or of a part of it, on a ribbon.
export const ribbon = (words, look = '') => make('h3', `ribbon ${look}`, make('span', '', words));

// With a red 1, for something still to be done there.
export function marked(button, n = 1) {
  button.append(make('small', '', String(n)));
  return button;
}
