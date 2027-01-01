import { farthestStage, openSides, settleParty } from '../sim/progress.js';
import { BUILDINGS, HEROES, TIERS } from '../data/heroes.js';
import { RES } from '../sim/kingdom.js';
import { isName } from '../data/names.js';
import { RULES } from '../sim/replay.js';
import { bringBack, keep, keepNow } from './keep.js';

const KEY = 'lance-a-hop.v2';
// Rides the leaderboard has not had yet, apart from the rest because they are long and seldom change.
const RIDES = 'lance-a-hop.rides';
const MOST_RIDES = 20;

// Where the two sliders start, from 0 to 1.
export const LEVELS = { soundLevel: 1, musicLevel: 1 };
// Where Music started before. A save still there was most likely never touched, so it moves up once.
const OLD_MUSIC = 0.6;

const DEFAULTS = {
  best: 0,
  topStreak: 0,
  // The most gold from one go at Save the City.
  villageBest: 0,
  // And from The Joust.
  joustBest: 0,
  // And from Bucket Brigade.
  brigadeBest: 0,
  // And from Slay a Dragon.
  dragonBest: 0,
  // 1 once the dragon has been slain.
  dragonSlain: 0,
  // The farthest platform ever reached.
  farthest: 0,
  // The farthest platform reached in Endless Mode, and 1 once that was the Moon: the Moon quest will be open to them.
  endless: 0,
  moon: 0,
  runs: 0,
  // Counts for the player's record, see src/sim/record.js: the farthest platform with nobody fallen, Grails found and how,
  // perfect landings, and flags won.
  clean: 0,
  grails: 0,
  cleanGrails: 0,
  loneGrails: 0,
  perfects: 0,
  flags: 0,
  // The courses of the Daily the player has finished.
  courses: [],
  // Which Daily was last looked at, and the most gold from one try at it.
  daily: { turn: -1, best: 0 },
  // The last quest among friends that gave the player their share, and how much of it.
  shared: { seed: 0, gold: 0, prestige: 0 },
  // Which Daily the player has last looked at.
  dailySeen: -1,
  // Whether the player has been told how the Daily works.
  dailyTold: false,
  // The deeds the player has looked at since they were done.
  deedsSeen: [],
  sound: true,
  music: true,
  ...LEVELS,
  fullMusic: false,
  motion: true,
  // Whether the phone may buzz.
  buzz: true,
  // Whether the player has been through How to Play, or has skipped it.
  tutored: false,
  // Told once that a finger need not slide.
  slideTold: false,
  // The stages with ways of their own the player has been through.
  twistsTold: [],
  gold: 0,
  // Gold earned on a run that has not ended yet, kept in case the game is closed.
  onRoad: 0,
  // The quest being ridden, all that it takes to tell it again, or null. See `roadNow` in main.js.
  road: null,
  // What the coach was paid for a quest that has not had its first hop.
  fare: 0,
  // The farthest stage the player has seen the coach could take them to.
  coachSeen: 0,
  // The farthest stage the map has told the player is open to them.
  stageSeen: 0,
  // The side quests the player has seen are open.
  sideSeen: [],
  // The side quests the player has had a go at, whatever it paid. Those that were open before they waited for one another
  // count too, so that none was taken away.
  sidesPlayed: [],
  wood: 0,
  stone: 0,
  prestige: 0,
  tier: 0,
  built: [],
  recruited: ['lance'],
  hero: 'lance',
  party: ['lance'],
  // What each hero has learned from landings, by id.
  xp: {},
  // Whether the player has been shown how to joust.
  joustLearned: false,
  // How many the player wants in the party, or 0 for as many as there is room for.
  places: 0,
  grail: false,
  // From winning the Grail until the first hop of the next quest.
  justWon: false,
  // The newest of the tidings the player has opened the scroll on.
  heard: '',
  // Whether the leaderboard has ever been looked at.
  boardSeen: false,
  // The leaderboard: a secret only this device knows, and the name picked.
  boardKey: '',
  boardName: null,
  // What the phone's store gave out for the newest gift to the maker: `{ store, gift, proof }`. It outlives the name.
  giftProof: null,
  // Whether the server has given this name the Contributor badge.
  badge: false,
  // The friends the player has seen on their list.
  friendsSeen: [],
  // Roads from the server that have not been ridden yet (`src/roads.js`).
  roads: [],
  // What was given to the kingdom and has not been counted by the server yet. It has left the purse already.
  gifts: [],
};

