import './platform/errors.js';
import './ui/styles/index.css';
import { QUEST, LESSON, TICK, WORLD } from './data/config.js';
import { LANDS, WORLDS } from './data/worlds.js';
import { OLD_GAME, OLD_RIDES, TIDINGS } from './data/notices.js';
import { SIDE_QUESTS } from './data/side-quests.js';
import { BUILDINGS, HEROES, TIERS, heroById, gatherFrom } from './data/heroes.js';
import { createSimulation, isDown } from './sim/simulation.js';
import { freshSeed } from './sim/rng.js';
import { createPost } from './rides.js';
import { createRoads } from './roads.js';
import { courseOf, turnOf } from './sim/course.js';
import { RULES, retell } from './sim/replay.js';
import { createGenerator, worldOf } from './sim/generation.js';
import { BRINK, MOON, TOLD, TRY, inSpace, songAt, stretchOf } from './data/endless.js';
import { coachOff, coachStops, dailyOpen, farthestStage, freeContinues, newDaily, openSides, payFare, returnFare, trade, build, recruit, joinParty, leaveParty, lead as rideFirst, swapIn, tradePlaces, upgradeTier } from './sim/progress.js';
import { growth, learn } from './sim/levels.js';
import { newKingdom } from './sim/kingdom.js';
import { placed, scrollNews, sideMarks } from './sim/news.js';
import { GameRenderer } from './render/scene.js';
import { heroModel } from './render/hero-model.js';
import { Audio } from './audio/audio.js';
import { createUI } from './ui/ui.js';
import { createSideQuest } from './side-quest.js';
import { createRace } from './race.js';
import { createKingdom } from './kingdom.js';
import { createBadge } from './badge.js';
import { pretendBoard } from './pretend-board.js';
import { farthestPaid, grownModel, menuModel, newStops, peopleModel, purseShown, sidesModel, signs, villageModel } from './ui/models.js';
import { hasMap } from './ui/map-spots.js';
import { bindInput } from './platform/input.js';
import { keepOffline, onAwayAndBack, onBackButton, showPrivacy } from './platform/app.js';
import { askNames, claimName, endFriendship, leaveBoard, newInvite, newKey, readBoard, readFriends, readInvite, sendNote, sendProof, sendRide, takeInvite } from './platform/board.js';
import { buzz, buzzSoon, canBuzz, setBuzz } from './platform/buzz.js';
import { codeInLink, shareInvite, sharePicture, shareRace } from './platform/share.js';
import { questPicture } from './ui/quest-picture.js';
import { deedsDone, recordOf } from './sim/record.js';
import { openReview } from './platform/review.js';
import { shop } from './platform/tips.js';
import { LEVELS, keepNothing, load, loadRides, mend, newSave, save, saveNow, saveRides, resetProgress } from './platform/save.js';
import { stepBack } from './ui/back.js';

const params = new URLSearchParams(location.search);
// Only on the local dev server, never in the built game.
const DEBUG = import.meta.env.DEV && params.has('debug');
// A stage is begun a little way in, unless none was asked for.
const debugStart = DEBUG && ['world', 'gate', 'last'].some((k) => params.has(k)) ? params.get('world') > 10 ? TRY[Math.min(TRY.length, params.get('world') - 10) - 1] : Math.max(0, Math.min(9, parseInt(params.get('world') || '1', 10) - 1)) * 40 + (params.has('gate') ? 0 : params.has('last') ? 36 : 6) : 0;
// With `trumpet`, a hop before the first trumpeter of the stage.
function debugFrom(seed) {
  if (!DEBUG || !params.has('trumpet')) return debugStart;
  const gen = createGenerator(seed);
  let n = Math.floor(debugStart / 40) * 40;
  while (!gen.get(n).royal) n += 1;
  return n - 1;
}
const debugSeed = DEBUG && params.has('seed') ? parseInt(params.get('seed'), 10) >>> 0 : 0;

