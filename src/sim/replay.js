import { JUMP, QUEST, TICK } from '../data/config.js';
import { MOON } from '../data/endless.js';
import { GROWTH } from '../data/heroes.js';
import { createBrigade } from './bucket-brigade.js';
import { createCourse } from './course.js';
import { createDragon } from './dragon.js';
import { createJoust } from './joust.js';
import { chargeForDistance } from './jump.js';
import { createVillageRun } from './save-village.js';
import { createSimulation } from './simulation.js';

// Goes up whenever a change to the rules would make an old run come out differently. The game sends it
// with each run, and the leaderboard turns away runs from other rules. Put both live together.
export const RULES = 8;

// Rides `sim`, which stands at the start of a quest, to where the player had got: how long each hop was held and how
// long the hero stood before it. False if it could not have been so. Leaves what happened in `sim.events`, unless
// `each` takes it after every hop.
export function retell(sim, { party, free, holds, waits }, each = null) {
  sim.setParty(party);
  sim.setFree(free);
  for (const [i, hold] of holds.entries()) {
    // There is another hop, so the player chose to ride on.
    if (sim.mode === 'asking') {
      sim.goOn();
      sim.suspend();
    }
    if (sim.mode !== 'idle') return false;
    sim.waitFor(waits[i]);
    // A tap between two ticks can come out just under nothing, so only this one means that no hop was made.
    if (hold <= -1) {
      if (!sim.giveWay()) return false;
    } else {
      if (sim.timeLeft() <= 0) return false;
      sim.pressStart(-hold);
      sim.pressEnd();
    }
    sim.suspend();
    each?.(i);
  }
  return true;
}

const lesson = (kind) => (kind === 'perfect' ? GROWTH.perfect : GROWTH.landing);

const middle = (list) => list.slice().sort((a, b) => a - b)[list.length >> 1];
// How far a hand was from holding every hop the same share too long or too short, in thousandths of a second: half of the
// hops were closer than this. A few wild ones do not change it. Null for too few hops to say.
const STEADY_HOPS = 40;
function steadiness(offs) {
  if (offs.length < STEADY_HOPS) return null;
  const usual = middle(offs);
  return Math.round(middle(offs.map((off) => Math.abs(off - usual))) * 10_000) / 10;
}

// Each of these tells one kind of ride again from what the player did, so that nothing is ever taken on trust. They give
// null for one that cannot have been, or what came of it, in the words of `addTo` in record.js. `seconds` is the least
// time it can have taken.

// `crew` is who rode, in order, from which hop on, as those waiting may take over on the way.
export function replayQuest({ seed, start, free, holds, waits, crew }) {
  const sim = createSimulation(seed, start);
  const got = { runs: 1, clean: 0, perfects: 0, flags: 0, grails: 0, cleanGrails: 0, loneGrails: 0, xp: {} };
  let now = 0;
  const party = crew[0][1].length;
  const offs = [];
  const told = retell(sim, { party, free, holds, waits }, (i) => {
    while (now + 1 < crew.length && crew[now + 1][0] <= i) now += 1;
    if (!start && !sim.rider && !sim.continued) got.clean = sim.reached;
    sim.drain((e) => {
      if (e.type === 'land' && e.points > 0) {
        const { sx, sz } = sim.hop;
        const { x, z } = sim.gen.get(sim.cur);
        offs.push(holds[i] - chargeForDistance(Math.hypot(x - sx, z - sz)) * JUMP.chargeTime);
        const id = crew[now][1][sim.rider];
        got.xp[id] = (got.xp[id] || 0) + lesson(e.kind);
        if (e.kind === 'perfect') got.perfects += 1;
      }
      if (e.type === 'arch') got.flags += e.amount;
      if (e.type === 'grail') {
        got.grails = 1;
        if (!start && e.flawless) got.cleanGrails = 1;
        if (!start && party === 1) got.loneGrails = 1;
      }
    });
  });
  if (!told) return null;
  // Two ride from the Village on, three from the Town, and only a Kingdom gives a free continue.
  const tier = free ? 4 : party - 1;
  const seconds = holds.reduce((sum, h, i) => sum + Math.max(0, h) + 0.4 + waits[i] * TICK, 0);
  return { ...got, tier, score: sim.score.total, hops: sim.reached, farthest: sim.reached, streak: sim.score.topStreak, gold: sim.score.total, seconds, steady: steadiness(offs) };
}

// Endless Mode, from the Grail's platform on. Its gold and hops are counted apart, as no quest is that long.
export function replayEndless({ seed, free, holds, waits, crew }) {
  const sim = createSimulation(seed);
  sim.reset(seed, QUEST.last, true);
  const got = { perfects: 0, flags: 0, xp: {} };
  const offs = [];
  let now = 0;
  const told = retell(sim, { party: crew[0][1].length, free, holds, waits }, (i) => {
    while (now + 1 < crew.length && crew[now + 1][0] <= i) now += 1;
    sim.drain((e) => {
      if (e.type === 'flag') got.flags += e.amount;
      if (e.type !== 'land' || !(e.points > 0)) return;
      const { sx, sz } = sim.hop;
      const { x, z } = sim.gen.get(sim.cur);
      offs.push(holds[i] - chargeForDistance(Math.hypot(x - sx, z - sz)) * JUMP.chargeTime);
      const id = crew[now][1][sim.rider];
      got.xp[id] = (got.xp[id] || 0) + lesson(e.kind);
      if (e.kind === 'perfect') got.perfects += 1;
    });
  });
  if (!told) return null;
  const seconds = holds.reduce((sum, h, i) => sum + Math.max(0, h) + 0.4 + waits[i] * TICK, 0);
  const { reached } = sim;
  return { ...got, streak: sim.score.topStreak, score: reached, hops: reached, endless: reached, moon: reached >= MOON ? 1 : 0, spaceGold: sim.score.total, spaceHops: reached - QUEST.last, seconds, steady: steadiness(offs) };
}

// A Daily: every hop as the ticks on which it was begun and made, and how long it was held.
export function replayCourse({ id, seed, hero, hops, ticks }) {
  const run = createCourse(id, seed);
  const got = { perfects: 0, xp: { [hero]: 0 } };
  const hear = (e) => {
    if (e.type !== 'land' || !(e.points > 0)) return;
    got.xp[hero] += lesson(e.kind);
    if (e.kind === 'perfect') got.perfects += 1;
  };
  let next = 0;
  while (run.ticks < ticks && !run.over) {
    if (next < hops.length && hops[next][0] === run.ticks && !run.press()) return null;
    if (next < hops.length && hops[next][1] === run.ticks) {
      if (!run.leap(hops[next][2])) return null;
      next += 1;
    }
    run.step();
    run.drain(hear);
  }
  if (next < hops.length) return null;
  return { ...got, score: run.gold, hops: run.reached, streak: run.score.topStreak, course: run.finished ? id : null, seconds: run.ticks * TICK };
}

// A side quest: every press, release and drop of the finger, and the tick it came on.
const SIDES = { village: createVillageRun, joust: createJoust, brigade: createBrigade, dragon: createDragon };
export function replaySide({ id, seed, taught, touches, ticks }) {
  const run = SIDES[id](seed, taught);
  let next = 0;
  let over = false;
  for (let t = 0; t <= ticks && !over; t++) {
    for (; next < touches.length && touches[next][0] === t; next++) run[touches[next][1]]();
    if (t < ticks) run.step();
    run.drain((e) => {
      over ||= e.type === 'over';
    });
  }
  return { [id]: run.gold, slain: run.slain ? 1 : 0, seconds: ticks * TICK };
}
