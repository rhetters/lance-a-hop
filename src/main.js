import './ui/styles/index.css';
import { QUEST, LESSON, TICK, WORLD } from './data/config.js';
import { WORLDS } from './data/worlds.js';
import { TIDINGS } from './data/notices.js';
import { SIDE_QUESTS } from './data/side-quests.js';
import { TIERS, heroById, buildingById, gatherFrom } from './data/heroes.js';
import { createSimulation, isDown } from './sim/simulation.js';
import { freshSeed } from './sim/rng.js';
import { worldOf } from './sim/generation.js';
import { chargeForDistance } from './sim/jump.js';
import { coachStops, farthestStage, freeContinues, openSides, payFare, returnFare, trade, build, recruit, joinParty, leaveParty, lead as rideFirst, swapIn, upgradeTier } from './sim/progress.js';
import { growth, learn } from './sim/levels.js';
import { GameRenderer } from './render/scene.js';
import { heroModel } from './render/hero-model.js';
import { Audio } from './audio/audio.js';
import { createUI } from './ui/ui.js';
import { createSideQuest } from './side-quest.js';
import { dealModel, farthestPaid, grownModel, menuModel, newStops, peopleModel, purseShown, sidesModel, signs, villageModel } from './ui/models.js';
import { hasMap } from './ui/map-spots.js';
import { bindInput } from './platform/input.js';
import { keepOffline, onAwayAndBack } from './platform/app.js';
import { leaveBoard, newKey, readBoard, sendRide } from './platform/board.js';
import { shop } from './platform/tips.js';
import { LEVELS, load, save, resetProgress } from './platform/save.js';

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
let paused = false;
let warmFrames = 3;
let acc = 0;
let last = performance.now();
let frameMs = 0;
let lastInk = '';
let lastAudioWorld = -1;

// What everyone had learned when this quest began, for the end of it to show how they grew.
let learnedBefore = { ...store.xp };
// Gold is paid out once for each run.
let paid = false;
// Set while a finger is being pulled about instead of held still.
let pulled = 0;

function applyParty() {
  sim.setParty(store.party.length);
  sim.setFree(freeContinues(store));
  // Whoever has fallen lies there as they are, even if the party changes meanwhile.
  if (!isDown(sim)) view.setHero(heroById(store.party[sim.rider] || store.hero));
  // Fetched now, so whoever takes over is ready.
  for (const id of store.party) heroModel(id);
}

function showPurse() {
  ui.setPurse(store, purseShown(store));
}

function payGold() {
  if (paid) return 0;
  paid = true;
  store.gold += sim.score.total;
  store.onRoad = 0;
  return sim.score.total;
}

// The game's own frame, input and pause go to the side quest while its screen is up.
const side = createSideQuest({
  view,
  store,
  audio,
  ui: () => ui,
  heroId: () => store.party[0],
  earned() {
    save(store);
    showPurse();
  },
  open() {
    showPurse();
    goScreen('side');
  },
  leave: () => goScreen('menu'),
});

function applyGather() {
  const gather = gatherFrom(store.built);
  sim.setGather(gather);
  view.setGather(gather);
}

// A stage opened since the map was last looked at, or 0. Looking is enough to have been told.
function tellStage() {
  const w = farthestStage(store);
  const fresh = w > store.stageSeen ? w : 0;
  store.stageSeen = Math.max(store.stageSeen, w);
  save(store);
  return fresh;
}

// Back leads to wherever the player came from: the menu, or the end of a run.
function visit(name) {
  cameFrom = screen;
  goScreen(name);
}

function showRiders() {
  ui.setRiders(store.party, sim.rider, store.party.map((id) => growth(store.xp[id])));
}

function signStage() {
  const w = worldOf(sim.cur);
  ui.announce(`Stage ${w + 1}`, WORLDS[w].name);
}

// Tells of side quests that were not open before.
function tellSides(before) {
  const id = openSides(store).find((s) => !before.includes(s));
  if (id) ui.unlocked(SIDE_QUESTS[id].name);
}

