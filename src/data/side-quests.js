// Side quests: small games of about a minute, with the same press and release as the road.

// Save the Village: burning logs roll down the hill upon three huts, and the hero stops them with thrown
// lances. The hill is measured from the huts (0) to its top (1), and across from -1 to 1.
export const VILLAGE = {
  huts: [-0.64, 0, 0.64],
  // Where the hero stands, before the huts.
  stand: 0.15,
  logs: 24,
  // Seconds before the first log, and between logs, at the start and at the end.
  wait: 1.2,
  gap: [2.7, 1.45],
  // How much of the hill a log comes down in a second, at the start and at the end.
  pace: [0.17, 0.29],
  // Seconds for the throw to reach the top of the hill while the finger is down.
  reach: 1.05,
  // Seconds in the air: always, and as much again for the whole hill.
  flight: [0.12, 0.2],
  // Seconds before the next lance is in hand.
  rearm: 0.18,
  // How near a lance must come down to a log.
  hit: 0.1,
  perfect: 0.045,
  pay: { hit: 1, perfect: 2, hut: 8 },
};
