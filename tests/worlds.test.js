import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, armorFor, contrast, TABARD } from '../src/worlds.js';

test('there are 10 worlds, each with 3 to 4 platform objects, none shared', () => {
  assert.equal(WORLDS.length, 10);
  const all = new Set();
  for (const w of WORLDS) {
    assert.ok(w.types.length >= 3 && w.types.length <= 4, w.name);
    for (const t of w.types) {
      assert.ok(!all.has(t), `${t} reused`);
      all.add(t);
    }
  }
});

test('knight armor holds at least 3:1 against every platform top', () => {
  WORLDS.forEach((w, i) => {
    const c = contrast(armorFor(i), w.top);
    assert.ok(c >= 3, `${w.name}: ${c.toFixed(2)}`);
  });
  assert.equal(TABARD, '#D9432B');
});

test('no world uses a purple to blue background', () => {
  for (const w of WORLDS) {
    const n = parseInt(w.sky.slice(1), 16);
    const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    assert.ok(!(b > g + 30 && r > g + 10), `${w.name} sky reads purple`);
  }
});
