// Plays the game a little on the virtual iPhone, for .github/workflows/iphone.yml. Never part of the real app.
// Each line that begins with TRY goes to the report, and TRY SHOT asks for a picture of the screen.
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const say = (...words) => console.log(`TRY ${words.join(' ')}`);
const shot = async (name) => {
  say('SHOT', name);
  await wait(8000);
};
window.addEventListener('error', (e) => say('ERROR', e.message, e.filename, e.lineno));
window.addEventListener('unhandledrejection', (e) => say('ERROR', e.reason?.message ?? e.reason));

async function step(name, act) {
  try {
    say(name, JSON.stringify((await act()) ?? 'done'));
  } catch (e) {
    say('ERROR', name, e?.message ?? e);
  }
}

const touch = (type) => $('stage').dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, clientX: 180, clientY: 500, bubbles: true, cancelable: true }));

async function frames(ms) {
  const from = performance.now();
  let n = 0;
  while (performance.now() - from < ms) {
    await new Promise(requestAnimationFrame);
    n += 1;
  }
  return Math.round((n * 1000) / (performance.now() - from));
}

await wait(6000);
await step('screen', () => {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)';
  document.body.append(probe);
  const { paddingTop, paddingBottom } = getComputedStyle(probe);
  probe.remove();
  return { width: innerWidth, height: innerHeight, paddingTop, paddingBottom, silentSwitch: navigator.audioSession?.type ?? 'none' };
});
if ($('enter').getClientRects().length) {
  await shot('door');
  $('enter').click();
  await wait(2500);
}
await shot('menu');
await step('song', () => new Promise((done, fail) => {
  const url = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /music-.*mp3/.test(n)) ?? window.TRY_SONG;
  const song = new Audio(url);
  song.volume = 0.1;
  song.onerror = () => fail(new Error(`cannot play ${url}`));
  song.play().then(() => setTimeout(() => done({ url, seconds: Math.round(song.duration), at: song.currentTime }), 2000), fail);
}));
await step('buzz', () => window.Capacitor.PluginHeaders.find((p) => p.name === 'Taps').methods.map((m) => m.name));
await step('second save', () => window.Capacitor.Plugins.Preferences.keys());
$('crest').click();
await wait(1500);
await shot('settings');
$('settings-back').click();
await wait(1500);
$('to-notice').click();
await wait(500);
[...document.querySelectorAll('#notice-tabs button')].find((b) => b.textContent.startsWith('Gift')).click();
await wait(8000);
await step('gift page', () => $('notice-body').innerText.replace(/\s+/g, ' '));
await shot('gift');
$('notice-back').click();
await wait(1500);
await step('roads from the server', () => JSON.parse(localStorage.getItem('lance-a-hop.v2')).roads.length);
$('to-quest').click();
await wait(2500);
// A new player gets the lesson first.
if ($('skip').checkVisibility()) {
  $('skip').click();
  await wait(4000);
  $('to-quest').click();
  await wait(2500);
}
await shot('map');
$('map-back').click();
await wait(9000);
await shot('quest');
await step('frames a second', () => frames(4000));
// The virtual phone has no graphics chip and draws only a few frames a second, so this says that a hop works, not how it feels.
for (let i = 0; i < 4; i += 1) {
  touch('pointerdown');
  await wait(450);
  touch('pointerup');
  await wait(2500);
  if (i === 0) await shot('hop');
}
await step('after four hops', () => ({ hops: $('hops-value').textContent, over: !$('results').hidden }));
await shot('end');
say('END');