const store = load();
// Fifteen achievements that all wait to pay in, again with every reload. It never writes over a quest really ridden.
if (DEBUG && params.has('deeds')) {
  store.tutored = true;
  if (!store.runs) {
    Object.assign(store, {
      farthest: 290, clean: 90, topStreak: 12, perfects: 140, flags: 110, best: 620, runs: 12, courses: ['tower'], villageBest: 105, brigadeBest: 104,
      tier: 2, built: ['woodworks', 'tiltyard', 'stoneworks', 'smithy'], recruited: ['lance', 'galahop', 'percivault'], gold: 2400,
    });
  }
  store.deedsSeen = [];
}
// A newcomer with a full purse, to see the side quests open one after another. Nothing of it is kept.
if (import.meta.env.DEV && params.has('sides')) {
  keepNothing();
  Object.assign(store, newSave(), { tutored: true, runs: 1, farthest: 20, gold: 20_000, wood: 2_000, stone: 2_000, prestige: 200 });
}
// Expand the Kingdom, to look at: a finished Camelot, a full purse and what others would have given. Nothing of it is
// kept, nor sent to a server.
const pretendKingdom = import.meta.env.DEV && params.has('kingdom') ? newKingdom() : null;
if (pretendKingdom) {
  keepNothing();
  Object.assign(store, {
    tutored: true, grail: true, justWon: false, tier: TIERS.length - 1, built: BUILDINGS.map((b) => b.id), recruited: HEROES.map((h) => h.id), party: ['lance', 'arthur', 'merlin'], hero: 'lance',
    farthest: 399, best: 4120, sidesPlayed: Object.keys(SIDE_QUESTS), sideSeen: Object.keys(SIDE_QUESTS), runs: 40, gold: 320_000, wood: 32_000, stone: 32_000, prestige: 6_800, boardKey: '', boardName: [0, 1, 2], gifts: [],
  });
  Object.assign(pretendKingdom, { filled: { gold: 412_000, wood: 43_500, stone: 39_000, prestige: 8_200 }, own: { gold: 63_000, wood: 7_000, stone: 6_400, prestige: 950 } });
}
// A leaderboard with the Contributor badge on it, to look at.
const shownBoard = import.meta.env.DEV && params.has('badge') ? pretendBoard(store) : null;
if (shownBoard) keepNothing();
const canvas = document.getElementById('stage');
const app = document.getElementById('app');
const firstSeed = debugSeed || freshSeed();
const sim = createSimulation(firstSeed, debugFrom(firstSeed));
if (sim.start >= QUEST.last) sim.reset(firstSeed, sim.start, true);
const view = new GameRenderer(canvas);
const audio = new Audio();
audio.setLevels(store);
audio.setSound(store.sound);
audio.setMusic(store.music);

const DAILY_NEWS = {
  title: 'Daily Challenge',
  line: 'A new course every 3 days, the same for everyone. Try to beat the best score.',
  go: 'Onward',
};

// How long the music may take to start by itself, in milliseconds.
const DOOR_WAIT = 600;
// And how long the leaderboard waits for the rides that go up before it.
const RIDES_WAIT = 2500;
// From how many platforms on a quest is not ended without asking.
const FAR = 20;
// A quest is written down at least every so many hops.
const SAVE_EVERY = 10;
// How long a lost picture may take to come back.
const DARK_WAIT = 5000;

let screen = 'menu';
let cameFrom = 'menu';
let paused = false;
// While the phone has taken the graphics away.
let dark = false;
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
// Who rode in this quest, in order, and from which hop on.
let crew = [];
// What the leaderboard has not had yet.
const { rides, dropped } = loadRides();
// What to say of rides that could not be counted, see `tellOld`.
let oldWords = dropped ? OLD_RIDES : null;
let oldTold = false;
let doorOpen = false;
// Until when the player is told that a finger need not slide.
let slideUntil = 0;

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

const sendRides = createPost({
  store,
  rides,
  send: sendRide,
  keep: saveRides,
  told({ old, beats, place }) {
    if (old) tellOld(OLD_GAME);
    if (!place) return;
    if (beats?.week && screen === 'play') ui.tellPlace('Your place this week', placed(place));
    if (beats?.endless && screen === 'play') ui.tellPlace('Your place in Endless', placed(place));
    if (beats?.daily && screen === 'side') ui.tellPlace('Your place in the Daily', placed(place));
  },
});

// The road under this quest, if it is one of the server's.
let ticket = null;
// The same road, kept from the Grail on for Endless Mode.
let beyond = null;
const roads = createRoads({ store, save });
// The key a name is being taken with.
let claiming = '';
const badge = createBadge({ store, send: sendProof });

function payGold() {
  if (paid) return 0;
  paid = true;
  // A quest that was left counts as any other that has ended.
  keepScore({ score: sim.score.total, topStreak: sim.score.topStreak });
  store.gold += sim.score.total;
  store.onRoad = 0;
  store.road = null;
  if (sim.holds.length) {
    const { seed, start, free, holds, waits } = sim;
    if (sim.endless) keepRide('endless', { seed, free, holds: holds.slice(), waits: waits.slice(), crew, ticket }, 0);
    else keepRide('quest', { seed, start, free, holds: holds.slice(), waits: waits.slice(), crew, ticket }, start ? 0 : sim.score.total);
    beyond = ticket;
    ticket = null;
  }
  return sim.score.total;
}

// The side quest that playing another has opened, until the player is back on the menu and has been told.
let opened = '';

