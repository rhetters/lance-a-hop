import test from 'node:test';
import assert from 'node:assert/strict';
import { load, resetProgress } from '../src/platform/persistence.js';

function loadFrom(saved) {
  globalThis.window = { localStorage: { getItem: () => (saved ? JSON.stringify(saved) : null), setItem() {} } };
  try {
    return load();
  } finally {
    delete globalThis.window;
  }
}

test('music is on from the first run', () => {
  assert.equal(loadFrom(null).music, true);
});

test('music is on for a save from before the player chose', () => {
  assert.equal(loadFrom({ music: null, runs: 0 }).music, true);
});

test('music a player turned off stays off, through a reset too', () => {
  const data = loadFrom({ music: false, runs: 3 });
  assert.equal(data.music, false);
  assert.equal(resetProgress(data).music, false);
});
