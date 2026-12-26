// A second copy of what the player has, in the app's own storage: a phone short of space may clear the first one.
import { Preferences } from '@capacitor/preferences';
import { inApp } from './home.js';

const WAIT = 500;
const waiting = new Map();
let timer = 0;

function write() {
  clearTimeout(timer);
  timer = 0;
  for (const [key, value] of waiting) Preferences.set({ key, value }).catch(() => {});
  waiting.clear();
}

// Written a moment later, as the game saves many times in a row. `now` when it may be about to close.
export function keep(key, value) {
  if (!inApp) return;
  waiting.set(key, value);
  timer ||= setTimeout(write, WAIT);
}

export function keepNow() {
  if (timer) write();
}

// Puts back each of `keys` that is gone from the first place. True if there was any.
export async function bringBack(keys) {
  if (!inApp) return false;
  let any = false;
  for (const key of keys) {
    const { value } = await Preferences.get({ key });
    if (!value) continue;
    window.localStorage.setItem(key, value);
    any = true;
  }
  return any;
}
