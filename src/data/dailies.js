// The Daily: a short course for one hero, the same for everyone, that gives way to the next after `days` days.
export const DAILY = {
  // The player's own level at which it opens.
  level: 10,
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
  { id: 'targets', name: 'The Targets', line: 'Hold to aim farther, and let go to throw. Be quick to 100 points. The far targets are worth the most.', world: 2 },
  { id: 'race', name: 'Horse Race', line: 'Eat every carrot. Each good landing makes your horse faster, and there is no top speed.', world: 0 },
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
  // On hobby horses down a tournament track, from carrot to carrot. The carrots lie within `lane` of the middle, and no
  // horse gets further from it than `wall`. From one to the next it is near, middling or far, one of `gaps`. `row` is how
  // many go the same way before it turns by at least `turn`, and `lean` the most that a hop goes to the side, as a share of it.
  // A perfect landing adds `faster` to the speed and any other on a carrot `fast`, with no end to it. Nobody falls: whoever
  // comes down beside a carrot stumbles for `stumble` seconds, and keeps the share `keep` of the speed they had won.
  race: { lane: 2.1, wall: 2.8, r: [0.9, 0.68], gaps: [[0.2, 0.6], [0.7, 1.4], [1.6, 2.6]], row: [1, 4], turn: 0.35, lean: 0.9, faster: 0.15, fast: 0.05, stumble: 0.45, keep: 0.7, time: 60, spare: 3 },
};

// The Targets, across the screen and up the field. The hero stands at `stand`, in a race each friend in one of `lanes`.
export const RANGE = {
  goal: 100,
  stand: 2,
  lanes: [-0.9, 0.9, -2.7, 2.7],
  // How far to either side a target slides, rim included.
  wide: 4.5,
  // Each track: how far up the aim must go for the middle of its target, how large the painted rings are and how fast it
  // slides, and points for the gold, the red and the rest. No board hides the rings of the one behind it.
  tracks: [
    { d: 8, r: 1.05, pace: 2.4, worth: [4, 3, 2] },
    { d: 12.5, r: 0.88, pace: 2.6, worth: [6, 4, 3] },
    { d: 16.25, r: 0.72, pace: 2.9, worth: [9, 6, 4] },
    { d: 19.3, r: 0.58, pace: 3.2, worth: [12, 8, 5] },
  ],
  // Where the gold and the red end on the painted board, as a share of the rings.
  rings: [0.33, 0.55, 1],
  // How much of a way up the field is seen on the screen: the sine of the camera's pitch. The boards stand upright, so a
  // throw counts where it is seen to strike.
  slack: 0.574,
  // The longest throw, and the seconds the aim takes to get there. Held on, it comes back as fast.
  far: 19,
  reach: 1.4,
  // Seconds in the air: always, and as much more for the longest throw. Then seconds until the next weapon is in hand.
  flight: [0.1, 0.22],
  rearm: 0.22,
  // Seconds until the bell in the Daily, and points for each one left over.
  time: 120,
  spare: 1,
};