// One from other rules might come out differently, so it only pays its gold.
const isRoad = (r) => !!r && r.rules === RULES && [r.seed, r.start, r.party, r.free].every(Number.isInteger) && Array.isArray(r.holds) && r.holds.length > 0
  && Array.isArray(r.waits) && r.waits.length === r.holds.length && Array.isArray(r.crew);

const isTicket = (t) => Number.isInteger(t?.seed) && Number.isInteger(t.at) && typeof t.sign === 'string';

const isGift = (g) => !!g && typeof g.mark === 'string' && ['step', ...RES].every((k) => Number.isInteger(g[k]) && g[k] >= 0);

const isProof = (p) => ['apple', 'google'].includes(p?.store) && [p.gift, p.proof].every((v) => typeof v === 'string' && v);

function clean(data) {
  const out = { ...DEFAULTS, ...data };
  out.built = Array.isArray(out.built) ? out.built.slice() : [];
  out.recruited = Array.isArray(out.recruited) ? out.recruited.slice() : ['lance'];
  if (!out.recruited.includes('lance')) out.recruited.unshift('lance');
  if (!out.recruited.includes(out.hero)) out.hero = 'lance';
  for (const k of Object.keys(LEVELS)) out[k] = Number.isFinite(out[k]) ? Math.min(1, Math.max(0, out[k])) : LEVELS[k];
  if (!out.fullMusic && out.musicLevel === OLD_MUSIC) out.musicLevel = LEVELS.musicLevel;
  out.fullMusic = true;
  // Earlier versions saved null until the player chose. Only a player's own choice turns it off.
  out.music = out.music !== false;
  out.grail = out.grail === true;
  out.buzz = out.buzz !== false;
  out.deedsSeen = Array.isArray(out.deedsSeen) ? out.deedsSeen.slice() : [];
  out.friendsSeen = Array.isArray(out.friendsSeen) ? out.friendsSeen.slice() : [];
  out.gifts = Array.isArray(out.gifts) ? out.gifts.filter(isGift).map((g) => ({ ...g })) : [];
  out.roads = Array.isArray(out.roads) ? out.roads.filter(isTicket).map((t) => ({ ...t })) : [];
  out.justWon = out.justWon === true;
  if (!isName(out.boardName) || !out.boardKey) Object.assign(out, { boardKey: '', boardName: null });
  out.giftProof = isProof(out.giftProof) ? { ...out.giftProof } : null;
  out.badge = out.badge === true && !!out.boardName;
  out.boardSeen = out.boardSeen === true || !!out.boardName;
  out.courses = Array.isArray(out.courses) ? out.courses.slice() : [];
  out.daily = Number.isInteger(out.daily?.turn) && Number.isInteger(out.daily.best) ? { turn: out.daily.turn, best: out.daily.best } : { ...DEFAULTS.daily };
  out.shared = ['seed', 'gold', 'prestige'].every((k) => Number.isInteger(out.shared?.[k])) ? { ...out.shared } : { ...DEFAULTS.shared };
  if (!Number.isInteger(out.dailySeen)) out.dailySeen = -1;
  out.dailyTold = out.dailyTold === true;
  if (typeof out.heard !== 'string') out.heard = '';
  // Any save from before there was such a thing is of someone who knows the game.
  out.tutored = data?.tutored === undefined ? Object.keys(data || {}).length > 0 : data.tutored === true;
  // Left by earlier versions.
  delete out.learned;
  delete out.middleLearned;
  delete out.introSeen;
  delete out.villageCalls;
  delete out.seen;
  delete out.unsent;
  for (const k of ['farthest', 'endless', 'moon', 'clean', 'grails', 'cleanGrails', 'loneGrails', 'perfects', 'flags', 'gold', 'onRoad', 'fare', 'coachSeen', 'stageSeen', 'villageBest', 'joustBest', 'brigadeBest', 'dragonBest', 'dragonSlain', 'wood', 'stone', 'prestige', 'tier', 'places']) out[k] = Math.max(0, Math.floor(Number(out[k]) || 0));
  // Won before they were counted.
  if (out.grail) out.grails = Math.max(1, out.grails);
  // Whoever played before the map told of it knows already.
  if (data?.stageSeen === undefined) out.stageSeen = farthestStage(out);
  if (Array.isArray(data?.sidesPlayed)) out.sidesPlayed = data.sidesPlayed.slice();
  else out.sidesPlayed = Object.entries({ brigade: farthestStage(out) >= 1, joust: out.built.includes('tiltyard'), village: out.tier >= 3 }).filter(([, open]) => open).map(([id]) => id);
  out.sideSeen = Array.isArray(data?.sideSeen) ? data.sideSeen.slice() : openSides(out);
  out.slideTold = data?.slideTold === undefined ? out.runs > 0 : data.slideTold === true;
  // Whoever has won gold at it knows how already.
  out.joustLearned = data?.joustLearned === undefined ? out.joustBest > 0 : data.joustLearned === true;
  out.twistsTold = Array.isArray(out.twistsTold) ? out.twistsTold.slice() : [];
  out.xp = Object.fromEntries(HEROES.map(({ id }) => [id, Math.max(0, Math.floor(Number(data?.xp?.[id]) || 0))]));
  out.tier = Math.min(out.tier, TIERS.length - 1);
  if (!isRoad(out.road)) out.road = null;
  // The gold of a quest that can be ridden on is paid out when it ends.
  out.gold += (out.road ? 0 : out.onRoad) + out.fare;
  if (!out.road) out.onRoad = 0;
  out.fare = 0;
  // From before a mill or a quarry grew out of anything.
  for (const b of BUILDINGS) if (b.from && out.built.includes(b.id) && !out.built.includes(b.from)) out.built.push(b.from);
  out.party = Array.isArray(out.party) ? out.party.slice() : [];
  settleParty(out);
  return out;
}

