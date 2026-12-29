// A short buzz of the phone in the hand. Android can on the web too; iPhones only in an app, and with taps of their own.
import { registerPlugin } from '@capacitor/core';
import { onIPhone } from './home.js';

const web = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0;
const can = web || onIPhone;
let on = true;

export const canBuzz = () => can;

export function setBuzz(value) {
  on = value;
}

// In milliseconds, or a list of buzz, pause, buzz.
const BUZZES = { land: 9, perfect: 20, rally: [18, 40, 28], fall: 55, grail: [40, 60, 40, 60, 90] };
// Our own, in ios/App/App/TapsPlugin.swift.
const Taps = onIPhone ? registerPlugin('Taps') : null;
const TAPS = { land: 'light', perfect: 'medium', rally: 'success', fall: 'heavy', grail: 'success' };

// An iPhone wants to be woken a moment before a tap, or the first one comes late and holds up the picture.
export function buzzSoon() {
  if (onIPhone && on) Taps.ready();
}

export function buzz(what) {
  if (!can || !on) return;
  if (onIPhone) return void Taps.tap({ kind: TAPS[what] });
  try {
    navigator.vibrate(BUZZES[what]);
  } catch { /* not allowed just now */ }
}
