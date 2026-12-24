import { defineConfig } from 'vite';
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';

function listFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listFiles(p));
    else out.push(p);
  }
  return out;
}

// Writes dist/sw.js with a precache list of every built file, so the game runs offline.
function precacheServiceWorker() {
  let outDir = 'dist';
  return {
    name: 'precache-service-worker',
    apply: 'build',
    configResolved(cfg) {
      outDir = cfg.build.outDir;
    },
    closeBundle() {
      const files = listFiles(outDir)
        .map((f) => relative(outDir, f).split('\\').join('/'))
        .filter((f) => f !== 'sw.js' && !f.endsWith('.map') && !/\/music-[^/]*$/.test(f));
      const hash = createHash('sha256');
      for (const f of files.sort()) hash.update(f).update(readFileSync(join(outDir, f)));
      const version = hash.digest('hex').slice(0, 12);
      const template = readFileSync('src/platform/sw-template.js', 'utf8');
      const sw = template
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(['./', ...files.map((f) => './' + f)], null, 2));
      writeFileSync(join(outDir, 'sw.js'), sw);
    },
  };
}

// Songs keep the same address for ever. A phone goes on running its saved copy of the game for one
// visit after an update, and that copy must still find its songs. These are the addresses that were
// already out there; a song not listed is served under its own plain name.
const SONG_FILES = {
  'music-camelot': 'music-camelot-BF0etFtr.mp3',
  'music-grail': 'music-grail-CNkfQYXK.mp3',
  'music-menu': 'music-menu-BQvK0gYC.mp3',
  'music-people': 'music-people-dIWI-pV5.mp3',
  'music-results': 'music-results-BC6vF_qT.mp3',
  'music-stage-01-03': 'music-stage-01-03-Dw1ACj-i.mp3',
  'music-stage-04-06': 'music-stage-04-06-D7evKP1u.mp3',
  'music-stage-07': 'music-stage-07-DTnsb9oT.mp3',
  'music-stage-08': 'music-stage-08-CMo2A1dr.mp3',
  'music-stage-09-10': 'music-stage-09-10-CxdfArem.mp3',
};

function assetName({ names, name }) {
  const file = names?.[0] || name || '';
  if (!/^music-.*\.(mp3|ogg|m4a)$/.test(file)) return 'assets/[name]-[hash][extname]';
  return `assets/${SONG_FILES[file.replace(/\.\w+$/, '')] || file}`;
}

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: { output: { assetFileNames: assetName } },
    chunkSizeWarningLimit: 800,
  },
  plugins: [precacheServiceWorker()],
});
