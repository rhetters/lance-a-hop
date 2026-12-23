import './ui/styles.css';
import { TICK } from './config.js';
import { WORLDS } from './worlds.js';
import { HEROES, BUILDINGS, TIERS, heroById, buildingById, gatherFrom } from './heroes.js';
import { createSimulation } from './sim/simulation.js';
import { freshSeed } from './sim/rng.js';
import { worldOf } from './sim/generation.js';
import { build, buildingState, heroState, recruit, choose, nextTier, upgradeTier, shortfall, canAfford, buildable } from './sim/progress.js';
import { GameRenderer } from './render/scene.js';
import { Audio } from './audio/audio.js';
import { createUI } from './ui/ui.js';
import { bindInput } from './platform/input.js';
import { LEVELS, load, save, resetProgress, musicOn } from './platform/persistence.js';

const params = new URLSearchParams(location.search);
// Only on the local dev server, never in the built game.
const DEBUG = import.meta.env.DEV && params.has('debug');
const debugStart = DEBUG ? Math.max(0, Math.min(9, parseInt(params.get('world') || '1', 10) - 1)) * 40 + (params.has('gate') ? 0 : params.has('last') ? 36 : 6) : 0;
const debugSeed = DEBUG && params.has('seed') ? parseInt(params.get('seed'), 10) >>> 0 : 0;

const store = load();
const canvas = document.getElementById('stage');
const app = document.getElementById('app');
const sim = createSimulation(debugSeed || freshSeed(), debugStart);
const view = new GameRenderer(canvas);
const audio = new Audio();
audio.setLevels(store);
audio.setSound(store.sound);
audio.setMusic(musicOn(store));

let screen = 'menu';
let paused = false;
let warmFrames = 3;
let acc = 0;
let last = performance.now();
let frameMs = 0;
let lastInk = '';
let lastAudioWorld = -1;

function applyHero() {
  view.setHero(heroById(store.hero));
}

function applyGather() {
  const gather = gatherFrom(store.built);
  sim.setGather(gather);
  view.setGather(gather);
}

function menuModel() {
  const hour = new Date().getHours();
  return {
    heroId: store.hero,
    heroName: heroById(store.hero).name,
    best: store.best,
    grail: store.grail,
    justWon: store.justWon,
    tier: store.tier,
    toBuild: buildable(store).length,
    // The glow is kept for the Beacon.
    calls: buildingState(store, 'beacon') === 'ready',
    tierName: TIERS[store.tier].name,
    evening: hour >= 17 || hour < 5,
    ready: HEROES.filter((h) => heroState(store, h.id) === 'ready').length,
  };
}

function peopleRows() {
  return HEROES.map((h) => ({
    id: h.id,
    name: h.name,
    cost: h.cost,
    building: h.needs ? buildingById(h.needs).name : '',
    state: heroState(store, h.id),
    short: shortfall(store, { prestige: h.cost }),
    riding: store.hero === h.id,
  }));
}

function villageModel() {
  const next = nextTier(store);
  const the = (id) => `the ${buildingById(id).name}`;
  return {
    heroId: store.hero,
    tier: store.tier,
    tierName: TIERS[store.tier].name,
    have: store,
    next: next ? { name: next.name, cost: next.cost, affordable: canAfford(store, next.cost) } : null,
    works: BUILDINGS.map((b) => ({
      id: b.id,
      name: b.name,
      cost: b.cost,
      state: buildingState(store, b.id),
      wants: store.tier < b.tier ? `a ${TIERS[b.tier].name}` : b.needs ? the(b.needs) : b.grail ? 'the Holy Grail' : '',
      note: b.note || `Home of ${HEROES.find((h) => h.needs === b.id).name}`,
    })),
  };
}

function goScreen(name) {
  screen = name;
  ui.setScreen(name);
  audio.setScene({ village: 'camelot', play: 'stage' }[name] || name);
  if (name === 'menu') ui.renderMenu(menuModel());
  if (name === 'people') ui.renderPeople(peopleRows());
  if (name === 'village') ui.renderVillage(villageModel());
  if (name === 'play' && !store.introSeen) ui.showIntro(true);
}

