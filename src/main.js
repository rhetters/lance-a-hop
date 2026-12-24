import './ui/styles.css';
import { LESSON, TICK, WORLD } from './config.js';
import { WORLDS } from './worlds.js';
import { HEROES, TIERS, TRADE, heroById, buildingById, gatherFrom } from './heroes.js';
import { createSimulation } from './sim/simulation.js';
import { freshSeed } from './sim/rng.js';
import { worldOf } from './sim/generation.js';
import { chargeForDistance } from './sim/jump.js';
import { checkpoints, trade, wanting, sells, build, buildingState, heroState, recruit, lead as rideFirst, swapIn, nextTier, rankOpen, upgradeTier, canAfford, buildable, readyPeople, worksList } from './sim/progress.js';
import { GameRenderer } from './render/scene.js';
import { hasModel, heroModel } from './render/hero-model.js';
import { Audio } from './audio/audio.js';
import { createUI } from './ui/ui.js';
import { bindInput } from './platform/input.js';
import { LEVELS, load, save, resetProgress } from './platform/persistence.js';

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
audio.setMusic(store.music);

// How long the music may take to start by itself, in milliseconds.
const DOOR_WAIT = 600;

let screen = 'menu';
let cameFrom = 'menu';
// While the Market's page is open: the work that sent the player there, if any.
let trading = null;
let paused = false;
let warmFrames = 3;
let acc = 0;
let last = performance.now();
let frameMs = 0;
let lastInk = '';
let lastAudioWorld = -1;

// Gold is paid out once for each run.
let paid = false;
// Set while a finger is being pulled about instead of held still.
let pulled = 0;

function applyParty() {
  sim.setParty(store.party.length);
  sim.setCheckpoints(checkpoints(store));
  // Whoever has fallen lies there as they are, even if the party changes meanwhile.
  if (sim.mode !== 'results') view.setHero(heroById(store.party[sim.rider] || store.hero));
  // Fetched now, so whoever takes over is ready.
  for (const id of store.party) if (hasModel(id)) heroModel(id);
}

// What the player has met so far.
function purseShown() {
  const has = (id) => store.built.includes(id);
  return ['gold', ...['wood', 'stone', 'prestige'].filter((r) => store[r] > 0 || { wood: has('woodworks'), stone: has('stoneworks'), prestige: store.tier > 1 }[r])];
}

function showPurse() {
  ui.setPurse(store, purseShown());
}

function payGold() {
  if (paid) return 0;
  paid = true;
  store.gold += sim.score.total;
  store.onRoad = 0;
  return sim.score.total;
}

// Leads a new player by the hand, once to the first building and once to the first recruit.
function guide() {
  if (buildingState(store, 'woodworks') === 'ready') return { page: 'village', to: 'woodworks' };
  // With a purse this full, the Market is the quickest way on.
  if (store.gold >= 60 && buildingState(store, 'market') === 'ready') return { page: 'village', to: 'market' };
  if (store.recruited.length === 1 && heroState(store, 'galahop') === 'ready') return { page: 'people', to: 'galahop' };
  return null;
}

function signs() {
  return {
    tier: store.tier,
    tierName: TIERS[store.tier].name,
    toBuild: buildable(store).length + wanting(store).filter((w) => w.enough).length,
    ready: readyPeople(store),
    beckon: guide()?.page,
  };
}

function applyGather() {
  const gather = gatherFrom(store.built);
  sim.setGather(gather);
  view.setGather(gather);
}

function menuModel() {
  const hour = new Date().getHours();
  return {
    party: store.party,
    signs: signs(),
    heroName: heroById(store.hero).name,
    best: store.best,
    grail: store.grail,
    justWon: store.justWon,
    // The glow is kept for the Beacon.
    calls: buildingState(store, 'beacon') === 'ready',
    evening: hour >= 17 || hour < 5,
  };
}

function peopleModel() {
  return {
    have: store,
    beckon: guide()?.to,
    slots: [0, 1, 2].map((i) => {
      const opens = TIERS.find((t) => t.party > i);
      return { id: store.party[i], wants: TIERS[store.tier].party > i ? '' : opens.name };
    }),
    rows: HEROES.map((h) => ({
      id: h.id,
      name: h.name,
      cost: h.cost,
      building: h.needs ? buildingById(h.needs).name : '',
      state: heroState(store, h.id),
      place: store.party.indexOf(h.id),
    })),
  };
}

