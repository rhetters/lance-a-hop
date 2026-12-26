// A short buzz of the phone in the hand. Android can on the web too; iPhones only in an app, and with taps of their own.
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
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
const TAPS = {
  land: () => Haptics.impact({ style: ImpactStyle.Light }),
  perfect: () => Haptics.impact({ style: ImpactStyle.Medium }),
  rally: () => Haptics.notification({ type: NotificationType.Success }),
  fall: () => Haptics.impact({ style: ImpactStyle.Heavy }),
  grail: () => Haptics.notification({ type: NotificationType.Success }),
};

export function buzz(what) {
  if (!can || !on) return;
  if (onIPhone) return void TAPS[what]().catch(() => {});
  try {
    navigator.vibrate(BUZZES[what]);
  } catch { /* not allowed just now */ }
}
