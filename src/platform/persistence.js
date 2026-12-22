const KEY = 'lance-a-hop.v1';

const DEFAULTS = {
  best: 0,
  topStreak: 0,
  runs: 0,
  sound: true,
  music: null,
  introSeen: false,
};

// Private browsing can throw on any storage access, so every call is guarded.
export function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch (e) {
    return { ...DEFAULTS };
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
  data.best = 0;
  data.topStreak = 0;
  data.runs = 0;
  save(data);
  return data;
}

// Music is off for the very first run and on afterwards unless the player chose.
export function musicOn(data) {
  return data.music === null ? data.runs > 0 : data.music;
}
