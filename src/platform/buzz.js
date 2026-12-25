// A short buzz of the phone in the hand. Android browsers can; iPhones only in an app.
const can = typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && navigator.maxTouchPoints > 0;
let on = true;

export const canBuzz = () => can;

export function setBuzz(value) {
  on = value;
}

// In milliseconds, or a list of buzz, pause, buzz.
const BUZZES = { land: 9, perfect: 20, rally: [18, 40, 28], fall: 55, grail: [40, 60, 40, 60, 90] };

export function buzz(what) {
  if (!can || !on) return;
  try {
    navigator.vibrate(BUZZES[what]);
  } catch { /* not allowed just now */ }
}