// The Market's page: goods by the armful, and just what each open work still wants for.
function marketModel() {
  const names = Object.fromEntries(villageModel().works.map((w) => [w.id, w]));
  const works = wanting(store).map((w) => {
    const line = names[w.id.startsWith('rank') ? 'townHall' : w.id];
    return { ...w, line: line.id, name: line.name, stands: line.stands, grows: line.grows };
  });
  const first = works.filter((w) => w.line === trading.want);
  return {
    gold: store.gold,
    tier: store.tier,
    goods: Object.entries(TRADE).map(([res, each]) => ({ res, each, open: sells(store, res) })),
    works: [...first, ...works.filter((w) => !first.includes(w))],
  };
}

function showTown(beckon) {
  trading = null;
  const model = villageModel();
  ui.renderVillage({ ...model, beckon: beckon || model.beckon });
}

function villageModel() {
  const next = nextTier(store);
  const { ahead, done } = worksList(store);
  const the = (id) => `the ${buildingById(id).name}`;
  const homeOf = (id) => `Home of ${HEROES.find((h) => h.needs === id)?.name}`;
  const short = new Map(wanting(store).map((w) => [w.id, w.enough]));
  const hall = next
    ? { name: 'Town Hall', cost: next.cost, grows: true, note: `Become a ${next.name}: ${next.note}`, wants: next.needs && the(next.needs), state: !rankOpen(store) ? 'locked' : canAfford(store, next.cost) ? 'ready' : short.get(`rank${next.tier}`) ? 'trade' : 'short' }
    : { name: 'Town Hall', state: 'built', note: 'Thy Kingdom giveth a checkpoint' };
  const line = (id) => {
    if (id.startsWith('rank')) return { id: 'townHall', stands: 'townHall', ...hall };
    const b = buildingById(id);
    const state = short.get(id) ? 'trade' : buildingState(store, id);
    const note = b.note || homeOf(id);
    return {
      id,
      cost: b.cost,
      state,
      stands: state === 'built' ? id : b.from,
      grows: !!b.from,
      name: b.from && state !== 'built' ? buildingById(b.from).name : b.name,
      note: b.from && state !== 'built' ? `Become a ${b.name}: ${note.toLowerCase()}` : note,
      wants: store.tier < b.tier ? `a ${TIERS[b.tier].name}` : b.needs ? the(b.needs) : b.grail ? 'the Holy Grail' : '',
    };
  };
  return {
    heroId: store.hero,
    tier: store.tier,
    tierName: TIERS[store.tier].name,
    have: store,
    built: store.built,
    beckon: guide()?.to,
    // The Market stays on top, as it is used again and again.
    works: [
      ...done.filter((id) => id === 'market').map((id) => ({ ...line(id), trades: true })),
      ...ahead.map(line),
      ...(next ? [] : [{ id: 'townHall', ...hall }]),
      ...done.filter((id) => id !== 'market').map(line),
    ],
  };
}

// Back leads to wherever the player came from: the menu, or the end of a run.
function visit(name) {
  cameFrom = screen;
  goScreen(name);
}

function showRiders() {
  ui.setRiders(store.party, sim.rider, sim.checkpoints, sim.returned);
}

function signStage() {
  const w = worldOf(sim.cur);
  ui.announce(w + 1, WORLDS[w].name);
}

function goScreen(name) {
  screen = name;
  ui.setScreen(name);
  const over = sim.mode === 'results';
  audio.setScene({ village: 'camelot', play: over ? 'results' : 'stage' }[name] || name);
  if (over) {
    showPurse();
    ui.settleResults(sim.score.total, signs());
  }
  if (name === 'menu') ui.renderMenu(menuModel());
  if (name === 'people') ui.renderPeople(peopleModel());
  if (name === 'village') showTown();
  if (name === 'play') {
    showRiders();
    if (!over) signStage();
  }
}

sim.solids = () => view.solids();
sim.river = (x, z) => view.painted.river(x, z);
sim.sky = (x, z) => view.painted.ground.sky(x, z);