// The game's own frame, input and pause go to the side quest while its screen is up.
const sides = createSideQuest({
  marks: () => sideMarks(store, Date.now(), socialNews()),
  view,
  store,
  audio,
  ui: () => ui,
  heroId: () => store.party[0],
  earned() {
    save(store);
    showPurse();
  },
  // Before its gold is written down. The next one may have waited only for this.
  played(id) {
    const before = openSides(store);
    if (!store.sidesPlayed.includes(id)) store.sidesPlayed.push(id);
    opened = openSides(store).find((s) => !before.includes(s)) || opened;
  },
  // A landing at the Daily teaches the hero as much as one on the road.
  landed({ kind }, id) {
    if (kind === 'perfect') {
      store.perfects += 1;
      store.topStreak = Math.max(store.topStreak, side.streak());
    }
    const rose = learn(store, id, kind === 'perfect');
    ui.grow(0, growth(store.xp[id]), rose && side.field.spot());
    if (!rose) return;
    save(store);
    audio.levelUp();
    side.field.levelUp?.();
  },
  rode(kind, ride, score) {
    keepRide(kind, ride, kind === 'daily' ? score : 0);
    sendRides();
  },
  open() {
    showPurse();
    goScreen('side');
  },
  taught() {
    endTutorial();
    ui.showLore(true);
  },
  leave() {
    if (sides.isTutorial()) {
      endTutorial();
      backToRoad();
    }
    goScreen('menu');
    if (opened) ui.tellNow("You've unlocked", SIDE_QUESTS[opened].name);
    opened = '';
  },
});
const race = createRace({
  view,
  store,
  audio,
  ui: () => ui,
  open: () => goScreen('side'),
  leave() {
    // A race may have been on the quest's own road.
    backToRoad();
    goScreen('menu');
  },
  // The player's share of a quest among friends.
  gain({ gold, prestige }) {
    store.gold += gold;
    store.prestige += prestige;
    store.flags += prestige;
    store.onRoad = 0;
    save(store);
    showPurse();
  },
  rose(id, platform, at) {
    save(store);
    audio.levelUp();
    view.levelUp(platform);
    ui.grow(-1, growth(store.xp[id]), at);
  },
});
// Whichever of the two is on.
let side = sides;

// After something else was drawn where the quest's own road is.
function backToRoad() {
  applyGather();
  applyParty();
  view.onEvent({ type: 'reset' }, sim);
}

function beginTutorial() {
  side = sides;
  sides.teach();
  // In the Village, wherever a quest may be waiting.
  audio.setWorld(0);
  audio.setPassing('');
  audio.setScene('stage');
  ui.showSkip(true);
}

// To its end or skipped, it is not offered again.
function endTutorial() {
  store.tutored = true;
  save(store);
  ui.showSkip(false);
  ui.showLore(false);
}

// From the first platform of `stage`.
function setOut(stage) {
  if (stage > 0) audio.treasure();
  else audio.cue('tucket');
  save(store);
  newRun(stage * WORLD.platformsPerWorld);
  goScreen('play');
}

// From the Grail's platform on, for whoever has found the Grail before.
function setOutBeyond() {
  audio.cue('tucket');
  newRun(QUEST.last);
  goScreen('play');
}

// To a friend, or somewhere new that friends can come to, for whatever the player chooses.
function goRace(code) {
  if (!code) return void ui.chooseRace({ heroId: store.party[0], pick: (kind) => enterRace('', kind) });
  enterRace(code);
}

function enterRace(code, kind) {
  if (screen === 'play') newRun();
  side = race;
  race.enter(code, kind);
}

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

// Where a platform is, in the middle of a sentence.
const placeOf = (index) => `${index > BRINK ? '' : 'the '}${LANDS[worldOf(index)].name}`;

function signStage() {
  const w = worldOf(sim.cur);
  if (sim.endless) return void ui.announce(`Stage ${w + 1}`, LANDS[w].name);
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
    ui.settleResults(sim.score.total, signs(store, socialNews()));
  }
  if (name === 'menu') {
    ui.renderMenu(menuModel(store));
    lookForFriends();
    tellOld();
  }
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
  ui.setOptions({ sound, music, motion, soundLevel, musicLevel, buzz: canBuzz() ? store.buzz : null });
  setBuzz(store.buzz);
  ui.setCalm(!store.motion);
  view.reduceMotion = !store.motion;
}

