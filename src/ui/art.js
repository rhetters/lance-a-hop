// Every painted picture by name, as a bundled URL.
const FILES = import.meta.glob('../art/*.{webp,svg}', { eager: true, query: '?url', import: 'default' });

export function art(name) {
  // A painting takes the place of a drawing of the same name.
  return FILES[`../art/${name}.webp`] || FILES[`../art/${name}.svg`];
}

export function hasArt(name) {
  return `../art/${name}.webp` in FILES;
}