function syncOptions() {
  const { sound, music, motion, soundLevel, musicLevel } = store;
  ui.setOptions({ sound, music, motion, soundLevel, musicLevel });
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
    visit('people');
  },
  onVillage() {
    visit('village');
  },
  onBack() {
    if (screen === 'village' && trading) return showTown();
    goScreen(cameFrom);
  },
  onMap() {
    if (['results', 'grail'].includes(sim.mode)) return;
    paused = true;
    sim.suspend();
    drainEvents();
    // A fall that was still going on may just have ended the run.
    if (sim.mode === 'results') {
      paused = false;
      return;
    }
    const stage = worldOf(sim.cur);
    const left = (stage + 1) * WORLD.platformsPerWorld - sim.cur;
    const next = WORLDS[stage + 1];
    ui.showMap({
      stage,
      name: WORLDS[stage].name,
      line: `Platform ${sim.cur}. ${next ? `${left} more to the ${next.name}` : `${left - 1} more to the Holy Grail`}`,
      heroId: store.party[sim.rider],
      farthest: worldOf(Math.max(store.farthest, sim.reached)),
      names: WORLDS.map((w) => w.name),
    });
  },
  onMapBack() {
    ui.showMap(null);
    paused = false;
    last = performance.now();
    acc = 0;
  },
  onNotice() {
    const far = store.farthest;
    ui.showNotice([
      // Not kept by saves from before the count, until the next run ends.
      ...(far > 0
        ? [['Farthest platform', String(far)], ['Farthest stage', `${worldOf(far) + 1}. ${WORLDS[worldOf(far)].name}`]]
        : []),
      ['Most gold in one quest', String(store.best)],
      ['Longest streak', String(store.topStreak)],
      ['Quests ridden', String(store.runs)],
    ]);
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
    store.music = !store.music;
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
    applyParty();
    applyGather();
    showPurse();
    ui.renderMenu(menuModel());
  },
  onRecruit(id) {
    if (!recruit(store, id).ok) return;
    save(store);
    audio.welcome();
    applyParty();
    showPurse();
    ui.toast(`${heroById(id).name} ${store.party.includes(id) ? 'rideth with thee' : 'hath joined thee'}`);
    ui.renderPeople(peopleModel());
  },
  onLead(id) {
    if (!rideFirst(store, id)) return;
    partyChanged();
  },
  onSwap(id, out) {
    if (!swapIn(store, id, out)) return;
    partyChanged();
  },
  onTally(u) {
    audio.tally(u);
  },
  onPour() {
    audio.pour();
  },
  onBanked() {
    audio.banked();
  },
  onTreasure() {
    audio.treasure();
  },
  onBuild(id) {
    if (!build(store, id).ok) return;
    save(store);
    if (id === 'beacon') audio.chime();
    else audio.raise();
    applyGather();
    showPurse();
    ui.toast(`The ${buildingById(id).name} is built`);
    ui.renderVillage(villageModel(), id);
  },
  onTrade(want = '') {
    trading = { want };
    ui.renderMarket(marketModel(), true);
  },
  onBuy(goods, from, work = '') {
    const before = { ...store };
    if (!trade(store, goods).ok) return;
    save(store);
    audio.treasure();
    // The goods are counted as they fly up to their counters.
    ui.setPurse({ ...store, wood: before.wood, stone: before.stone }, purseShown());
    for (const res of Object.keys(goods)) ui.fly(res, from, goods[res]);
    // With all it wanted for, the work itself is next.
    if (work && villageModel().works.find((w) => w.id === work)?.state === 'ready') showTown(work);
    else ui.renderMarket(marketModel());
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
    audio.raise();
    applyParty();
    showPurse();
    ui.toast(`Camelot is now a ${TIERS[store.tier].name}`);
    ui.renderVillage(villageModel(), 'townHall');
  },
});

view.weather.onGust = () => {
  if (screen === 'play' && !paused) audio.gust();
};

function partyChanged() {
  save(store);
  applyParty();
  audio.coin();
  ui.renderPeople(peopleModel());
}

applyParty();
applyGather();
syncOptions();
showPurse();
goScreen('menu');

