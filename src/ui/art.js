// Every painted picture by name, as a bundled URL.
const FILES = import.meta.glob('../art/*.webp', { eager: true, query: '?url', import: 'default' });

export function art(name) {
  return FILES[`../art/${name}.webp`];
}

export function hasArt(name) {
  return `../art/${name}.webp` in FILES;
}
