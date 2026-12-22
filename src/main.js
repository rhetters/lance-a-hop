import './ui/styles.css';
import { TICK } from './config.js';
import { WORLDS, inkFor } from './worlds.js';
import { createSimulation } from './sim/simulation.js';
import { freshSeed } from './sim/rng.js';
import { worldOf } from './sim/generation.js';
import { GameRenderer } from './render/scene.js';
import { Audio } from './audio/audio.js';
import { createUI } from './ui/ui.js';
import { bindInput } from './platform/input.js';
import { load, save, resetProgress, musicOn } from './platform/persistence.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
const debugStart = DEBUG ? Math.max(0, Math.min(9, parseInt(params.get('world') || '1', 10) - 1)) * 40 + (params.has('gate') ? 0 : 6) : 0;
const debugSeed = DEBUG && params.has('seed') ? parseInt(params.get('seed'), 10) >>> 0 : 0;

const store = load();
const canvas = document.getElementById('stage');
const app = document.getElementById('app');
const sim = createSimulation(debugSeed || freshSeed(), debugStart);
const view = new GameRenderer(canvas);
const audio = new Audio();
audio.setSound(store.sound);
audio.setMusic(musicOn(store));

let paused = false;
let acc = 0;
let last = performance.now();
let frameMs = 0;
let lastInk = '';
let lastAudioWorld = -1;

const ui = createUI({
  onAgain: newRun,
  onPause() {
    if (sim.mode === 'results') return;
    paused = true;
    sim.suspend();
    drainEvents();
    ui.showPause(true);
  },
  onResume() {
    paused = false;
    last = performance.now();
    acc = 0;
    ui.showPause(false);
  },
  onRestart() {
    paused = false;
    ui.showPause(false);
    newRun();
  },
  onSound() {
    store.sound = !store.sound;
    audio.setSound(store.sound);
    save(store);
    syncOptions();
  },
  onMusic() {
    store.music = !musicOn(store);
    audio.setMusic(store.music);
    save(store);
    syncOptions();
  },
  onReset() {
    resetProgress(store);
  },
});

function syncOptions() {
  ui.setOptions({ sound: store.sound, music: musicOn(store) });
}
syncOptions();

if (!store.introSeen) ui.showIntro(true);

function newRun() {
  ui.hidePanels();
  sim.reset(freshSeed(), DEBUG ? debugStart : 0);
  drainEvents();
  acc = 0;
}

// Sim time since the last tick, so a hold is measured between ticks rather than rounded to them.
function lead() {
  const sinceFrame = Math.min(0.05, (performance.now() - last) / 1000);
  return Math.min(TICK * 3, acc + sinceFrame);
}

bindInput(canvas, {
  down() {
    if (paused) return;
    if (sim.pressStart(lead())) {
      if (!store.introSeen) {
        store.introSeen = true;
        save(store);
        ui.showIntro(false);
      }
      audio.chargeStart();
    }
  },
  up() {
    audio.unlock();
    if (paused) return;
    if (sim.pressEnd(lead())) audio.chargeStop();
  },
  cancel() {
    sim.pressCancel();
    audio.chargeStop();
  },
});

function handle(e) {
  view.onEvent(e, sim);
  switch (e.type) {
    case 'runStart':
      store.runs += 1;
      save(store);
      break;
    case 'release':
      audio.release(e.charge);
      break;
    case 'chargeCancel':
      audio.chargeStop();
      break;
    case 'land':
      audio.land(e.kind, e.streak);
      break;
    case 'rallyStart':
      audio.rallyStart();
      break;
    case 'rallyEnd':
      audio.rallyEnd();
      break;
    case 'fall':
      audio.chargeStop();
      audio.rallyEnd();
      audio.fall();
      break;
    case 'splash':
      audio.splash(WORLDS[e.world].hazardKind);
      break;
    case 'results': {
      const isBest = e.score > store.best;
      if (isBest) store.best = e.score;
      if (e.topStreak > store.topStreak) store.topStreak = e.topStreak;
      save(store);
      audio.rallyEnd();
      audio.results(isBest && e.score > 0);
      ui.showResults({
        world: WORLDS[e.world].name,
        score: e.score,
        best: store.best,
        topStreak: e.topStreak,
        isBest: isBest && e.score > 0,
      });
      if (store.music === null && musicOn(store)) audio.setMusic(true);
      syncOptions();
      break;
    }
    default:
      break;
  }
}

function drainEvents() {
  sim.drain(handle);
}

function frame(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  frameMs += (now - last - frameMs) * 0.1;
  last = now;
  if (!paused) {
    acc += dt;
    let steps = 0;
    while (acc >= TICK && steps < 8) {
      sim.step();
      drainEvents();
      acc -= TICK;
      steps += 1;
    }
    if (steps === 8) acc = 0;
  }
  const pal = view.render(sim, paused ? 1 : acc / TICK, paused ? 0 : dt, now / 1000);
  ui.setScore(sim.score.total);
  ui.setStreak(sim.score.streak, sim.score.rallyLeft > 0);
  const ink = inkFor(pal.world);
  if (ink !== lastInk) {
    ui.setInk(ink);
    lastInk = ink;
  }
  const w = worldOf(sim.cur);
  if (w !== lastAudioWorld) {
    audio.setWorld(w);
    lastAudioWorld = w;
  }
  audio.update(sim.charge);
  if (DEBUG) ui.debug(`${frameMs.toFixed(1)} ms  seed ${sim.seed}  n ${sim.cur}`);
  requestAnimationFrame(frame);
}

function resize() {
  const r = app.getBoundingClientRect();
  view.resize(Math.round(r.width), Math.round(r.height));
}
new ResizeObserver(resize).observe(app);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
resize();

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    sim.suspend();
    drainEvents();
    audio.chargeStop();
    audio.suspend();
  } else {
    audio.resume();
    last = performance.now();
    acc = 0;
  }
});
window.addEventListener('pagehide', () => sim.suspend());

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  paused = true;
  sim.suspend();
  drainEvents();
});
canvas.addEventListener('webglcontextrestored', () => {
  paused = false;
  last = performance.now();
  acc = 0;
  resize();
});

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

drainEvents();
requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(frame);
});
