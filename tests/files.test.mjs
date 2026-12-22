import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);

/** Every module reachable from src/main.js via relative imports. */
function moduleGraph() {
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    assert.ok(existsSync(file), `missing module ${relative(ROOT, file)}`);
    seen.add(file);
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/(?:from\s+|import\()\s*'(\.[^']+)'/g)) visit(resolve(dirname(file), m[1]));
  };
  visit(join(ROOT, 'src/main.js'));
  return [...seen].map((f) => relative(ROOT, f).split('\\').join('/'));
}

test('every module imported by the game exists', () => {
  assert.ok(moduleGraph().length > 10);
});

test('service worker precaches every game module, and every listed file exists', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  const listed = JSON.parse(sw.match(/const PRECACHE = (\[[\s\S]*?\]);/)[1]);
  for (const f of listed.slice(1)) assert.ok(existsSync(join(ROOT, f)), `sw.js lists missing file ${f} (run: npm run sw)`);
  for (const f of moduleGraph()) assert.ok(listed.includes('./' + f), `sw.js does not cache ${f} (run: npm run sw)`);
});

test('index.html assets exist and three.js is vendored', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  for (const m of html.matchAll(/(?:href|src)="\.\/([^"]+)"/g)) assert.ok(existsSync(join(ROOT, m[1])), m[1]);
  assert.ok(existsSync(join(ROOT, 'vendor/three/three.module.min.js')));
  assert.ok(readFileSync(join(ROOT, 'vendor/three/three.module.min.js'), 'utf8').includes('./three.core.min.js'));
});
