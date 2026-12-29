// Side quests: small games of about a minute, with the same press and release as the road.

// In the order they open: one with each rank of the town, and only once the one before it has been played. The town is
// built in one order by everybody, while how soon the stages are reached goes by skill. `best` is where the save keeps the
// most gold from one go.
export const SIDE_QUESTS = {
  brigade: { name: 'Bucket Brigade', best: 'brigadeBest', tier: 1 },
  joust: { name: 'The Joust', best: 'joustBest', tier: 2 },
  // Its id is from when it was the first, and called Save the Village. Saves and the leaderboard know it by that.
  village: { name: 'Save the City', best: 'villageBest', tier: 3 },
  dragon: { name: 'Slay a Dragon', best: 'dragonBest', tier: 4 },
};

// Save the City: burning logs roll down the hill upon three huts, and the hero stops them with thrown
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

// The Joust: down the lists against one rival after another. Holding lowers the lance and gathers force,
// and letting go strikes. Distances in the same units, speeds by the second.
export const JOUST = {
  rivals: 8,
  // Falls until the tourney is over.
  falls: 3,
  // How far off a rival starts, where the ring lies before the hero, and how near is too late.
  start: 32,
  mark: 2.6,
  body: 0.9,
  // How fast the two close on each other, for the first rival and for the last, and the hero's share of it.
  pace: [9.5, 17],
  share: 0.4,
  // From the third on, a rival may spur on when this near.
  spur: { from: 2, odds: 0.55, at: [15, 10], by: 1.4 },
  // Seconds until the lance is down with full force, how long the arm can hold it, and until it gives out.
  couch: 0.75,
  hold: 0.55,
  tire: 0.45,
  // The least force that throws a rival.
  least: 0.65,
  // How far off the ring's middle still throws a rival, does so perfectly, or only grazes the shield.
  hit: 1.35,
  perfect: 0.5,
  graze: 2.1,
  // The first rivals a new player ever meets wait: at `ask` until the lance comes down, and in the ring until
  // it is let go on green.
  lesson: { rivals: 2, ask: 11 },
  // Seconds before the next rival rides, after a pass and after a fall.
  breath: 1.6,
  rise: 2,
  walk: 3.4,
  // Gold: for a rival thrown, and more if perfectly, times how many in a row, up to `most`. The prize is
  // for throwing them all.
  pay: { hit: 2, perfect: 2, most: 5, prize: 15 },
};

// Bucket Brigade: huts catch fire on every side. The hero turns from one burning hut to the next, a press
// chooses the one he is facing, and holding throws the water farther.
export const BRIGADE = {
  huts: [[-2.9, 6.6], [2.9, 7.6], [0.1, 10], [-3, 12.2], [3.1, 13.4]],
  stand: 2.6,
  // Seconds until the last hut catches fire, and between one and the next, at first and at the end.
  seconds: 36,
  wait: 0.8,
  gap: [2.2, 1],
  // From the first spark until the hut is lost.
  burn: [8.5, 6.2],
  // How long the hero looks at each burning hut.
  turn: [0.75, 0.55],
  // The longest throw, and the seconds it takes to stretch that far. Then it comes back again.
  far: 14,
  reach: 1.05,
  // The bucket is not full again until the water has come down, or a second throw would find the fire out.
  flight: 0.32,
  rearm: 0.36,
  // How far off still wets the fire, and how far off puts it out however big it is.
  hit: 1.6,
  perfect: 0.65,
  // What a bucket takes off a fire. A full one is 1.
  douse: 0.5,
  // Gold for each good throw goes up by one after so many in a row, up to `most`.
  pay: { every: 2, most: 5, perfect: 1, hut: 5 },
};

// Slay a Dragon: hop up to one ballista and then to the other, and at last out through the gate to fight it hand to hand.
// All the while it draws breath for a ball of fire, and it has three. Across, up the field, and up from the ground.
export const DRAGON = {
  // What it can take. A third of it goes at each of the three places, and whatever is left over goes on to the next.
  health: 132,
  // Seconds until each ball of fire. When a third is gone, the dragon loses patience and blows at once.
  breath: [19, 19, 22],
  // The way to each place: the platforms with their reach (`r`) and height (`h`). The last of each is where the hero fights from.
  ways: [
    [{ x: 0, d: 0, h: 0.3, r: 1.2 }, { x: -2.1, d: 1.3, h: 0.7, r: 0.95 }, { x: -3.7, d: 2.8, h: 1.2, r: 0.95 }, { x: -2.7, d: 4.9, h: 1.8, r: 0.9 }, { x: -3.9, d: 6.7, h: 2.5, r: 0.9 }, { x: -4, d: 9.6, h: 3.4, r: 1.6 }],
    [{ x: 0, d: 0, h: 0.3, r: 1.2 }, { x: 2.1, d: 1.3, h: 0.7, r: 0.95 }, { x: 3.7, d: 2.8, h: 1.2, r: 0.95 }, { x: 2.7, d: 4.9, h: 1.8, r: 0.9 }, { x: 3.9, d: 6.7, h: 2.5, r: 0.9 }, { x: 4, d: 9.6, h: 3.4, r: 1.6 }],
    [{ x: 0, d: 0, h: 0.3, r: 1.2 }, { x: 0.7, d: 2.7, h: 0.3, r: 0.9 }, { x: -0.5, d: 5.2, h: 0.3, r: 0.9 }, { x: 0, d: 7.7, h: 0.3, r: 0.9 }, { x: 0.3, d: 11.3, h: 0.3, r: 0.95 }, { x: -0.5, d: 13.9, h: 0.3, r: 0.9 }, { x: 0, d: 16.6, h: 0.3, r: 1.3 }],
  ],
  // On the outer side of each way there is room to fall in, before the edge of a narrow screen.
  // How far a platform may stand from there, so that no two goes are the same.
  shift: 0.22,
  // Where it sits, and how high its chest is.
  at: 20,
  chest: 2.4,
  // Seconds a shot takes to get there, and a blow. As much must pass before the next.
  flight: [0.24, 0.24, 0.07],
  again: 0.075,
  // Blows this close together count as a streak.
  steady: 0.5,
  // Seconds: a ball of fire on its way, the leap back down from the tower in good time, the
  // little hop to the right spot behind the ballista, the flight back to the courtyard for
  // whoever is hit, lying there, and what is watched at the end.
  ball: 0.95,
  back: { time: 0.85, high: 2.4 },
  aside: { time: 0.26, high: 0.5 },
  thrown: 1.05,
  dazed: 0.9,
  end: { won: 3, lost: 1.9 },
  // Gold, besides what each landing pays as on the road: one for so much harm, all that the flame has not yet eaten of
  // `flame` when a third is done, in the seconds of `pours`, and for the dragon itself.
  pay: { harm: 5, flame: 50, pours: 0.9, slain: 60 },
};
