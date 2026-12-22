// Boot: wires save data, renderer, views, audio, UI and the run controller together.
import * as THREE from 'three';
import { HEROES, BUILDINGS, TIERS, WORLDS } from './data.js';
import { loadSave, persist, defaultSave, recruit, build, upgradeHall, ensureDecrees } from './state.js';
import { createGameView } from './render/gameview.js';
import { createVillageView } from './render/village.js';
import { renderPortraits } from './render/portraits.js';
import { createAudio } from './platform/audio.js';
import { createUI } from './ui/ui.js';
import { createGame } from './game.js';

const params = new URLSearchParams(location.search);
const debug = {
  auto: params.has('auto'),
  seed: params.has('seed') ? Number(params.get('seed')) : undefined,
  rich: params.has('rich'),
  screen: params.get('screen'),
  world: params.has('world') ? Number(params.get('world')) : null,
};

// ---------- save ----------
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
const store = { save: loadSave(storage), persist() { persist(store.save, storage); } };
if (debug.rich) { Object.assign(store.save.mats, { wood: 999, stone: 999, gold: 999 }); store.save.prestige = 999; }

// ---------- renderer ----------
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(0x000000, 0);

const gameView = createGameView(renderer);
const villageView = createVillageView(renderer);
const audio = createAudio();
let portraits = null;

function applySettings() {
  const s = store.save.settings;
  audio.setVolumes(s.sfx, s.music);
  const fancy = s.quality === 'fancy';
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, fancy ? 2 : 1.25));
  gameView.scene.traverse((o) => { if (o.isDirectionalLight) o.castShadow = fancy; });
  villageView.scene.traverse((o) => { if (o.isDirectionalLight) o.castShadow = fancy; });
  document.documentElement.classList.toggle('reduced', s.reducedMotion);
  resize();
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  gameView.resize(w, h);
  villageView.resize(w, h);
}
window.addEventListener('resize', resize);

// ---------- UI ----------
const heroOf = (id) => HEROES.find((x) => x.id === id) || HEROES[0];
const ensurePortraits = () => { if (!portraits) { portraits = renderPortraits(HEROES); ui.setPortraits(portraits); } };

const ui = createUI({
  getSave: () => store.save,
  sfx: () => audio.click(),
  onNav: nav,
  onPlay: () => { ui.closeResults(); game.start(); },
  onPause: () => { game.pause(); ui.openSettings(true, store.save); },
  onResume: () => { ui.closeSettings(); game.resume(); },
  onAbandon: () => { ui.closeSettings(); game.abandon(); nav('menu'); },
  onOpenSettings: () => ui.openSettings(false, store.save),
  onSetting: (k, v) => { store.save.settings[k] = v; store.persist(); applySettings(); if (k === 'music') audio.music(v > 0); },
  onReset: () => {
    const settings = store.save.settings;
    store.save = ensureDecrees({ ...defaultSave(), settings });
    store.persist(); ui.closeSettings(); nav('menu');
    ui.toast('A fresh beginning. The realm awaiteth!');
  },
  onRecruit: (id) => {
    if (!recruit(store.save, id)) return;
    store.persist();
    audio.fanfare();
    ui.toast(`<b>${heroOf(id).name}</b> hath joined thy court!`, 'royal');
    ui.renderPeople(store.save);
    gameView.showMenu(heroOf(id).look);
  },
  onSelectHero: (id) => {
    if (!store.save.heroes[id]) return;
    store.save.hero = id; store.persist();
    ui.renderPeople(store.save);
    gameView.showMenu(heroOf(id).look);
  },
  onBuild: (id) => {
    if (!build(store.save, id)) return;
    store.persist(); audio.build();
    villageView.sync(store.save, id);
    const b = BUILDINGS.find((x) => x.id === id);
    ui.toast(`The <b>${b.name}</b> standeth proud!`, 'royal');
    ui.renderVillage(store.save);
  },
  onUpgradeHall: () => {
    if (!upgradeHall(store.save)) return;
    store.persist(); audio.build(); setTimeout(() => audio.fanfare(), 600);
    villageView.sync(store.save, 'hall');
    ui.toast(`Hear ye! Thy realm is now a <b>${TIERS[store.save.hall - 1].name}</b>!`, 'royal');
    ui.renderVillage(store.save);
  },
  onFocusBuilding: (id) => villageView.focus(id),
});

const game = createGame({
  view: gameView, audio, ui, store, debug,
  onEnd: (r) => { ui.showResults(r); },
});

let mode = 'menu';
function nav(screen) {
  mode = screen;
  const save = store.save;
  if (screen === 'menu' || screen === 'people' || screen === 'quest') {
    if (game.active) game.abandon();
    gameView.setWorld(debug.world ?? 0, true);
    gameView.showMenu(heroOf(save.hero).look);
  }
  if (screen === 'menu') ui.renderMenu(save);
  if (screen === 'people') { ensurePortraits(); ui.renderPeople(save); }
  if (screen === 'quest') { ensurePortraits(); ui.renderQuest(save); }
  if (screen === 'village') { villageView.sync(save); ui.renderVillage(save); }
  ui.show(screen);
}

// ---------- input ----------
let unlocked = false;
function firstGesture() {
  if (unlocked) return;
  unlocked = true;
  audio.unlock();
  audio.music(store.save.settings.music > 0);
}
const uiRoot = document.getElementById('ui');
uiRoot.addEventListener('pointerdown', (e) => {
  firstGesture();
  if (ui.current !== 'game' || ui.isModalOpen()) return;
  if (e.target.closest('button')) return;
  e.preventDefault();
  game.pointerDown();
});
window.addEventListener('pointerup', () => { if (ui.current === 'game') game.pointerUp(); });
window.addEventListener('pointercancel', () => { if (ui.current === 'game') game.pointerUp(); });
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.repeat || ui.current !== 'game' || ui.isModalOpen()) return;
  firstGesture(); e.preventDefault(); game.pointerDown();
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space' && ui.current === 'game') game.pointerUp(); });
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio.music(false);
    if (ui.current === 'game' && game.active && !game.paused && !ui.isModalOpen()) { game.pause(); ui.openSettings(true, store.save); }
  } else if (unlocked) audio.music(store.save.settings.music > 0);
});

// ---------- loop ----------
let last = performance.now(), t = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  t += dt;
  const s = store.save.settings;
  if (mode === 'village') {
    villageView.update(t, dt);
    villageView.render();
    return;
  }
  let heroState = { charge: 0, air: -1, lookYaw: 0 };
  if (ui.current === 'game') {
    const st = game.update(t, dt);
    if (st === null) { gameView.render(); return; } // paused: freeze the world
    heroState = st;
  }
  gameView.update(t, dt, heroState, s);
  gameView.render();
}

applySettings();
nav(debug.screen && ['menu', 'people', 'quest', 'village'].includes(debug.screen) ? debug.screen : 'menu');
if (debug.screen === 'game') game.start();
requestAnimationFrame(frame);
window.__lah = { store, game, gameView, villageView, ui, nav, WORLDS, debug };

// ---------- offline support ----------
if ('serviceWorker' in navigator && !params.has('nosw') && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
