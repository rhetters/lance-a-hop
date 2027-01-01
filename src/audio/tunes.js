// The owner's songs: how loud each plays, so that all sit level, and the key each is in, so that
// the game's own coins and trumpets agree with it.
export const TUNES = {
  'music-menu': { level: 0.85, root: 60, minor: true },
  'music-people': { level: 0.57, root: 60, minor: true },
  'music-camelot': { level: 0.5, root: 62, minor: false },
  'music-sidequests': { level: 0.45, root: 67, minor: true },
  'music-results': { level: 1.4, root: 65, minor: true },
  'music-stage-01-03': { level: 1.5, root: 67, minor: true },
  'music-stage-04-06': { level: 4.6, root: 57, minor: false },
  'music-stage-07': { level: 4.3, root: 66, minor: true },
  'music-stage-08': { level: 2.4, root: 62, minor: true },
  'music-stage-09-10': { level: 1.6, root: 63, minor: true },
  'music-stage-11': { level: 0.68, root: 67, minor: false },
  'music-moon': { level: 0.87, root: 59, minor: false },
  'music-grail': { level: 0.8, root: 63, minor: false },
};

const stageName = (n) => `music-stage-${String(n).padStart(2, '0')}`;

// Which file answers to each name. `music-stage-01-03` plays for stages 1, 2 and 3 without a break.
export function songNames(files) {
  const names = new Map();
  for (const file of files) {
    const span = /^music-stage-(\d+)-(\d+)$/.exec(file);
    if (!span) {
      names.set(file, file);
      continue;
    }
    for (let i = Number(span[1]); i <= Number(span[2]); i++) {
      const one = stageName(i);
      // A file for that stage alone comes first.
      if (!files.includes(one)) names.set(one, file);
    }
  }
  return names;
}

// Perfect landings in a row at the Daily: one trumpet, then two, up to five, and five from there on.
export function streakChord(streak, minor) {
  const third = minor ? 3 : 4;
  return [0, third, 7, 12, 12 + third].slice(0, Math.max(0, Math.min(5, streak)));
}
