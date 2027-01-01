// The top rides, told again hop by hop, and which of them look odd.
import { JUMP, QUEST, TICK } from '../../src/data/config.js';
import { GROWTH } from '../../src/data/heroes.js';
import { createCourse, courseOf, seedOf } from '../../src/sim/course.js';
import { chargeForDistance } from '../../src/sim/jump.js';
import { RULES, replayCourse, replayEndless, replayQuest, retell } from '../../src/sim/replay.js';
import { createSimulation } from '../../src/sim/simulation.js';

// Each landing teaches the hero who made it, a perfect one more, so the lessons tell how many landings there were.
const landingsOf = (perfects, xp) => perfects + (Object.values(xp).reduce((sum, n) => sum + n, 0) - perfects * GROWTH.perfect) / GROWTH.landing;

// What came of a ride, in short: as in `looks`.
export function sumUp(span, ride) {
  const told = span === 'daily' ? replayCourse({ ...ride, id: courseOf(ride.turn).id, seed: seedOf(ride.turn) }) : span === 'endless' ? replayEndless(ride) : replayQuest(ride);
  return told && { landings: landingsOf(told.perfects, told.xp), perfects: told.perfects, steady: told.steady ?? null };
}

// One line to a hop: where from, how long the hero stood and the hold was, what came of it. `off` is how much too long or too short the hold was.
export function stepsOf(span, ride) {
  return span === 'daily' ? courseSteps(ride) : questSteps(span, ride);
}

function questSteps(span, { seed, start = 0, free, holds, waits, crew }) {
  const sim = createSimulation(seed, start);
  if (span === 'endless') sim.reset(seed, QUEST.last, true);
  const steps = [];
  let from = sim.cur;
  const told = retell(sim, { party: crew[0][1].length, free, holds, waits }, (i) => {
    const step = { from, wait: waits[i] * TICK, hold: holds[i], what: 'fell', off: null, gold: 0 };
    sim.drain((e) => {
      if (e.type !== 'land') return;
      Object.assign(step, { what: e.points > 0 ? e.kind : 'same', gold: e.points });
      if (!(e.points > 0)) return;
      const { sx, sz } = sim.hop;
      const { x, z } = sim.gen.get(sim.cur);
      step.off = holds[i] - chargeForDistance(Math.hypot(x - sx, z - sz)) * JUMP.chargeTime;
    });
    steps.push(step);
    from = sim.cur;
  });
  return told ? steps : null;
}

// The places of a course move, so there is no one right hold to measure by.
function courseSteps({ turn, hops, ticks }) {
  const run = createCourse(courseOf(turn).id, seedOf(turn));
  const steps = [];
  let next = 0;
  while (run.ticks < ticks && !run.over) {
    if (next < hops.length && hops[next][0] === run.ticks) run.press();
    if (next < hops.length && hops[next][1] === run.ticks) {
      const [press, , hold] = hops[next];
      steps.push({ from: run.cur, wait: (press - (hops[next - 1]?.[1] ?? 0)) * TICK, hold, what: 'fell', off: null, gold: 0 });
      run.leap(hold);
      next += 1;
    }
    run.step();
    run.drain((e) => {
      if (e.type === 'land' && steps.length) Object.assign(steps.at(-1), { what: e.points > 0 ? e.kind : 'same', gold: e.points });
    });
  }
  return steps;
}

// Fewer landings than these say nothing of a ride, and nothing of what is usual for a player.
const ENOUGH = 40;
const USUAL = 200;
// Far above the player's own usual: by this much, and by more than luck gives in a ride of that length.
const ABOVE = 0.2;
const LUCK = 4;
// The best players there were when this was set land about half of their hops perfectly; a program made to help gave 72%.
const ANYONE = 0.65;
// Nobody is known to have a hand under about 13, and below 5 the server keeps the ride off the board by itself.
const STEADY = 10;

// The player's share of perfect landings in all their other rides. Null while there are too few.
export function usualOf(tally, look) {
  const landings = landingsOf(tally.perfects, tally.xp) - look.landings;
  return landings >= USUAL ? Math.max(0, tally.perfects - look.perfects) / landings : null;
}

