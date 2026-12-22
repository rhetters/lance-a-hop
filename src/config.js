// Central tuning knobs. Everything gameplay-feel related lives here.
export const CFG = {
  platformTop: 1.0,            // world-space height of every platform's top face
  charge: {
    maxTime: 1.2,              // seconds of holding before the charge caps
    speed: 4.4,                // world units of jump distance per second held
  },
  jump: {
    duration: 0.48,            // seconds airborne (constant, like the genre standard)
    baseHeight: 1.05,
    heightPerUnit: 0.16,
  },
  gen: {
    minGap: 0.75,              // edge-to-edge gap between neighbouring platforms
    maxGap: 2.3,
    minHalf: 0.55,             // half-width (box) or radius (cylinder)
    maxHalf: 0.95,
    archHalf: 1.0,
    archEvery: [7, 11],        // a royal arch appears every N platforms
    pickupChance: 0.4,
    safeStart: 2,              // no pickups / arches on the first platforms
  },
  landing: {
    forgiveness: 0.06,         // extra slack on platform edges
    perfectRadius: 0.2,        // max distance from centre for a "perfect"
  },
  worldEvery: 12,              // platforms per world before the palette shifts
  squish: {
    charge: 0.1,               // platform compresses by up to 10% while charging
    land: 0.05,                // landing bounce amplitude
  },
};
