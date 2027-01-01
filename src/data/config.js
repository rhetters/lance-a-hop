// Every number that shapes how the game feels. JUMP, GEN and SCORE are the feel of the jumping: they
// were tuned by hand and are not changed without the owner asking. See docs/game-design.md.

export const TICK = 1 / 60;

export const JUMP = {
  R0: 1.0,
  chargeTime: 0.85,
  Dmin: 0.7,
  Dmax: 4.6,
  flightBase: 0.36,
  flightPerCharge: 0.24,
  apexBase: 0.8,
  apexPerCharge: 1.0,
  perfectRadius: 0.2,
  edgeForgiveness: 0.06,
  edgeForgivenessRally: 0.14,
  landingLockout: 0.08,
  launchStretchTime: 0.09,
};

export const GEN = {
  rMin: 0.55,
  rMax: 1.15,
  shrinkPerPlatform: 0.005,
  jitterMin: 0.88,
  jitterMax: 1.12,
  // Gaps are generated rim to rim, then converted to centre to centre.
  // (Centre to centre made the wide early platforms overlap.)
  edgeGapMin: 0.8,
  edgeGapMaxBase: 1.3,
  edgeGapGrowth: 0.02,
  centreGapCap: 4.6 - 0.4,
  axisSwitchP: 0.55,
  maxSameAxis: 3,
  softEntryCount: 3,
  softEntryRadius: 1.15,
  softEntryEdgeMin: 0.85,
  softEntryEdgeMax: 1.1,
  breatherEvery: [7, 11],
  breatherRadius: [1.15, 1.3],
  breatherEdge: [0.6, 0.85],
  longSpanEvery: [13, 19],
  longSpanFrac: [0.85, 0.92],
  longSpanTargetScale: 1.3,
  longSpanTargetMax: 1.2,
  gateRadius: 1.2,
  plateauIndex: 160,
  ahead: 8,
  behind: 4,
  // The reference only shows the next couple of platforms. Generation still runs 8 ahead.
  visibleAhead: 2,
  revealTime: 0.24,
};

export const WORLD = {
  platformsPerWorld: 40,
  count: 10,
  crossFadePlatforms: 6,
};

// The Holy Grail waits on the last platform of the last world. Reaching it ends the run.
export const QUEST = {
  last: WORLD.platformsPerWorld * WORLD.count - 1,
  points: 1000,
  // What all the gold of the quest is multiplied by when nobody fell on the way.
  flawless: 1.5,
};

export const RALLY = {
  trigger: 5,
  length: 8,
};

export const SCORE = {
  normal: 1,
  perfectStep: 2,
  rallyMultiplier: 2,
};

// What the platforms of four later stages do while the hero stands on them (`twist` in worlds.js). Seconds and
// world units. See docs/game-design.md.
export const TWIST = {
  // How many platforms at the start of a stage behave as always.
  calm: 3,
  // The Marsh: every platform goes down under the hero.
  sink: { time: 4, depth: 1.2 },
  // The Mountain: so many are thin ice, which cracks and then breaks.
  ice: { odds: 0.5, time: 2.2 },
  // Cinder Keep: the road crumbles from behind. Each platform won gains some time, up to the most.
  crumble: { most: 5, gain: 1.4 },
  // The Heavens: clouds drift to and fro while the hero waits. `spare` is kept from the longest hop.
  drift: { far: 0.4, least: 0.15, time: 4, spare: 0.3 },
};

export const LIFECYCLE = {
  // How long the hero lies there before the results come up.
  fallRest: 0.64,
  // And how long the river takes to close over one.
  sinkRest: 1.6,
};

// What is told on the road itself; how to hop is in tutorial.js. How far a finger may stray before it is told, once
// ever, that there is no need, and for how long in milliseconds.
export const LESSON = {
  stray: 26,
  told: 5000,
  // Up to which platform of a stage its own ways are told of.
  twist: 8,
};

// Roads for quests, from the leaderboard's server (`src/roads.js`): how many the phone keeps, how few make it ask for more,
// how long it keeps one, and how long the server takes a quest on one, in milliseconds.
export const ROADS = {
  most: 12,
  few: 4,
  keep: 25 * 24 * 3600 * 1000,
  good: 30 * 24 * 3600 * 1000,
};

// How the next of the party hops in after a fall: from how far behind, how long it takes, how high.
export const RELAY = {
  distance: 3,
  time: 0.52,
  apex: 1.7,
};

// Riding on after the whole party has fallen: what each time costs, out of the gold of that quest, and
// so how many times at most. The Kingdom and the Round Table make them free, first one first; they do
// not add more. Chosen by simulating thousands of quests; see docs/game-design.md.
export const CONTINUE = {
  prices: [250, 750],
};

// A missed hop. Lengths are in world units and times in seconds.
export const FALL = {
  dive: 0.26,
  hang: 0.34,
  topple: 0.3,
  // How far short of a platform still catches its edge, and how the hero hangs there.
  reach: 0.62,
  chest: 0.36,
  dangle: 0.5,
  // Room to lie down in.
  length: 1.35,
  girth: 0.46,
  // Where there is no ground: how long the way down is, and the speed it settles to.
  plunge: 1.9,
  speed: 6.5,
  // How far down the screen the fall runs in open air, measured along the ground.
  reachAir: 12,
  // A hop has to come down this far inside a hole to go in; nearer the rim there is still ground.
  rim: 0.35,
  // How far from the middle of a platform the floor has fallen in.
  chasm: 2.7,
};

// When the bubbles come up from a hero in the river, in seconds after the splash.
export const BUBBLES = [0.5, 0.9, 1.32];

export const CAMERA = {
  yawDeg: 45,
  pitchDeg: 35,
  // Calibrated from the reference screenshots: about 4.7 platform diameters fit across
  // a portrait phone, so the view is sized by width rather than by a fixed height.
  viewWidth: 9.6,
  minViewHeight: 12,
  distance: 40,
  followFraction: 0.4,
  releaseBias: 0.75,
  responseTime: 0.25,
};

export const POSE = {
  chargeSquashY: 0.68,
  chargeStretchXZ: 1.12,
  launchStretchY: 1.18,
  landSquashY: 0.8,
  landSquashTime: 0.07,
  perfectSquashY: 0.74,
  perfectSquashTime: 0.05,
};

export const KNIGHT_SCALE = 1.3;

export const SCENE = {
  // Platforms are tall columns standing in the hazard surface, as in the reference.
  hazardY: -1.35,
};

// Trumpeters: one stands by an ordinary platform where the road runs straight. Landing there pays Prestige.
// They are chosen from their own random stream so layout never shifts.
export const ROYAL = {
  every: [9, 14],
  minIndex: 5,
  prestige: 1,
  perfectBonus: 1,
};

// Material bundles resting on platform tops, collected by landing on that platform.
export const PICKUP = {
  chance: 0.34,
  minIndex: 3,
  rimOffset: 0.52,
  scale: 1.3,
};

// The platform under the hero gives a little as the hero braces, and rings after a landing.
export const SQUISH = {
  chargeDepth: 0.07,
  stiffness: 380,
  damping: 15,
  landImpulse: 1.5,
  perfectImpulse: 2.0,
  bulge: 0.3,
  // The stars of Endless Mode give way more, and bulge more as they do. Only for show, like all of this.
  star: 1.8,
  starBulge: 2.4,
};
