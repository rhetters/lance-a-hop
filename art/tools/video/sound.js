// Runs in a page of the dev server. Plays what the game asked its audio for, each at its moment, and gives back the sound.
// Only what the code makes itself and the recorded coins and chains: the songs and the sounds from Pixabay stay out,
// as their pages are not known and a copyright check could not be answered (docs/marketing.md).
window.makeSound = async (log, seconds) => {
  const { Songs } = await import('/src/audio/songs.js');
  const { Audio } = await import('/src/audio/audio.js');
  Songs.prototype.play = () => false;
  const rate = 48000, off = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate), go = OfflineAudioContext.prototype.resume.bind(off);
  Object.defineProperty(off, 'state', { get: () => 'running' });
  window.AudioContext = function () { return off; };
  const a = new Audio();
  a.music = true;
  a.begin();
  a.musicBus.gain.value = 1.1;
  await new Promise((r) => setTimeout(r, 2500));
  for (const n of ['long-fall', 'big-bubble', 'tada', 'chime', 'gift']) delete a.samples[n];
  const due = new Map(), quantum = 128 / rate;
  for (const [at, name, args] of log) { const k = Math.max(1, Math.round(at / quantum)); if (!due.has(k)) due.set(k, []); due.get(k).push([name, args]); }
  const wrong = new Set();
  for (const [k, calls] of due) if (k * quantum < seconds) off.suspend(k * quantum).then(() => { for (const [n, args] of calls) try { a[n](...args); } catch (e) { wrong.add(`${n}: ${e}`); } go(); });
  const out = await off.startRendering(), L = out.getChannelData(0), R = out.getChannelData(1), pcm = new Int16Array(L.length * 2);
  for (let i = 0; i < L.length; i++) { pcm[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767; pcm[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
  const b = new Uint8Array(pcm.buffer); let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return { wrong: [...wrong], samples: Object.keys(a.samples), pcm: btoa(s) };
};
