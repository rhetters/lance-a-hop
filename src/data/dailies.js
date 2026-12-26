// The Daily: a short course for one hero, the same for everyone, that gives way to the next after `days` days.
export const DAILY = {
  // Midnight UTC at the start of this day the first course opened.
  first: Date.UTC(2026, 11, 25),
  days: 3,
  // How many platforms a course has after the one the hero starts on.
  last: 40,
  // Points for reaching the end. There is no gold in it.
  prize: 50,
};

// In the order they take turns. `line` is what the panel says before setting out.
export const COURSES = [
  { id: 'tower', name: 'The Tower', line: 'Reach the top of the tower. One fall ends the try.', world: 3 },
  { id: 'logs', name: 'Log Run', line: 'The logs drift past. Once you hold, your hero stays with one log.', world: 1 },
  { id: 'lantern', name: 'Lantern Path', line: 'The lanterns go out. Remember where the path goes. Time left at the end adds a few points.', world: 4 },
  { id: 'targets', name: 'The Targets', line: 'Each target is smaller than the last. Aim for the gold.', world: 2 },
  { id: 'bell', name: 'Beat the Bell', line: 'Reach the end before the bell rings. Perfect landings make your jump charge faster, until you miss one. A fall only costs time.', world: 0 },
];

// Radii go from the first number to the second along the course, and so do the gaps between one rim and the next.
export const COURSE = {
  tower: { r: [0.95, 0.6], gap: [0.9, 2.1], rise: 0.6 },
  // Logs: how far apart the lanes are, how fast they drift, how far from one log to the next in a lane, and half the
  // length and the depth of a log. A landing is perfect within `perfect` of the depth and `middle` of the length.
  // `ahead` is how long a hop is likely to take: for which log the hero makes before it is known how far they will jump.
  logs: { gap: [1.9, 3.2], pace: [0.7, 1.9], every: 5.2, long: 1.3, r: 0.55, middle: 0.6, perfect: 0.35, ahead: { brace: 0.4, land: 0.85 } },
  // Seconds of light and of dark, at the first platform and at the last. Whoever does not wait for the light at every
  // hop gets there within `time`, and has `spare` more for each second under it: a little, next to the landings.
  lantern: { r: [0.95, 0.65], gap: [0.8, 1.8], on: [1.4, 0.6], off: [1.2, 2.2], time: 100, spare: 1 },
  targets: { r: [1.05, 0.42], gap: [0.8, 2] },
  // Seconds until the bell, and points for each one left over. Every perfect landing in a row makes the hero brace
  // this much faster, up to `most` times as fast. With `again` whoever falls gets up and goes on.
  bell: { r: [0.95, 0.65], gap: [0.8, 1.9], time: 55, spare: 2, quicker: 0.05, most: 2, again: true },
  // A race among friends, as in race.js: on hobby horses down a tournament track, from carrot to carrot. Nobody
  // falls. Whoever comes down beside a carrot stumbles for `stumble` seconds and has lost their speed. The carrots lie
  // within `lane` of the middle, and no horse gets further from it than `wall`. From one to the next it is near, middling
  // or far, one of `gaps`. `row` is how many go the same way before it turns by at least `turn`, and `lean` the most that
  // a hop goes to the side, as a share of it.
  race: { lane: 2.1, wall: 2.8, r: [0.9, 0.68], gaps: [[0.2, 0.6], [0.7, 1.4], [1.6, 2.6]], row: [1, 4], turn: 0.35, lean: 0.9, quicker: 0.05, most: 2, stumble: 0.8 },
};