// Why a ride looks odd, in words. Empty for most.
export function oddOf({ landings, perfects, steady }, usual) {
  const odd = [];
  if (landings === null) return odd;
  const share = landings ? perfects / landings : 0;
  const pc = (n) => `${Math.round(n * 100)}%`;
  if (landings >= ENOUGH) {
    const luck = usual === null ? 0 : Math.sqrt(Math.max(0.01, usual * (1 - usual)) / landings);
    if (usual !== null && share - usual >= ABOVE && share - usual >= LUCK * luck) odd.push(`${pc(share)} perfect, but usually ${pc(usual)}`);
    else if (share >= ANYONE) odd.push(`${pc(share)} perfect, more than the best players`);
  }
  if (steady !== null && steady < STEADY) odd.push(`a very steady hand (${steady})`);
  return odd;
}

// Tells one more top ride again, the newest first. It is noted before it is tried, so that one too long for the time there is cannot come up
// again and again. Then drops the notes on rides that have left the top.
export async function lookOn(ask) {
  const [next] = await ask('SELECT j.rowid AS n, j.at AS at, j.span AS span, j.ride AS ride FROM jumps j LEFT JOIN looks l ON l.n = j.rowid AND l.at = j.at WHERE l.n IS NULL AND j.rules = ? ORDER BY j.at DESC LIMIT 1', RULES);
  if (!next) return;
  await ask('DELETE FROM looks WHERE NOT EXISTS (SELECT 1 FROM jumps j WHERE j.rowid = looks.n AND j.at = looks.at)');
  await ask('INSERT INTO looks (n, at) VALUES (?, ?)', next.n, next.at);
  const told = sumUp(next.span, JSON.parse(next.ride));
  if (told) await ask('UPDATE looks SET landings = ?, perfects = ?, steady = ? WHERE n = ? AND at = ?', told.landings, told.perfects, told.steady, next.n, next.at);
}

// Everything on the boards now, with what came of telling it again. The jumps themselves are left out, as they are long.
export async function topRides(ask) {
  const rows = await ask(`SELECT j.rowid AS n, j.at AS at, j.id AS id, j.span AS span, j.turn AS turn, j.score AS score, j.rules AS rules, r.name AS name, r.tally AS tally, l.n IS NOT NULL AS seen,
    l.landings AS landings, l.perfects AS perfects, l.steady AS steady FROM jumps j JOIN riders r ON r.id = j.id LEFT JOIN looks l ON l.n = j.rowid AND l.at = j.at ORDER BY j.span, j.score DESC`);
  return rows.map(({ id, tally, name, ...row }) => {
    const usual = row.landings === null ? null : usualOf(JSON.parse(tally), row);
    return { ...row, name: JSON.parse(name), usual, odd: oddOf(row, usual), same: `${id}.${row.at}` };
  });
}

// One of them, by its line in `jumps`, which is another as soon as the player rides better.
export async function oneRide(ask, n, at) {
  const [row] = await ask('SELECT j.*, r.name AS name FROM jumps j JOIN riders r ON r.id = j.id WHERE j.rowid = ? AND j.at = ?', n, at);
  return row ? { ...row, n, name: JSON.parse(row.name), ride: JSON.parse(row.ride) } : null;
}

// Takes the score off, from every board that this same ride is on. The player keeps name, level and friends, and can ride again. The one
// before it is not known any more.
export async function takeOff(ask, { id, at, turn, span, score }) {
  const both = await ask('SELECT span, turn FROM jumps WHERE id = ? AND at = ? AND score = ?', id, at, score);
  for (const it of both) {
    if (it.span === 'all') await ask('UPDATE riders SET best = 0, hops = 0, party = NULL, steady = NULL WHERE id = ? AND best = ?', id, score);
    if (it.span === 'week') await ask('UPDATE riders SET week_best = 0, week_hops = 0, week_party = NULL WHERE id = ? AND week = ? AND week_best = ?', id, it.turn, score);
    if (it.span === 'endless') await ask('UPDATE riders SET endless = 0, endless_party = NULL WHERE id = ? AND endless = ?', id, score);
  }
  if (span === 'daily') await ask('DELETE FROM dailies WHERE turn = ? AND id = ? AND score = ?', turn, id, score);
  await ask('DELETE FROM jumps WHERE id = ? AND at = ? AND score = ?', id, at, score);
}
