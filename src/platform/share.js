// Hands a picture to the phone's own share sheet, or saves it where there is none. True if it went anywhere.
export async function sharePicture(canvas, name, text) {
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

// The code comes after a #, which no server is told of.
const INVITE = /^#friend=(\w{6})$/;

// Hands an invitation to the phone's own share sheet, or copies it where there is none. Says which, or false for neither.
export async function shareInvite(code) {
  const url = `${window.location.origin}${window.location.pathname}#friend=${code}`;
  const text = `Be my friend in Lance-a-Hop. Tap the link, or type the code ${code} under Social.`;
  try {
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

// The code in the link the game was opened with, once. Also calls `later` when one comes while the game is open.
export function inviteInLink(later) {
  const take = () => {
    const code = INVITE.exec(window.location.hash)?.[1].toUpperCase() || '';
    if (code) window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return code;
  };
  window.addEventListener('hashchange', () => {
    const code = take();
    if (code) later(code);
  });
  return take();
}