// Whether there was nothing here at the start, and whether the second copy has just been put back.
let empty = false;
let broughtBack = false;

let keeps = true;
// For looking at something on the dev server without touching the save.
export function keepNothing() {
  keeps = false;
}

function put(key, data) {
  if (!keeps) return;
  // What is in memory is from before, and must not take the place of what came back.
  if (broughtBack) return;
  const text = JSON.stringify(data);
  // Until it is known whether there is a second copy, it is left alone.
  if (!empty) keep(key, text);
  try {
    window.localStorage.setItem(key, text);
  } catch {
    /* storage unavailable */
  }
}

// If the phone has cleared the save, the second copy is put in its place and the game starts again from it.
export async function mend(again) {
  if (!empty) return;
  try {
    broughtBack = await bringBack([KEY, RIDES]);
  } catch {
    /* there is none */
  }
  empty = false;
  if (broughtBack) again();
}

// When the game may be about to close.
export const saveNow = keepNow;

// Private browsing can throw on any storage access, so every call is guarded.
export function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    empty = !raw;
    // Whoever has asked the phone for less motion begins with less here too, and may still change it.
    if (!raw) return { ...clean({}), motion: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches };
    return clean(JSON.parse(raw));
  } catch {
    return clean({});
  }
}

export const newSave = () => clean({});

export function save(data) {
  put(KEY, data);
}

// Those from other rules cannot be counted any more. `dropped` says how many there were, once: they are gone from the save after this.
export function loadRides() {
  try {
    const all = JSON.parse(window.localStorage.getItem(RIDES));
    if (!Array.isArray(all)) return { rides: [], dropped: 0 };
    const rides = all.filter((r) => r?.rules === RULES);
    if (rides.length < all.length) saveRides(rides);
    return { rides, dropped: all.length - rides.length };
  } catch {
    return { rides: [], dropped: 0 };
  }
}

// Without a name on the leaderboard they pile up, so only the last few are kept, and always the best quest.
export function saveRides(rides) {
  const best = rides.reduce((b, r) => (r.score > (b?.score ?? 0) ? r : b), null);
  while (rides.length > MOST_RIDES) rides.splice(rides[0] === best ? 1 : 0, 1);
  put(RIDES, rides);
}

export function resetProgress(data) {
  const keep = { sound: data.sound, music: data.music, soundLevel: data.soundLevel, musicLevel: data.musicLevel, fullMusic: data.fullMusic, motion: data.motion, buzz: data.buzz, tutored: data.tutored, slideTold: data.slideTold, twistsTold: data.twistsTold, boardKey: data.boardKey, boardName: data.boardName, giftProof: data.giftProof, badge: data.badge, boardSeen: data.boardSeen, friendsSeen: data.friendsSeen, heard: data.heard, dailyTold: data.dailyTold };
  Object.assign(data, clean(keep));
  save(data);
  return data;
}
