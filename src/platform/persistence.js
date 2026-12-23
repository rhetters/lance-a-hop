const KEY = 'lance-a-hop.v2';

// Where the two sliders start, from 0 to 1.
export const LEVELS = { soundLevel: 1, musicLevel: 0.6 };

const DEFAULTS = {
  best: 0,
  topStreak: 0,
  runs: 0,
  sound: true,
  music: null,
  ...LEVELS,
  motion: true,
  introSeen: false,
  wood: 0,
  stone: 0,
  prestige: 0,
  tier: 0,
  built: [],
  recruited: ['lance'],
  hero: 'lance',
  grail: false,
  // From winning the Grail until the first hop of the next quest.
  justWon: false,
  // What could be built when the player last looked, so the village button glows only for news.
  seen: [],
};

function clean(data) {
  const out = { ...DEFAULTS, ...data };
  out.built = Array.isArray(out.built) ? out.built.slice() : [];
  out.recruited = Array.isArray(out.recruited) ? out.recruited.slice() : ['lance'];
  if (!out.recruited.includes('lance')) out.recruited.unshift('lance');
  if (!out.recruited.includes(out.hero)) out.hero = 'lance';
  for (const k of Object.keys(LEVELS)) out[k] = Number.isFinite(out[k]) ? Math.min(1, Math.max(0, out[k])) : LEVELS[k];
  out.grail = out.grail === true;
  out.justWon = out.justWon === true;
  delete out.villageCalls;
  out.seen = Array.isArray(out.seen) ? out.seen.slice() : [];
  for (const k of ['wood', 'stone', 'prestige', 'tier']) out[k] = Math.max(0, Math.floor(Number(out[k]) || 0));
  // Local dev server only: a full purse on every load, for testing. Never in the built game.
  if (import.meta.env?.DEV) for (const k of ['wood', 'stone', 'prestige']) out[k] = Math.max(out[k], 999);
  return out;
}

// Private browsing can throw on any storage access, so every call is guarded.
export function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return clean({});
    return clean(JSON.parse(raw));
  } catch (e) {
    return clean({});
  }
}

export function save(data) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    /* storage unavailable */
  }
}

export function resetProgress(data) {
  const keep = { sound: data.sound, music: data.music, soundLevel: data.soundLevel, musicLevel: data.musicLevel, motion: data.motion, introSeen: data.introSeen };
  Object.assign(data, clean(keep));
  save(data);
  return data;
}

// Music is off for the very first run and on afterwards unless the player chose.
export function musicOn(data) {
  return data.music === null ? data.runs > 0 : data.music;
}