function goScreen(name) {
  screen = name;
  ui.setScreen(name);
  const over = sim.mode === 'results';
  audio.setScene({ village: 'camelot', side: 'sidequests', play: over ? 'results' : 'stage' }[name] || name);
  if (over && name !== 'side') {
    showPurse();
    ui.settleResults(sim.score.total, signs(store));
  }
  if (name === 'menu') ui.renderMenu(menuModel(store));
  if (name === 'people') ui.renderPeople(peopleModel(store));
  if (name === 'village') ui.renderVillage(villageModel(store));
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

// The map to begin a quest from, with `stage` picked.
function openCoach(stage) {
  ui.showCoach({ stops: coachStops(store), deal: dealModel(store), stage, heroId: store.hero, names: WORLDS.map((w) => w.name), opened: tellStage() });
  store.coachSeen = Math.max(store.coachSeen, farthestPaid(store));
  save(store);
}

function pause() {
  if (['asking', 'grail'].includes(sim.mode)) return;
  paused = true;
  sim.suspend();
  drainEvents();
  ui.showPause(true);
}

const ui = createUI({
  onCrest() {
    if (screen === 'play') pause();
    else if (screen === 'side') {
      if (side.pause()) ui.showPause(true);
    }
    else if (screen === 'menu') ui.showSettings(true);
  },
  // The map asks where to set out from. The first stage is free, and picked already.
  onQuest() {
    if (hasMap()) {
      openCoach(0);
      return;
    }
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
    goScreen(cameFrom);
  },
  onMap() {
    // Once a run is over, the coach waits there for the next one.
    if (sim.mode === 'results') {
      openCoach(farthestPaid(store));
      return;
    }
    if (['asking', 'grail'].includes(sim.mode)) return;
    paused = true;
    sim.suspend();
    drainEvents();
    // A fall that was still going on may just have ended the run.
    if (['asking', 'results'].includes(sim.mode)) {
      paused = false;
      return;
    }
    const stage = worldOf(sim.cur);
    const from = stage * WORLD.platformsPerWorld;
    const next = WORLDS[stage + 1];
    // How far through the stage, out of the hops to the next one. The last stage ends at the Grail.
    const hops = next ? WORLD.platformsPerWorld : QUEST.last - from;
    ui.showMap({
      stage,
      name: WORLDS[stage].name,
      line: `${sim.cur - from}/${hops} to ${next ? next.name : 'the Holy Grail'}`,
      goal: next ? 'flag' : 'grail',
      heroId: store.party[sim.rider],
      farthest: farthestStage(store),
      opened: tellStage(),
      names: WORLDS.map((w) => w.name),
    });
  },
  onCoach(stage) {
    ui.showMap(null);
    if (!payFare(store, stage).ok) return;
    if (stage > 0) audio.treasure();
    else audio.cue('tucket');
    save(store);
    newRun(stage * WORLD.platformsPerWorld);
    goScreen('play');
  },
  onMapBack() {
    ui.showMap(null);
    if (screen === 'menu') return;
    paused = false;
    last = performance.now();
    acc = 0;
  },
  onNotice() {
    const far = store.farthest;
    sendBest();
    store.heard = TIDINGS[0];
    save(store);
    ui.renderMenu(menuModel(store));
    ui.showNotice({ shop, name: store.boardName, newBoard: !store.boardSeen, deeds: [
      // Not kept by saves from before the count, until the next run ends.
      ...(far > 0
        ? [['Farthest platform', String(far)], ['Farthest stage', `${worldOf(far) + 1}. ${WORLDS[worldOf(far)].name}`]]
        : []),
      ['Most gold in one quest', String(store.best)],
      ['Longest streak', String(store.topStreak)],
      ['Quests ridden', String(store.runs)],
    ] });
  },
  onBoard(span) {
    store.boardSeen = true;
    save(store);
    return readBoard(span, store.boardKey || undefined);
  },
  async onJoin(name) {
    store.boardKey = newKey();
    store.boardName = name;
    save(store);
    await sendBest();
  },
  async onUnjoin() {
    const { error } = await leaveBoard(store.boardKey);
    if (error) return false;
    store.boardKey = '';
    store.boardName = null;
    save(store);
    return true;
  },
  onSide() {
    ui.chooseSide(sidesModel(store));
    store.sideSeen = openSides(store);
    save(store);
    ui.renderMenu(menuModel(store));
  },
  onSidePick: (id) => side.offer(id),
  onSideGo: () => side.begin(),
  onSideBack: () => side.quit(),
  onSideClose: () => ui.chooseSide(null),
  onAgain: () => restartRun(),
  onHall() {
    restartRun();
    goScreen('menu');
  },
  onGoOn() {
    if (sim.mode !== 'asking') return;
    ui.askToGoOn(null);
    sim.goOn();
    audio.treasure();
    drainEvents();
  },
  onGiveUp() {
    ui.askToGoOn(null);
    sim.giveUp();
    drainEvents();
  },
  onResume() {
    side.resume();
    paused = false;
    last = performance.now();
    acc = 0;
    ui.showPause(false);
  },
  onRestart() {
    paused = false;
    ui.showPause(false);
    if (screen === 'side') side.begin();
    else restartRun();
  },
  onLeave() {
    paused = false;
    ui.showPause(false);
    if (screen === 'side') {
      side.quit();
      return;
    }
    restartRun();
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
    ui.renderMenu(menuModel(store));
  },
  onRecruit(id) {
    if (!recruit(store, id).ok) return;
    save(store);
    audio.welcome();
    applyParty();
    showPurse();
    ui.renderPeople(peopleModel(store), id);
  },
  onLead(id) {
    if (!rideFirst(store, id)) return;
    partyChanged();
  },
  onJoin(id) {
    if (!joinParty(store, id)) return;
    partyChanged();
  },
  onRemove(id) {
    if (!leaveParty(store, id)) return;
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
    const before = openSides(store);
    if (!build(store, id).ok) return;
    save(store);
    if (id === 'beacon') audio.chime();
    else audio.raise();
    applyGather();
    showPurse();
    ui.toast(`The ${buildingById(id).name} is built`);
    ui.renderVillage(villageModel(store), id);
    tellSides(before);
  },
  onTrade(id, from) {
    const before = { ...store };
    const bought = trade(store, id === 'townHall' ? `rank${store.tier + 1}` : id);
    if (!bought.ok) return;
    save(store);
    audio.treasure();
    // The goods are counted as they fly up to their counters.
    ui.setPurse({ ...store, wood: before.wood, stone: before.stone }, purseShown(store));
    for (const res of Object.keys(bought.goods)) ui.fly(res, from, bought.goods[res]);
    ui.renderVillage({ ...villageModel(store), beckon: id });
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
    ui.renderVillage(villageModel(store), 'townHall');
  },
});

view.weather.onGust = () => {
  if (screen === 'play' && !paused) audio.gust();
};

function partyChanged() {
  save(store);
  applyParty();
  audio.coin();
  ui.renderPeople(peopleModel(store));
}

applyParty();
applyGather();
syncOptions();
showPurse();
goScreen('menu');

function newRun(start = 0) {
  // Leaving in the middle of a run keeps what it has made.
  if (payGold()) save(store);
  ui.hidePanels();
  if (screen === 'play') audio.setScene('stage');
  sim.reset(freshSeed(), start || (DEBUG ? debugStart : 0));
  paid = false;
  learnedBefore = { ...store.xp };
  drainEvents();
  applyParty();
  if (screen === 'play') showRiders();
  if (screen === 'play') signStage();
  showPurse();
  acc = 0;
}

// From the first platform. A coach that never set off gives its fare back.
function restartRun() {
  returnFare(store);
  save(store);
  newRun();
}

// The first lesson lasts until a few hops have gone well. After that only a finger that pulls, as
// if on a sling, is set right, and only in the first runs.
function teach() {
  if (screen === 'side') return ui.teach(...side.lesson());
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
    if (screen === 'side') side.down();
    if (paused || screen !== 'play') return;
    if (sim.pressStart(lead())) audio.chargeStart();
  },
  move(far) {
    if (far > LESSON.stray && sim.mode === 'charging') pulled = performance.now() + 2200;
  },
  up() {
    audio.unlock();
    if (screen === 'side') side.up();
    if (paused || screen !== 'play') return;
    if (sim.pressEnd(lead())) audio.chargeStop();
  },
  cancel() {
    if (screen === 'side') side.cancel();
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
  if (e.topStreak > store.topStreak) store.topStreak = e.topStreak;
  return isBest;
}

// The best quest not yet on the leaderboard waits in the save until the player has a name there and a
// connection.
function keepForBoard(score) {
  if (sim.start || !(score > 0) || score <= (store.unsent?.score ?? 0)) return;
  const { seed, party, free, holds } = sim;
  store.unsent = { score, hero: store.hero, riders: store.party.slice(), seed, party, free, holds: holds.slice() };
}

let sending = false;
async function sendBest() {
  if (sending || !store.boardKey || !store.unsent) return;
  sending = true;
  const run = store.unsent;
  const { error, beats, place } = await sendRide(store, run);
  sending = false;
  if (error === 'away') return;
  if (store.unsent === run) store.unsent = null;
  save(store);
  if (beats?.week && place && screen === 'play') ui.toast(`You are number ${place.rank} this week`);
}

// Whoever made the landing learns from it.
function grow({ index, x, z, kind }) {
  const id = store.party[sim.rider];
  const rose = learn(store, id, kind === 'perfect');
  // Written below the hero, as the next platform is above.
  ui.grow(sim.rider, growth(store.xp[id]), rose && view.project(x, -2, z));
  if (!rose) return;
  save(store);
  audio.levelUp();
  view.levelUp(sim.gen.get(index));
}

function handle(e) {
  view.onEvent(e, sim);
  // Ground once come to stays won, however the quest ends.
  const before = openSides(store);
  store.farthest = Math.max(store.farthest, sim.reached);
  tellSides(before);
  switch (e.type) {
    case 'runStart':
      store.runs += 1;
      store.fare = 0;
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
        grow(e);
      }
      break;
    case 'world':
      audio.arrive();
      signStage();
      break;
    case 'ask':
      ui.askToGoOn(e);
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
      keepForBoard(e.score);
      save(store);
      sendBest();
      audio.setScene('grail');
      audio.triumph();
      ui.showGrail(e.points);
      ui.pourFrom('found', e.score);
      break;
    case 'results': {
      const isBest = keepScore(e);
      payGold();
      keepForBoard(e.score);
      save(store);
      sendBest();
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
        grown: grownModel(store, learnedBefore),
        signs: signs(store),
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
    world = view.render(sim, paused ? 1 : acc / TICK, paused ? 0 : dt, now / 1000, ['asking', 'results'].includes(sim.mode)).world;
    warmFrames -= 1;
  }
  if (screen === 'menu') ui.drawMenu(now / 1000);
  if (screen === 'side') side.frame(dt, now / 1000);
  teach();
  ui.setScore(screen === 'side' ? side.gold() : sim.score.total);
  ui.setHops(screen === 'side' ? 0 : sim.reached);
  if (screen === 'side') ui.setStreak(side.streak());
  else if (screen === 'play') {
    ui.setStreak(sim.score.streak);
    // At the end the map is the coach's, so it also tells of stages now within the purse.
    ui.setMapNews(Math.max(0, farthestStage(store) - store.stageSeen, sim.mode === 'results' ? newStops(store) : 0));
  }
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
  audio.update(screen === 'side' ? side.charge() : sim.charge);
  if (DEBUG) ui.debug(`${frameMs.toFixed(1)} ms  seed ${sim.seed}  n ${sim.cur}`);
  requestAnimationFrame(frame);
}

function resize() {
  const r = app.getBoundingClientRect();
  view.resize(Math.round(r.width), Math.round(r.height));
  side.resize();
}

new ResizeObserver(resize).observe(app);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
resize();

// Gold on the road is written down, so closing the game in the middle of a run does not lose it.
function leaveSafe() {
  sim.suspend();
  drainEvents();
  store.onRoad = (paid ? 0 : sim.score.total) + side.owed();
  // Closed at the question, the quest would never reach its end.
  if (sim.mode === 'asking') keepScore({ score: sim.score.total, topStreak: sim.score.topStreak });
  save(store);
}

onAwayAndBack({
  away: leaveSafe,
  hidden() {
    audio.chargeStop();
    if (screen === 'side' && side.pause()) ui.showPause(true);
    audio.suspend();
  },
  back() {
    audio.resume();
    last = performance.now();
    acc = 0;
  },
});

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

keepOffline();

// Test hook, on the local dev server with ?debug.
if (DEBUG) window.lah = { sim, view, store, side };

openDoor();
sendBest();
drainEvents();
requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(frame);
});
