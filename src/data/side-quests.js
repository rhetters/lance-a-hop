// Side quests: small games of about a minute, with the same press and release as the road.

// Save the Village: burning logs roll down the hill upon three huts, and the hero stops them with thrown
// lances. Measured like the road, in platforms' own units: across the screen, and up the hill from the huts.
export const VILLAGE = {
  huts: [-3.2, 0, 3.2],
  // Where a log meets a hut, where the hero stands, where the logs start, and from where they can be aimed at.
  door: 1.2,
  stand: 5.6,
  top: 34,
  sight: 27,
  logs: 36,
  // Seconds before the first log, and between logs, at the start and at the end.
  wait: 0.3,
  gap: [2.2, 0.85],
  // How fast a log comes down, at the start and at the end.
  pace: [5.5, 10],
  // The longest throw, and the seconds the finger is down for it. Held on, the aim comes back as fast.
  far: 20,
  reach: 1.05,
  // Seconds in the air: always, and as much again for the longest throw.
  flight: [0.12, 0.2],
  // Seconds before the next lance is in hand.
  rearm: 0.18,
  // How near a lance must come down to a log.
  hit: 1.9,
  perfect: 0.75,
  // Gold: a log pays 1, and one more for every second one in a row, up to `most`. A miss or a lost hut
  // starts it over.
  pay: { every: 2, most: 4, perfect: 1, hut: 8 },
};
