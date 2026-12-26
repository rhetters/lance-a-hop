import { App } from '@capacitor/app';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { HOME } from './board.js';
import { inApp } from './home.js';

// Hands a picture to the phone's own share sheet, or saves it where there is none. True if it went anywhere.
export async function sharePicture(canvas, name, text) {
  if (inApp) {
    try {
      const { uri } = await Filesystem.writeFile({ path: name, data: canvas.toDataURL('image/png').split(',')[1], directory: Directory.Cache });
      await Share.share({ text, files: [uri] });
      return true;
    } catch {
      return false;
    }
  }
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) return false;
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return true;
    } catch (e) {
      // The player changed their mind.
      if (e.name === 'AbortError') return false;
    }
  }
  const link = document.createElement('a');
  link.download = name;
  link.href = URL.createObjectURL(blob);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  return true;
}

// The code comes after a #, which no server is told of. The app has no page of its own, so its links go by the
// leaderboard's server: that opens the app, or gives a button that does. The button has the code after a ? instead, which goes straight to the app.
const LINK = /[#?](friend|race)=(\w{6})$/;
const page = () => (inApp ? `${HOME}/join` : `${window.location.origin}${window.location.pathname}`);

// Hands a code to the phone's own share sheet, or copies it where there is none. Says which, or false for neither.
async function send(kind, code, text) {
  const url = `${page()}#${kind}=${code}`;
  try {
    if (inApp) {
      await Share.share({ text, url });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ text, url });
      return 'shared';
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'copied';
  } catch {
    return false;
  }
}

export const shareInvite = (code) => send('friend', code, `Be my friend in Lance-a-Hop. Tap the link, or type the code ${code} under Social.`);
export const shareRace = (code) => send('race', code, 'Race me in Lance-a-Hop. Tap the link, or look under Social in the game.');

// The `kind` and `code` of the link the game was opened with, once, or null. Also calls `later` when one comes while
// the game is open.
export function codeInLink(later) {
  if (inApp) {
    // Also tells of the one that the app was opened with.
    App.addListener('appUrlOpen', ({ url }) => {
      const [, kind, code] = LINK.exec(url) || [];
      if (code) later({ kind, code: code.toUpperCase() });
    });
    return null;
  }
  const take = () => {
    const [, kind, code] = LINK.exec(window.location.hash) || [];
    if (!code) return null;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return { kind, code: code.toUpperCase() };
  };
  window.addEventListener('hashchange', () => later(take()));
  return take();
}
