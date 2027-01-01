import test from 'node:test';
import assert from 'node:assert/strict';
import { bindInput } from '../src/platform/input.js';

function thumb() {
  const on = {};
  const heard = [];
  const note = (name) => () => heard.push(name);
  bindInput({ addEventListener: (type, fn) => (on[type] = fn), setPointerCapture() {} }, { down: note('down'), up: note('up'), cancel: note('cancel'), move() {} });
  const touch = (type, pointerId, isPrimary) => on[type]({ pointerId, isPrimary, pointerType: 'touch', preventDefault() {} });
  return { heard, touch };
}

test('a second finger does nothing while the first is down', () => {
  const { heard, touch } = thumb();
  touch('pointerdown', 1, true);
  touch('pointerdown', 2, false);
  touch('pointerup', 2, false);
  touch('pointerup', 1, true);
  assert.deepEqual(heard, ['down', 'up']);
});

test('a finger the phone never said was lifted does not leave the game deaf', () => {
  const { heard, touch } = thumb();
  touch('pointerdown', 1, true);
  touch('pointerdown', 7, true);
  touch('pointerup', 7, true);
  assert.deepEqual(heard, ['down', 'cancel', 'down', 'up']);
});