sim.solids = () => view.solids();
sim.river = (x, z) => view.painted.river(x, z);
sim.sky = (x, z) => view.painted.ground.sky(x, z);

function syncOptions() {
  const { sound, motion, soundLevel, musicLevel } = store;
  ui.setOptions({ sound, music: musicOn(store), motion, soundLevel, musicLevel });
  ui.setCalm(!store.motion);
  view.reduceMotion = !store.motion;
}

function pause() {
  if (['results', 'grail'].includes(sim.mode)) return;
  paused = true;
  sim.suspend();
  drainEvents();
  ui.showPause(true);
}

const ui = createUI({
  onCrest() {
    if (screen === 'play') pause();
    else if (screen === 'menu') ui.showSettings(true);
  },
  onQuest() {
    audio.cue('tucket');
    goScreen('play');
  },
  onPeople() {
    goScreen('people');
  },
  onVillage() {
    goScreen('village');
  },
  onBack() {
    goScreen('menu');
  },
  onAgain: newRun,
  onHall() {
    newRun();
    goScreen('menu');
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
  onLeave() {
    paused = false;
    ui.showPause(false);
    newRun();
    goScreen('menu');
  },
  onSettingsBack() {
    ui.showSettings(false);
  },
  onSound() {
    store.sound = !store.sound;
    // Turned on with the slider all the way down, it would still be silent.
    if (store.sound && !store.soundLevel) store.soundLevel = LEVELS.soundLevel;
    audio.setLevels(store);
    audio.setSound(store.sound);
    save(store);
    syncOptions();
  },
  onMusic() {
    store.music = !musicOn(store);
    if (store.music && !store.musicLevel) store.musicLevel = LEVELS.musicLevel;
    audio.setLevels(store);
    audio.setMusic(store.music);
    save(store);
    syncOptions();
  },
  // Moving a slider also turns it on, and all the way down turns it off.
  onSoundLevel(level, done) {
    store.soundLevel = level;
    store.sound = level > 0;
    audio.setLevels(store);
    audio.setSound(store.sound);
    if (done) {
      save(store);
      audio.cue('click');
    }
    syncOptions();
  },
  onMusicLevel(level, done) {
    store.musicLevel = level;
    store.music = level > 0;
    audio.unlock();
    audio.setLevels(store);
    audio.setMusic(store.music);
    if (done) save(store);
    syncOptions();
  },
  onMotion() {
    store.motion = !store.motion;
    save(store);
    syncOptions();
  },
  onReset() {
    resetProgress(store);
    applyHero();
    applyGather();
    ui.setPurse(store);
    ui.renderMenu(menuModel());
  },
  onRecruit(id) {
    if (!recruit(store, id).ok) return;
    save(store);
    audio.strum();
    ui.setPurse(store);
    ui.toast(`${heroById(id).name} hath joined thee`);
    ui.renderPeople(peopleRows());
  },
  onChoose(id) {
    if (!choose(store, id)) return;
    save(store);
    applyHero();
    audio.coin();
    ui.renderPeople(peopleRows());
  },
  onBuild(id) {
    if (!build(store, id).ok) return;
    save(store);
    if (id === 'beacon') audio.chime();
    else audio.strum();
    applyGather();
    ui.setPurse(store);
    ui.toast(`The ${buildingById(id).name} is built`);
    ui.renderVillage(villageModel(), id);
  },
  onBeacon() {
    audio.chime();
  },
  onPoke() {
    audio.bloop();
  },
  onUpgrade() {
    const r = upgradeTier(store);
    if (!r.ok) return;
    save(store);
    audio.strum();
    ui.setPurse(store);
    ui.toast(`Camelot is now a ${TIERS[store.tier].name}`);
    ui.renderVillage(villageModel(), 'townHall');
  },
});

view.weather.onGust = () => {
  if (screen === 'play' && !paused) audio.gust();
};

applyHero();
applyGather();
syncOptions();
ui.setPurse(store);
goScreen('menu');

function newRun() {
  ui.hidePanels();
  if (screen === 'play') audio.setScene('stage');
  sim.reset(freshSeed(), DEBUG ? debugStart : 0);
  drainEvents();
  ui.setPurse(store);
  acc = 0;
}

// Sim time since the last tick, so a hold is measured between ticks rather than rounded to them.
function lead() {
  const sinceFrame = Math.min(0.05, (performance.now() - last) / 1000);
  return Math.min(TICK * 3, acc + sinceFrame);
}

bindInput(canvas, {
  down() {
    if (paused || screen !== 'play') return;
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
    if (paused || screen !== 'play') return;
    if (sim.pressEnd(lead())) audio.chargeStop();
  },
  cancel() {
    sim.pressCancel();
    audio.chargeStop();
  },
});

// Menu buttons are gestures too, so sound can start before the first hop.
document.addEventListener('pointerup', () => audio.unlock(), { passive: true });
// Caught on the way down, before the button's own work can take it off the page.
document.addEventListener('click', (e) => {
  const button = e.target.closest?.('button');
  if (button && !button.dataset.quiet) audio.cue('click');
}, true);


function keepScore(e) {
  const isBest = e.score > store.best;
  if (isBest) store.best = e.score;
  if (e.topStreak > store.topStreak) store.topStreak = e.topStreak;
  return isBest;
}

function handle(e) {
  view.onEvent(e, sim);
  switch (e.type) {
    case 'runStart':
      store.runs += 1;
      store.justWon = false;
      save(store);
      break;
    case 'release':
      audio.release(e.charge);
      break;
    case 'chargeCancel':
      audio.chargeStop();
      break;
    case 'land':
      audio.land(e.kind);
      break;
    case 'pickup': {
      store[e.material] += e.amount;
      save(store);
      audio.pickup(e.material);
      ui.fly(e.material, view.project(e.x, view.topY(e.index) + 0.35, e.z), e.amount);
      break;
    }
    case 'arch': {
      store.prestige += e.amount;
      save(store);
      audio.fanfare();
      const p = sim.gen.get(e.index);
      ui.fly('prestige', view.archTopScreen(e.index) || view.project(p.x, 2.4, p.z), e.amount);
      break;
    }
    case 'reset':
      audio.breakStreak();
      break;
    case 'fall':
      audio.chargeStop();
      audio.breakStreak();
      if (e.kind === 'edge') audio.bump();
      if (e.drop) audio.plunge(e.hang);
      break;
    case 'splash': {
      if (e.wet) audio.sink();
      else {
        audio.whack();
        audio.splash(view.groundAt(e));
      }
      break;
    }
    case 'grail':
      // Kept at once, so closing the game during the fanfare loses nothing.
      keepScore(e);
      store.grail = true;
      store.justWon = true;
      save(store);
      audio.setScene('grail');
      audio.triumph();
      ui.showIntro(false);
      ui.showGrail(e.points);
      break;
    case 'results': {
      const isBest = keepScore(e);
      save(store);
      audio.setScene('results');
      audio.results(isBest && e.score > 0);
      ui.showResults({
        world: WORLDS[e.world].name,
        score: e.score,
        best: store.best,
        topStreak: e.topStreak,
        isBest: isBest && e.score > 0,
        haul: e.haul,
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
  // The painted screens cover the world, so it only draws in play, after a few frames to warm up.
  let world = worldOf(sim.cur);
  if (screen === 'play' || warmFrames > 0) {
    world = view.render(sim, paused ? 1 : acc / TICK, paused ? 0 : dt, now / 1000, sim.mode === 'results').world;
    warmFrames -= 1;
  }
  if (screen === 'menu') ui.drawMenu(now / 1000);
  ui.setScore(sim.score.total);
  ui.setStreak(screen === 'play' ? sim.score.streak : 0, sim.score.rallyLeft > 0);
  const ink = view.inkOver(world);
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

// Test hook, on the local dev server with ?debug.
if (DEBUG) window.lah = { sim, view, store };

drainEvents();
requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(frame);
});
