import { LESSON } from '../data/config.js';
import { farthestStage, openSides, settleParty } from '../sim/progress.js';
import { BUILDINGS, HEROES, TIERS } from '../data/heroes.js';
import { isName } from '../data/names.js';

const KEY = 'lance-a-hop.v2';

// Where the two sliders start, from 0 to 1.
export const LEVELS = { soundLevel: 1, musicLevel: 1 };
// Where Music started before. A save still there was most likely never touched, so it moves up once.
const OLD_MUSIC = 0.6;

const DEFAULTS = {
  best: 0,
  topStreak: 0,
  // The most gold from one go at Save the Village.
  villageBest: 0,
  // And from The Joust.
  joustBest: 0,
  // And from Bucket Brigade.
  brigadeBest: 0,
  // The farthest platform ever reached.
  farthest: 0,
  runs: 0,
  sound: true,
  music: true,
  ...LEVELS,
  fullMusic: false,
  motion: true,
  // Good landings so far, up to the number the first lesson lasts for.
  learned: 0,
  // Good landings made since then, while the lesson was about the middle of the platform.
  middleLearned: 0,
  // Told once that a finger need not slide.
  slideTold: false,
  gold: 0,
  // Gold earned on a run that has not ended yet, kept in case the game is closed.
  onRoad: 0,
  // What the coach was paid for a quest that has not had its first hop.
  fare: 0,
  // The farthest stage the player has seen the coach could take them to.
  coachSeen: 0,
  // The farthest stage the map has told the player is open to them.
  stageSeen: 0,
  // The side quests the player has seen are open.
  sideSeen: [],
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
  // The leaderboard: a secret only this device knows, the name picked, and the best run not yet sent.
  boardKey: '',
  boardName: null,
  unsent: null,
};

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
  out.justWon = out.justWon === true;
  if (!isName(out.boardName) || !out.boardKey) Object.assign(out, { boardKey: '', boardName: null });
  out.boardSeen = out.boardSeen === true || !!out.boardName;
  if (!Array.isArray(out.unsent?.holds)) out.unsent = null;
  // A quest from the days of checkpoints is still good if it had none.
  if (out.unsent?.checkpoints === 0) out.unsent = { ...out.unsent, free: 0, checkpoints: undefined };
  if (out.unsent && !Number.isInteger(out.unsent.free)) out.unsent = null;
  if (typeof out.heard !== 'string') out.heard = '';
  if (out.introSeen) out.learned = LESSON.hops;
  // Left by earlier versions.
  delete out.introSeen;
  delete out.villageCalls;
  delete out.seen;
  for (const k of ['learned', 'middleLearned', 'farthest', 'gold', 'onRoad', 'fare', 'coachSeen', 'stageSeen', 'villageBest', 'joustBest', 'brigadeBest', 'wood', 'stone', 'prestige', 'tier', 'places']) out[k] = Math.max(0, Math.floor(Number(out[k]) || 0));
  // Whoever played before the map told of it knows already.
  if (data?.stageSeen === undefined) out.stageSeen = farthestStage(out);
  out.sideSeen = Array.isArray(data?.sideSeen) ? data.sideSeen.slice() : openSides(out);
  // Those who had the first lesson before there was a second know the middle by now.
  if (data?.middleLearned === undefined && out.learned >= LESSON.hops) out.middleLearned = LESSON.middle;
  out.slideTold = data?.slideTold === undefined ? out.runs > 0 : data.slideTold === true;
  // Whoever has won gold at it knows how already.
  out.joustLearned = data?.joustLearned === undefined ? out.joustBest > 0 : data.joustLearned === true;
  out.xp = Object.fromEntries(HEROES.map(({ id }) => [id, Math.max(0, Math.floor(Number(data?.xp?.[id]) || 0))]));
  out.tier = Math.min(out.tier, TIERS.length - 1);
  out.gold += out.onRoad + out.fare;
  out.onRoad = 0;
  out.fare = 0;
  // From before a mill or a quarry grew out of anything.
  for (const b of BUILDINGS) if (b.from && out.built.includes(b.id) && !out.built.includes(b.from)) out.built.push(b.from);
  out.party = Array.isArray(out.party) ? out.party.slice() : [];
  settleParty(out);
  return out;
}

// Private browsing can throw on any storage access, so every call is guarded.
export function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return clean({});
    return clean(JSON.parse(raw));
  } catch {
    return clean({});
  }
}

export function save(data) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable */
  }
}

export function resetProgress(data) {
  const keep = { sound: data.sound, music: data.music, soundLevel: data.soundLevel, musicLevel: data.musicLevel, fullMusic: data.fullMusic, motion: data.motion, learned: data.learned, middleLearned: data.middleLearned, slideTold: data.slideTold, boardKey: data.boardKey, boardName: data.boardName, boardSeen: data.boardSeen, heard: data.heard };
  Object.assign(data, clean(keep));
  save(data);
  return data;
}