// The map to begin a quest from, with `stage` picked.
function openCoach(stage) {
  ui.showCoach({ stops: coachStops(store), off: coachOff(store), stage, heroId: store.hero, names: WORLDS.map((w) => w.name), opened: tellStage(), dailyOpen: dailyOpen(store), newDaily: newDaily(store, Date.now()), endlessOpen: store.grail });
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
    if (!store.tutored) return void beginTutorial();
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
    if (sim.endless) {
      // Space has no stones on the map yet, so the hero waits by the planet.
      const ahead = TOLD.find(({ at }) => at > sim.cur);
      ui.showMap({
        beyond: true,
        stage: WORLDS.length,
        stops: coachStops(store),
        name: 'Endless Mode',
        line: ahead ? `Platform ${sim.cur}. Next: ${ahead.name}` : `Platform ${sim.cur}`,
        heroId: store.party[sim.rider],
        farthest: farthestStage(store),
        opened: 0,
        names: WORLDS.map((w) => w.name),
      });
      return;
    }
    const stage = worldOf(sim.cur);
    const from = stage * WORLD.platformsPerWorld;
    const next = WORLDS[stage + 1];
    // How far through the stage, out of the hops to the next one. The last stage ends at the Grail.
    const hops = next ? WORLD.platformsPerWorld : QUEST.last - from;
    ui.showMap({
      stage,
      stops: coachStops(store),
      name: WORLDS[stage].name,
      line: `${sim.cur - from}/${hops} to ${next ? next.name : 'the Holy Grail'}`,
      goal: next ? 'flag' : 'grail',
      heroId: store.party[sim.rider],
      farthest: farthestStage(store),
      opened: tellStage(),
      names: WORLDS.map((w) => w.name),
    });
  },
  // One of those still waiting takes over from the hero, there on the platform.
  onRider(i) {
    if (screen !== 'play' || paused || !['idle', 'landing'].includes(sim.mode)) return;
    if (i <= sim.rider || !tradePlaces(store, sim.rider, i)) return;
    if (sim.started) crew.push([sim.holds.length, store.party.slice()]);
    save(store);
    applyParty();
    showRiders();
    audio.relay();
    view.tradePlaces(sim.gen.get(sim.cur));
  },
  onCoach(stage) {
    ui.showMap(null);
    if (payFare(store, stage).ok) setOut(stage);
  },
  onHowToPlay() {
    ui.showSettings(false);
    beginTutorial();
  },
  onSkip: () => sides.quit(),
  // From the last card straight on to the road.
  onFirstQuest() {
    sides.quit();
    setOut(0);
  },
  onMapBack() {
    ui.showMap(null);
    if (screen === 'menu') return;
    paused = false;
    last = performance.now();
    acc = 0;
  },
  onNotice: () => openScroll(),
  onHeard() {
    store.heard = TIDINGS[0].line;
    save(store);
    return scrollNews(store);
  },
  onNews: () => scrollNews(store),
  onLeaders: () => openScroll('week'),
  onGifts: () => openScroll('gift'),
  onScores: () => openScroll('daily'),
  onSocial: () => openScroll('social'),
  onDeeds: () => openScroll('deeds'),
  onKingdom: () => kingdom.open(),
  onKingdomName: () => openScroll('daily'),
  onGive: (res, amount) => kingdom.give(res, amount),
  onPourEnd: () => kingdom.send(),
  onStepPicked: () => audio.click(),
  onPourBegin(res) {
    if (res === 'gold') audio.pour();
    else audio.xpPour();
  },
  onLanded(res, u) {
    if (res === 'gold') audio.banked();
    else if (res !== 'prestige') audio.pickup(res);
    audio.xp(u);
    buzz('land');
  },
  onGiven(res, n) {
    if (res === 'gold') audio.treasure();
    if (n > 8) audio.levelUp();
    buzz('rally');
  },
  onGrew() {
    audio.triumph();
    buzz('grail');
  },
  onKingdomClosed() {
    kingdom.closed();
    showPurse();
  },
  onRace: goRace,
  onRaceGo: () => race.begin(),
  onRaceChange: () => race.change(),
  onRaceLeave: () => race.quit(),
  onRaceCall: () => shareRace(race.code()),
  // Some of what it told of has now been seen.
  onNoticeClosed() {
    audio.gift(false);
    if (screen === 'side') ui.markSide(sideMarks(store, Date.now(), socialNews()));
    if (screen === 'menu') ui.renderMenu(menuModel(store));
  },
  onEndless() {
    ui.showMap(null);
    setOutBeyond();
  },
  // The first time, the panel tells what a Daily is.
  onDaily() {
    ui.showMap(null);
    if (screen === 'play') restartRun();
    side = sides;
    // Seen before the panel is drawn, or its way to the menu would still count it.
    store.dailySeen = turnOf(Date.now());
    save(store);
    side.offer('daily', store.dailyTold ? null : DAILY_NEWS);
  },
  // Whoever opens the achievements has been told of all the new ones.
  onDeedsRead() {
    store.deedsSeen = deedsDone(recordOf(store)).map((d) => d.id);
    save(store);
    return scrollNews(store);
  },
  onXpPour() {
    audio.xpPour();
  },
  onXp(u) {
    audio.xp(u);
  },
  onRankUp() {
    audio.levelUp();
    buzz('rally');
  },
  async onFriends() {
    const { error, friends } = await readFriends(store.boardKey);
    if (error) return { error };
    const fresh = friends.map((f) => f.pair).filter((pair) => !store.friendsSeen.includes(pair));
    store.friendsSeen = friends.map((f) => f.pair);
    save(store);
    races = friends.filter((f) => f.race).length;
    tellFriends(0);
    return { friends, fresh };
  },
  onInvite: () => newInvite(store),
  onSendInvite: (code) => shareInvite(code),
  onInvited: (code) => readInvite(code, store.boardKey || undefined),
  onAccept: (code) => takeInvite(store, code),
  onUnfriend: (pair) => endFriendship(store.boardKey, pair),
  async onBoard(span, friends) {
    if (shownBoard) return shownBoard;
    store.boardSeen = true;
    save(store);
    // What has just been ridden is on its way there. A poor connection does not hold up the page for it.
    await Promise.race([sendRides(), new Promise((done) => setTimeout(done, RIDES_WAIT))]);
    return readBoard(span, store.boardKey || undefined, friends);
  },
  onNames: () => askNames(store.boardKey || undefined),
  // Takes the first name, or another one: whoever has a key keeps it, and with it all they have on the board. Gives the name
  // they have now, if the server said, and what went wrong, if anything. A new key stays the same until it is done, as an answer may
  // have been lost.
  async onTakeName(name) {
    claiming ||= newKey();
    const { error, why, wait, name: has } = await claimName(store.boardKey || claiming, name, store.party[0]);
    if (has) {
      store.boardKey ||= claiming;
      claiming = '';
      store.boardName = has;
      save(store);
      await sendRides();
      await badge.offer();
    }
    return { name: has, wait, wrong: error && (['taken', 'wait'].includes(why) ? why : 'away') };
  },
  async onDropName() {
    await kingdom.send();
    const { error } = await leaveBoard(store.boardKey);
    if (error) return false;
    store.boardKey = '';
    store.boardName = null;
    store.badge = false;
    store.friendsSeen = [];
    save(store);
    tellFriends(0);
    return true;
  },
  onSide() {
    if (!openSides(store).length) {
      audio.chains();
      ui.rattleSides();
      return;
    }
    ui.chooseSide(sidesModel(store));
    store.sideSeen = openSides(store);
    save(store);
    ui.renderMenu(menuModel(store));
  },
  onSidePick(id) {
    side = sides;
    side.offer(id);
  },
  onSideGo() {
    if (side.isDaily()) store.dailyTold = true;
    side.begin();
  },
  onSideBack: () => side.quit(),
  onSideClose: () => ui.chooseSide(null),
  onAgain: () => (sim.endless ? newRun(QUEST.last) : restartRun()),
  onPrivacy: showPrivacy,
  onBeyond: goBeyond,
  onHall() {
    restartRun();
    goScreen('menu');
  },
  onReturn() {
    ui.askToReturn(null);
    paused = false;
    last = performance.now();
    acc = 0;
    goScreen('play');
    if (sim.mode === 'asking') sim.askAgain();
    drainEvents();
  },
  onForget() {
    ui.askToReturn(null);
    paused = false;
    restartRun();
    goScreen('menu');
  },
  onGoOn() {
    if (screen === 'side') return void side.answer(true);
    if (sim.mode !== 'asking') return;
    ui.askToGoOn(null);
    sim.goOn();
    audio.treasure();
    drainEvents();
  },
  onGiveUp() {
    if (screen === 'side') return void side.answer(false);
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
  // Counted from where it began, as the coach may have brought them.
  isFar: () => screen === 'play' && sim.mode !== 'results' && sim.reached - sim.start >= FAR,
  onRestart() {
    paused = false;
    ui.showPause(false);
    if (screen === 'side') side.begin();
    else if (sim.endless) newRun(QUEST.last);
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
  onBuzz() {
    store.buzz = !store.buzz;
    save(store);
    syncOptions();
    buzz('perfect');
  },
  async onShare() {
    const { stage, grail } = { stage: placeOf(sim.reached), grail: sim.mode === 'grail' };
    const picture = await questPicture({ party: store.party, gold: sim.score.total, hops: sim.reached, stage, grail });
    await sharePicture(picture, 'lance-a-hop.png', grail ? 'I found the Holy Grail in Lance-a-Hop' : `I reached ${stage} in Lance-a-Hop, with ${sim.score.total} gold`);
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
  onFlawless() {
    audio.levelUp();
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
  onReview: openReview,
  onNote: async (words) => !(await sendNote(words)).error,
  onGift(on) {
    audio.gift(on);
  },
  onBeacon() {
    audio.chime();
  },
  onPoke() {
    audio.bloop();
  },
  onUpgrade() {
    const before = openSides(store);
    const r = upgradeTier(store);
    if (!r.ok) return;
    save(store);
    audio.raise();
    applyParty();
    showPurse();
    ui.renderVillage(villageModel(store), 'townHall');
    tellSides(before);
  },
});

// How many friends are new since the player last looked, how many have a race open, and the code of an invitation that
// waits for an answer.
let newFriends = 0;
let races = 0;
let invited = '';

const socialNews = () => newFriends + races + (invited ? 1 : 0);

function tellFriends(n = newFriends) {
  newFriends = n;
  ui.markSocial(socialNews());
}

// Not more often than this, in milliseconds, as every look costs the server something.
const LOOK_AGAIN = 20_000;
let looked = -LOOK_AGAIN;

async function lookForFriends() {
  if (!store.boardKey || performance.now() - looked < LOOK_AGAIN) return;
  looked = performance.now();
  const { friends } = await readFriends(store.boardKey);
  if (!friends) return;
  races = friends.filter((f) => f.race).length;
  tellFriends(friends.filter((f) => !store.friendsSeen.includes(f.pair)).length);
}

// Followed at once on the menu. Elsewhere the red count on Social tells of a friend, and a race is let go.
function answerLink(link) {
  if (!link) return;
  const free = screen === 'menu' && !paused;
  if (link.kind === 'race') {
    if (free && store.boardName) goRace(link.code);
    else if (free) openScroll('social');
    return;
  }
  invited = link.code;
  tellFriends();
  if (free) openScroll('social');
}

function openScroll(at) {
  sendRides();
  ui.showNotice({ shop, name: store.boardName, badge: () => store.badge, record: recordOf(store), party: store.party, seen: store.deedsSeen.slice(), course: courseOf(turnOf(Date.now())).name, invited: at === 'social' ? invited : '' }, at);
  if (at === 'social') {
    invited = '';
    tellFriends();
  }
}

view.weather.onGust = () => {
  if (screen === 'play' && !paused) audio.gust();
};

function partyChanged() {
  save(store);
  applyParty();
  audio.coin();
  ui.renderPeople(peopleModel(store));
}

const kingdom = createKingdom({ store, page: ui.kingdom, sendRides, pretend: pretendKingdom });

applyParty();
applyGather();
syncOptions();
showPurse();
goScreen('menu');

function newRun(start = 0) {
  // Leaving in the middle of a run keeps what it has made.
  payGold();
  save(store);
  sendRides();
  ui.hidePanels();
  if (screen === 'play') audio.setScene('stage');
  // A road that nobody has set foot on yet is still good.
  const road = ticket ? { ticket, seed: ticket.seed } : roads.next();
  ticket = road.ticket;
  const from = start || (DEBUG ? debugFrom(road.seed) : 0);
  sim.reset(road.seed, from, from >= QUEST.last);
  paid = false;
  learnedBefore = { ...store.xp };
  drainEvents();
  applyParty();
  if (screen === 'play') showRiders();
  if (screen === 'play') signStage();
  showPurse();
  acc = 0;
}

// From the Grail on into space, with the same party. The quest is over and paid by now, so nothing of it can be lost.
function goBeyond() {
  if (sim.mode !== 'grail') return;
  ui.hidePanels();
  audio.setScene('stage');
  ticket = beyond;
  sim.reset(sim.seed, QUEST.last, true);
  paid = false;
  learnedBefore = { ...store.xp };
  drainEvents();
  applyParty();
  showRiders();
  signStage();
  showPurse();
  acc = 0;
}

// The quest as it stands, to be saved. The lists are the quest's own, so they grow with it.
function roadNow() {
  const { seed, start, endless, party, free, holds, waits } = sim;
  return { rules: RULES, seed, start, endless, party, free, holds, waits, crew, learnedBefore, ticket };
}

// The phone closed the game in the middle of a quest: puts it back as it was, and asks whether to ride on.
function findRoad() {
  const { road } = store;
  if (!road) return;
  sim.reset(road.seed, road.start, !!road.endless);
  const told = retell(sim, road);
  const seen = sim.events.splice(0);
  crew = road.crew;
  ticket = road.ticket ?? null;
  if (!told) {
    // It cannot be ridden on, but its gold is good.
    store.gold += store.onRoad;
    store.onRoad = 0;
    store.road = null;
    ticket = null;
    paid = true;
  }
  // Nothing left to ride. A new one pays out what this one made.
  if (!told || ['results', 'grail'].includes(sim.mode)) return newRun();
  learnedBefore = { ...road.learnedBefore };
  store.road = roadNow();
  // What was passed before has been told of.
  seenTo = sim.reached;
  // The picture starts from here, and does not show again what has been gathered.
  view.onEvent({ type: 'reset' }, sim);
  for (const e of seen) if (e.type === 'pickup' || e.type === 'arch') view.onEvent(e, sim);
  applyParty();
  paused = true;
  ui.askToReturn({ hops: sim.reached, gold: sim.score.total, stage: placeOf(sim.cur) });
}

// From the first platform. A coach that never set off gives its fare back.
function restartRun() {
  returnFare(store);
  save(store);
  newRun();
}

// What the ribbon says on the road and in How to Play. It tells of the finger while that slides.
function teach() {
  const slides = performance.now() < slideUntil;
  if (screen === 'side') {
    const [how, words] = side.lesson();
    return how && slides ? ui.teach('slide') : ui.teach(how, words);
  }
  if (screen !== 'play' || paused || !['idle', 'charging', 'landing', 'flying'].includes(sim.mode)) return ui.teach('');
  ui.teach(slides ? 'slide' : roadLesson());
}

function roadLesson() {
  // The first time in a stage where the platforms do something, for its first few hops.
  const { twist } = LANDS[worldOf(sim.cur)];
  const at = sim.cur % WORLD.platformsPerWorld;
  if (!twist || store.twistsTold.includes(twist) || at >= LESSON.twist) return '';
  // Of drifting only beside a cloud that does.
  return twist !== 'drift' || sim.gen.get(sim.cur + 1).home?.swing ? twist : '';
}

// Sim time since the last tick, so a hold is measured between ticks rather than rounded to them.
function lead() {
  const sinceFrame = Math.min(0.05, (performance.now() - last) / 1000);
  return Math.min(TICK * 3, acc + sinceFrame);
}

bindInput(canvas, {
  down() {
    buzzSoon();
    if (screen === 'side') side.down();
    if (paused || dark || screen !== 'play') return;
    if (sim.pressStart(lead())) audio.chargeStart();
  },
  move(far) {
    const on = screen === 'side' && side === sides && sides.isTutorial() ? sides.run : sim;
    if (store.slideTold || far <= LESSON.stray || on.mode !== 'charging') return;
    store.slideTold = true;
    slideUntil = performance.now() + LESSON.told;
    save(store);
  },
  up() {
    buzzSoon();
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
  const came = codeInLink(answerLink);
  if (silent || (await audio.tryNow(DOOR_WAIT))) {
    ui.enter();
    doorOpen = true;
    tellOld();
    answerLink(came);
  } else {
    ui.askToEnter(() => {
      audio.unlock();
      doorOpen = true;
      tellOld();
      answerLink(came);
    });
  }
  lookForFriends();
}

// Menu buttons are gestures too, so sound can start before the first hop.
document.addEventListener('pointerup', () => audio.unlock(), { passive: true });
// Caught on the way down, before the button's own work can take it off the page.
document.addEventListener('click', (e) => {
  const button = e.target.closest?.('button');
  if (button && !button.dataset.quiet) audio.cue('click');
}, true);

function keepScore(e) {
  // Endless Mode goes by the platforms, and its gold is no quest's.
  const isBest = !sim.endless && e.score > store.best;
  if (isBest) store.best = e.score;
  if (e.topStreak > store.topStreak) store.topStreak = e.topStreak;
  return isBest;
}

// Every ride waits in its own corner of the save until the player has a name on the leaderboard and a connection.
function keepRide(kind, ride, score) {
  rides.push({ rules: RULES, kind, ride, score });
  saveRides(rides);
}

// Once each time the game runs, and not over a ride. Whoever has no name on the leaderboard had nothing to lose there.
function tellOld(words = oldWords) {
  oldWords = words;
  if (!words || oldTold || !store.boardKey || screen !== 'menu' || !doorOpen) return;
  oldTold = true;
  ui.tellNow(...words);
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

// The farthest platform of this run, so that what the road passes is told of once.
let seenTo = 0;
function tellSight(index, from) {
  // On with the helmet.
  if (from < BRINK && index >= BRINK) {
    audio.bloop();
    ui.announce(`Stage ${WORLD.count + 1}`, LANDS[WORLD.count].name);
  }
  const sight = TOLD.find(({ at }) => at > from && at <= index);
  if (!sight) return;
  audio.arrive();
  ui.announce(`Platform ${sight.at}`, sight.name);
}

function handle(e) {
  view.onEvent(e, sim);
  // Ground once come to stays won, however the quest ends.
  if (sim.endless && sim.started) store.endless = Math.max(store.endless, sim.reached);
  if (store.endless >= MOON) store.moon = 1;
  store.farthest = Math.max(store.farthest, Math.min(QUEST.last, sim.reached));
  if (!sim.start && !sim.rider && !sim.continued) store.clean = Math.max(store.clean, sim.reached);
  switch (e.type) {
    case 'runStart':
      crew = [[0, store.party.slice()]];
      store.road = roadNow();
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
      audio.land(e.kind, true, stretchOf(e.index)?.landing);
      if (e.kind === 'perfect') {
        store.perfects += 1;
        store.topStreak = Math.max(store.topStreak, sim.score.topStreak);
      }
      if (sim.endless) tellSight(e.index, seenTo);
      seenTo = Math.max(seenTo, e.index);
      if (e.points > 0) buzz(e.kind === 'perfect' ? 'perfect' : 'land');
      if (e.points > 0) {
        ui.earn(view.project(e.x, 1.1, e.z), e.points, e.kind === 'perfect');
        grow(e);
      }
      // A phone does not always say that it is about to close the game.
      if (sim.holds.length % SAVE_EVERY === 0) {
        store.onRoad = sim.score.total;
        save(store);
      }
      break;
    case 'world': {
      if (sim.endless) break;
      const left = WORLDS[e.world - 1]?.twist;
      if (left && !store.twistsTold.includes(left)) store.twistsTold.push(left);
      audio.arrive();
      signStage();
      break;
    }
    case 'ask':
      ui.askToGoOn(e);
      break;
    case 'rallyStart':
      buzz('rally');
      break;
    case 'strain':
      audio.strain(e.how, e.quarter);
      break;
    case 'gaveWay':
      audio.giveWay(e.how);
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
    case 'flag': {
      store.prestige += e.amount;
      store.flags += e.amount;
      save(store);
      audio.fanfare();
      ui.fly('prestige', view.flagScreen(sim, e.index), e.amount);
      break;
    }
    case 'arch': {
      store.prestige += e.amount;
      store.flags += e.amount;
      save(store);
      audio.fanfare();
      ui.blow('prestige', () => view.hornScreen(e.index), e.amount);
      break;
    }
    case 'reset':
      seenTo = e.index;
      audio.breakStreak();
      break;
    case 'fall':
      audio.chargeStop();
      audio.breakStreak();
      buzz('fall');
      if (e.kind === 'edge') audio.bump();
      if (inSpace(sim)) audio.adrift();
      else if (e.drop) audio.plunge(e.hang);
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
      store.grails += 1;
      if (!sim.start && e.flawless) store.cleanGrails += 1;
      if (!sim.start && sim.party === 1) store.loneGrails += 1;
      buzz('grail');
      if (!store.twistsTold.includes('drift')) store.twistsTold.push('drift');
      store.justWon = true;
      payGold();
      save(store);
      sendRides();
      audio.setScene('grail');
      audio.triumph();
      ui.showGrail(e);
      ui.offerBeyond();
      break;
    case 'results': {
      const isBest = keepScore(e);
      payGold();
      save(store);
      sendRides();
      audio.setScene('results');
      audio.results(isBest && e.score > 0);
      ui.showResults({
        world: sim.endless ? 'Endless Mode' : `${e.world + 1}. ${WORLDS[e.world].name}`,
        hops: sim.reached,
        score: e.score,
        best: store.best,
        topStreak: e.topStreak,
        isBest: isBest && e.score > 0,
        haul: e.haul,
        grown: grownModel(store, learnedBefore),
        signs: signs(store, socialNews()),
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

// The next frame is asked for first, so an error in this one never stops the picture for good. A phone may take the
// graphics away in the middle of a drawing and give them back a moment later. What fails in between is no fault.
function frame(now) {
  requestAnimationFrame(frame);
  try {
    draw(now);
  } catch (e) {
    if (!view.isLost()) throw e;
  }
}

function draw(now) {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  frameMs += (now - last - frameMs) * 0.1;
  last = now;
  if (!paused && !dark) {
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
  ui.setHops(screen === 'side' ? side.hops() : sim.reached, (screen === 'side' && side.word?.()) || undefined);
  if (screen === 'side') ui.setStreak(side.streak());
  else if (screen === 'play') {
    ui.setStreak(sim.score.streak);
    // At the end the map is the coach's, so it also tells of stages now within the purse.
    ui.setMapNews(Math.max(0, farthestStage(store) - store.stageSeen, sim.mode === 'results' ? newStops(store) + newDaily(store, Date.now()) : 0));
  }
  const ink = view.inkOver(world);
  if (ink !== lastInk) {
    ui.setInk(ink);
    lastInk = ink;
  }
  // What is ridden elsewhere says itself where it is. A quest that waits meanwhile has no say, and gets its song back after.
  const w = screen === 'side' ? -1 : worldOf(sim.cur);
  if (w !== lastAudioWorld) {
    if (w >= 0) audio.setWorld(w);
    lastAudioWorld = w;
  }
  audio.setPassing(w >= 0 && sim.endless ? songAt(sim.cur) : '');
  audio.update(screen === 'side' ? side.charge() : sim.charge);
  if (DEBUG) ui.debug(`${frameMs.toFixed(1)} ms  seed ${sim.seed}  n ${sim.cur}`);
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
  // A side quest's gold is its own, and is paid when the game is opened again.
  store.onRoad = paid || !sim.started ? side.owed() : sim.score.total;
  // Closed at the question, the quest would never reach its end.
  if (sim.mode === 'asking') keepScore({ score: sim.score.total, topStreak: sim.score.topStreak });
  save(store);
}

onAwayAndBack({
  away() {
    leaveSafe();
    saveNow();
  },
  hidden() {
    audio.chargeStop();
    if (screen === 'side' && side.pause(true)) ui.showPause(true);
    // Where platforms give way, the time only runs again when the player says so.
    if (screen === 'play' && !paused && sim.mode !== 'results' && sim.timeLeft() < Infinity) pause();
    audio.suspend();
  },
  back() {
    audio.resume();
    if (dark) waitForLight();
    if (screen === 'menu') lookForFriends();
    last = performance.now();
    acc = 0;
  },
});

// Some phones never give the graphics back. The game then starts again, and asks whether to ride on.
let darkTimer = 0;
function waitForLight() {
  clearTimeout(darkTimer);
  darkTimer = setTimeout(() => {
    if (dark && !document.hidden) location.reload();
  }, DARK_WAIT);
}

// Apart from `paused`, as the game may be paused before, or while it waits.
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  dark = true;
  sim.suspend();
  drainEvents();
  waitForLight();
});
canvas.addEventListener('webglcontextrestored', () => {
  dark = false;
  last = performance.now();
  acc = 0;
  resize();
});

onBackButton(stepBack);
keepOffline();
mend(() => location.reload());

// Test hook, on the local dev server with ?debug.
if (DEBUG) window.lah = { sim, view, store, get side() { return side; } };

findRoad();
openDoor();
sendRides().then(() => kingdom.send()).then(() => showPurse());
shop.listen(badge.keep);
shop.settle();
badge.offer();
roads.fill();
drainEvents();
requestAnimationFrame((t) => {
  last = t;
  requestAnimationFrame(frame);
});