function newRun() {
  // Leaving in the middle of a run keeps what it has made.
  if (payGold()) save(store);
  ui.hidePanels();
  if (screen === 'play') audio.setScene('stage');
  sim.reset(freshSeed(), DEBUG ? debugStart : 0);
  paid = false;
  drainEvents();
  applyParty();
  if (screen === 'play') showRiders();
  ui.setVeil(false);
  if (screen === 'play') signStage();
  showPurse();
  acc = 0;
}

// The first lesson lasts until a few hops have gone well. After that only a finger that pulls, as
// if on a sling, is set right, and only in the first runs.
function teach() {
  if (screen !== 'play' || paused || !['idle', 'charging', 'landing', 'flying'].includes(sim.mode)) return ui.teach('');
  const pulling = performance.now() < pulled && store.runs <= LESSON.runs;
  if (store.learned >= LESSON.hops && !pulling) return ui.teach('');
  if (sim.mode === 'flying' || sim.mode === 'landing') return pulling ? undefined : ui.teach('');
  if (sim.mode === 'idle') return ui.teach(pulling ? 'still' : 'show');
  const next = sim.gen.get(sim.cur + 1);
  const far = Math.hypot(next.x - sim.pos.x, next.z - sim.pos.z);
  const need = chargeForDistance(far);
  const short = chargeForDistance(far - next.r * 0.35);
  if (pulling) return ui.teach('still', sim.charge / need);
  return ui.teach(sim.charge >= short ? 'now' : 'hold', sim.charge / need);
}

// Sim time since the last tick, so a hold is measured between ticks rather than rounded to them.
function lead() {
  const sinceFrame = Math.min(0.05, (performance.now() - last) / 1000);
  return Math.min(TICK * 3, acc + sinceFrame);
}

bindInput(canvas, {
  down() {
    if (paused || screen !== 'play') return;
    if (sim.pressStart(lead())) audio.chargeStart();
  },
  move(far) {
    if (far > LESSON.stray && sim.mode === 'charging') pulled = performance.now() + 2200;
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

// The menu waits without its buttons while the music is tried. Where the browser wants a tap first,
// that tap is asked for. With the music turned off there is nothing to wait for.
async function openDoor() {
  const silent = !store.sound || !store.music || !store.soundLevel || !store.musicLevel;
  if (silent || (await audio.tryNow(DOOR_WAIT))) ui.enter();
  else ui.askToEnter(() => audio.unlock());
}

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
  store.farthest = Math.max(store.farthest, sim.reached);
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
      if (e.points > 0) {
        ui.earn(view.project(e.x, 1.1, e.z), e.points, e.kind === 'perfect');
        if (store.learned < LESSON.hops) store.learned += 1;
      }
      break;
    case 'world':
      audio.arrive();
      signStage();
      break;
    case 'veil':
      ui.setVeil(true);
      break;
    case 'return':
      ui.setVeil(false);
      ui.announce(worldOf(e.index) + 1, WORLDS[worldOf(e.index)].name, 'Back to stage');
      break;
    case 'relay':
      applyParty();
      audio.relay();
      showRiders();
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
      payGold();
      save(store);
      audio.setScene('grail');
      audio.triumph();
      ui.showGrail(e.points);
      ui.pourFrom('found', e.score);
      break;
    case 'results': {
      const isBest = keepScore(e);
      payGold();
      save(store);
      audio.setScene('results');
      audio.results(isBest && e.score > 0);
      ui.showResults({
        world: `${e.world + 1}. ${WORLDS[e.world].name}`,
        hops: sim.reached,
        score: e.score,
        best: store.best,
        topStreak: e.topStreak,
        isBest: isBest && e.score > 0,
        haul: e.haul,
        signs: signs(),
      });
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
  teach();
  ui.setScore(sim.score.total);
  ui.setHops(sim.reached);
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

// Gold on the road is written down, so closing the game in the middle of a run does not lose it.
function leaveSafe() {
  sim.suspend();
  drainEvents();
  store.onRoad = paid ? 0 : sim.score.total;
  save(store);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    leaveSafe();
    audio.chargeStop();
    audio.suspend();
  } else {
    audio.resume();
    last = performance.now();
    acc = 0;
  }
});
window.addEventListener('pagehide', leaveSafe);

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

openDoor();
drainEvents();
requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(frame);
});
