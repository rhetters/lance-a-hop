// The game as an app on its device: going away, coming back, the back button, and playing without a connection.
import { App } from '@capacitor/app';
import { HOME } from './board.js';
import { inApp, onIPhone } from './home.js';

// Both stores want the way to it inside the game. It opens in the phone's browser.
export const showPrivacy = () => window.open(`${HOME}/privacy`, '_blank', 'noopener');

// `away` is called whenever the game may be about to close, `hidden` when it goes out of sight, and
// `back` when it is seen again. `away` can be called more than once.
export function onAwayAndBack({ away, hidden, back }) {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      away();
      hidden();
    } else back();
  });
  window.addEventListener('pagehide', away);
}

// Android's back button or swipe. `back` goes one step back in the game, and gives false where there is none left:
// then the game goes out of sight, as Android's own apps do.
export function onBackButton(back) {
  if (!inApp) return;
  App.addListener('backButton', () => {
    if (!back()) App.minimizeApp();
  });
}

// On an iPhone the game falls quiet with the switch on its side. Called before any sound is made.
export function respectSilentSwitch() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
  } catch { /* not supported */ }
}

// The iPhone app lets sound start without a tap. The first time the owner opened it nothing was heard until it was
// opened again (2026-12-29). The likely cause is that early start, so the first tap starts the sound once more.
export const soundMayBeDeaf = onIPhone;

// Keeps a copy of the whole game on the device. Only for the website: a store app carries its own.
export function keepOffline() {
  if (inApp || !import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
