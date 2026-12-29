// The rules of Slay a Dragon. No screen and no sound. The leaderboard tells it again, so deploy the server after a change.
import { CAMERA, FALL, JUMP, LIFECYCLE, SCENE, TICK } from '../data/config.js';
import { DRAGON } from '../data/side-quests.js';
import { arcHeight, chargeFromHold, hopFromCharge, resolveLanding } from './jump.js';
import { mulberry32 } from './rng.js';
import { applyLanding, breakStreak, createScore } from './scoring.js';
import { fallAt, planFall } from './tumble.js';

const THIRDS = DRAGON.ways.length;
// Ticks from one handful of the flame's gold to the next.
const HANDFUL = 3;

// Falls are worked out in the world of the road, which lies across this field at half a right angle. There and back
// again are the same.
const turned = ({ x, z }) => ({ x: (x + z) * Math.SQRT1_2, z: (x - z) * Math.SQRT1_2 });
// The towers and what is past the sides of the screen are not to be fallen into, nor the wall to either side of the gate for
// as long as it is seen.
const SIDE = 5.45;
// How far from where a hop ends anybody can come to lie, with room to spare.
const REACH = 5;
// How far up the field the wall begins to fade.
export const GATE = 5.9;
const ASIDE = [-1, 1].flatMap((s) => Array.from({ length: 13 }, (_, z) => [s * 7.9, z, 2]));
const solid = (list) => list.map(([x, z, r]) => ({ ...turned({ x, z }), r }));
const SOLID = solid([[-4, 9.6, 1.95], [4, 9.6, 1.95], ...ASIDE]);
const WALL = solid([[-1.65, 9, 0.6], [1.65, 9, 0.6], [-1.65, 10.2, 0.6], [1.65, 10.2, 0.6]]);

// The ground that the taller platforms hide from the eye: nobody should lie there.
const HIDES = 1 / Math.tan((CAMERA.pitchDeg * Math.PI) / 180);
function hidden(list) {
  const out = [];
  for (const { x, z, h, r } of list) for (let far = 0.5; far < h * HIDES; far += 0.5) out.push({ ...turned({ x, z: z + far }), r: r * 0.85 });
  return out;
}

// How high the hero is in a fall from a platform of height `h`, where the road has all of one height.
function heightOf(y, h) {
  const hung = -FALL.dangle - 0.1;
  const low = h + hung * Math.min(1, h / -SCENE.hazardY);
  return y >= hung ? h + (y / hung) * (low - h) : low * (1 - (y - hung) / (SCENE.hazardY - hung));
}

// The first and the last platform of a way stay where the castle has them.
function layWay(way, rng) {
  const off = () => rng.range(-DRAGON.shift, DRAGON.shift);
  return way.map((p, index) => {
    const loose = index > 0 && index < way.length - 1;
    // `z` is how far up the field, in the words of jump.js.
    return { index, x: p.x + (loose ? off() : 0), z: p.d + (loose ? off() : 0), h: p.h, r: p.r };
  });
}

export function createDragon(seed) {
  const rng = mulberry32(seed);
  const ways = DRAGON.ways.map((way) => layWay(way, rng));
  const run = {
    mode: 'playing',
    gold: 0,
    // Landings and their streak, paid as on the road.
    score: createScore(),
    // Blows one right after another.
    combo: 0,
    health: DRAGON.health,
    slain: false,
    // Which of the three places it is, and the platforms on the way there.
    part: 0,
    ways,
    cur: 0,
    // What the hero does: idle, charging, flying, landing, settling behind the ballista, falling, leaving the tower in good
    // time, thrown, won or burnt.
    move: 'idle',
    moveTime: 0,
    pos: { x: 0, y: ways[0][0].h, z: 0 },
    prev: { x: 0, y: ways[0][0].h, z: 0 },
    facing: { x: 0, z: 1 },
    hop: { sx: 0, sy: 0, sz: 0, dx: 0, dz: 1, D: 0, T: 1, H: 0, ey: 0, t: 0 },
    charge: 0,
    // Seconds the dragon has drawn breath.
    drawn: 0,
    // The ball of fire on its way: seconds, or null.
    ball: null,
    // Balls it has left.
    balls: THIRDS,
    // Shots on their way.
    shots: [],
    // Gold on its way out of the flame's bar.
    pours: 0,
    fall: null,
    // Came down in the ballista, and is not where they shoot from yet.
    askew: false,
  };
  let events = [];
  let held = 0;
  let since = 9;
  let end = 0;
  let handful = 0;
  let wait = 0;
  const emit = (type, data) => events.push({ type, ...data });

  run.drain = (fn) => {
    const all = events;
    events = [];
    all.forEach(fn);
  };

  const list = () => run.ways[run.part];
  const last = () => list().length - 1;
  const atBow = (i) => run.part < THIRDS - 1 && i === last();
  // Whether the hero is where they fight from.
  run.posted = () => run.cur === last() && !run.askew && run.mode === 'playing' && ['idle', 'charging', 'landing'].includes(run.move);
  // How far the breath is drawn, from 0 to 1.
  run.flame = () => Math.min(1, run.drawn / DRAGON.breath[run.part]);
  const drawing = () => run.mode === 'playing' && run.ball === null && !['leaving', 'thrown'].includes(run.move);
  const spare = () => Math.round(DRAGON.pay.flame * (1 - run.flame()));
  // What its bar shows: the flame, and the gold that it has not eaten yet.
  run.bar = () => {
    if (run.pours) return { flame: run.flame(), gold: run.pours };
    return drawing() ? { flame: run.flame(), gold: spare() } : { flame: 0, gold: 0 };
  };
  Object.defineProperty(run, 'streak', { get: () => run.score.streak });

  // Lies on the ground, so that the finger is to be let go.
  Object.defineProperty(run, 'down', { get: () => ['falling', 'leaving', 'thrown', 'burnt', 'won'].includes(run.move) });

  function setMove(move) {
    run.move = move;
    run.moveTime = 0;
  }

  function face(x, z) {
    const long = Math.hypot(x - run.pos.x, z - run.pos.z) || 1;
    run.facing.x = (x - run.pos.x) / long;
    run.facing.z = (z - run.pos.z) / long;
  }

  function lookOn() {
    if (run.cur === last()) return face(0, DRAGON.at);
    const next = list()[run.cur + 1];
    return face(next.x, next.z);
  }

  function stand(i) {
    run.cur = i;
    const p = list()[i];
    Object.assign(run.pos, { x: p.x, y: p.h, z: p.z });
    Object.assign(run.prev, run.pos);
    lookOn();
  }

  function shoot() {
    if (since < DRAGON.again || run.ball !== null) return false;
    run.combo = since <= DRAGON.steady ? run.combo + 1 : 1;
    since = 0;
    run.shots.push({ left: DRAGON.flight[run.part], whole: DRAGON.flight[run.part] });
    emit('shot', { part: run.part, combo: run.combo });
    return true;
  }

  run.press = function press() {
    if (run.mode !== 'playing') return false;
    if (run.posted()) {
      shoot();
      // A blow is done at once, and there is nothing to hold.
      return false;
    }
    if (run.move !== 'idle') return false;
    held = 0;
    run.charge = 0;
    setMove('charging');
    return true;
  };

  run.release = function release() {
    if (run.move !== 'charging') return false;
    run.charge = chargeFromHold(held);
    const { distance, flightTime: T, apex: H } = hopFromCharge(run.charge);
    const next = list()[run.cur + 1];
    lookOn();
    // Nobody hops over the battlements, nor into the dragon, nor past the side of the screen.
    const right = Math.hypot(next.x - run.pos.x, next.z - run.pos.z);
    const most = next.index === last()
      ? right + next.r * 0.6
      : (SIDE - run.pos.x * Math.sign(run.facing.x)) / Math.max(1e-6, Math.abs(run.facing.x));
    let D = Math.min(distance, most);
    // One that will be perfect at a ballista ends on the very spot.
    const end = resolveLanding(run.pos.x + run.facing.x * D, run.pos.z + run.facing.z * D, [next], run.cur, JUMP.edgeForgiveness);
    if (atBow(next.index) && end.kind === 'perfect') D = right;
    Object.assign(run.hop, { sx: run.pos.x, sy: run.pos.y, sz: run.pos.z, dx: run.facing.x, dz: run.facing.z, D, T, H, ey: next.h, t: 0 });
    setMove('flying');
    emit('release', { charge: run.charge });
    return true;
  };

  run.cancel = function cancel() {
    if (run.move !== 'charging') return;
    run.charge = 0;
    setMove('idle');
  };

  function land() {
    const { sx, sz, dx, dz, D } = run.hop;
    const at = { x: sx + dx * D, z: sz + dz * D };
    run.charge = 0;
    const { kind, platform } = resolveLanding(at.x, at.z, list().slice(run.cur, run.cur + 3), run.cur, JUMP.edgeForgiveness);
    if (kind === 'fall') return tumble(at, platform);
    run.cur = platform.index;
    Object.assign(run.pos, at, { y: platform.h });
    setMove('landing');
    lookOn();
    const posted = run.cur === last();
    if (posted) {
      run.combo = 0;
      since = 9;
    }
    run.askew = atBow(run.cur) && kind !== 'perfect';
    return reward(kind, { posted });
  }

  function reward(kind, more) {
    const { points, rallyStarted } = applyLanding(run.score, kind);
    run.gold += points;
    emit('landed', { ...run.pos, r: list()[run.cur].r, kind, points, ...more });
    if (rallyStarted) emit('rallyStart');
  }

  // To a platform of this way, whatever the finger does.
  function hopTo(to, { time, high }) {
    const { x, y, z } = run.pos;
    const D = Math.hypot(to.x - x, to.z - z);
    Object.assign(run.hop, { sx: x, sy: y, sz: z, dx: (to.x - x) / (D || 1), dz: (to.z - z) / (D || 1), D, T: time, H: high, ey: to.h, t: 0 });
  }

  // Out of the ballista, with the eyes on the dragon.
  function settle() {
    hopTo(list()[run.cur], DRAGON.aside);
    setMove('settling');
    emit('settle', {});
  }

  function settling() {
    if (!along()) return;
    run.askew = false;
    stand(run.cur);
    setMove('landing');
    emit('settled', { ...run.pos });
  }

  // A step further along the hop. Answers whether it is over.
  function along() {
    const h = run.hop;
    h.t += TICK;
    const s = Math.min(1, h.t / h.T);
    Object.assign(run.pos, { x: h.sx + h.dx * h.D * s, y: h.sy + (h.ey - h.sy) * s + arcHeight(s, h.H), z: h.sz + h.dz * h.D * s });
    return s >= 1;
  }

  // Down to the ground as on the road, and then back up to where the hop began.
  function tumble(at, platform) {
    const near = list().map((p) => ({ ...turned(p), r: p.r }));
    const start = turned(at);
    // The wall has faded by the hop into the gate.
    const through = run.part === THIRDS - 1 && at.z > GATE;
    // Only what is within reach of a fall: to look past the rest takes a phone, and the server, too long.
    const solids = SOLID.concat(through ? [] : WALL, hidden(list())).filter((c) => Math.hypot(c.x - start.x, c.z - start.z) - c.r < REACH);
    const plan = planFall(start, turned({ x: run.hop.dx, z: run.hop.dz }), platform && near[platform.index], near, solids, null, { spin: 1.2, behind: 0 });
    const { kind } = plan;
    // With no room ahead it is over on the back, and not round in the air.
    if (kind === 'face' && turned(plan.head).x * run.hop.dx + turned(plan.head).z * run.hop.dz < 0) {
      Object.assign(plan, { kind: 'edge', face: { x: -plan.head.x, z: -plan.head.z } });
    }
    // In the directions of the world, for the picture.
    run.fall = { ...plan, start, t: 0, down: false, h: run.pos.y };
    breakStreak(run.score);
    run.score.rallyLeft = 0;
    setMove('falling');
    falling();
    emit('fall', { kind });
  }

  function falling() {
    const f = run.fall;
    f.t += TICK;
    const at = fallAt(f, f.t, {});
    Object.assign(run.pos, turned(at), { y: heightOf(at.y, f.h) });
    if (!f.down && f.t >= f.thud) {
      f.down = true;
      emit('splash', { x: f.to.x, z: f.to.z, hx: f.head.x, hz: f.head.z, kind: f.kind });
    }
    if (f.t < f.thud + LIFECYCLE.fallRest) return;
    run.fall = null;
    stand(run.cur);
    setMove('landing');
    emit('rise', { ...run.pos });
  }

  // The gold that was left in the bar, a handful at a time.
  function pour() {
    if (!run.pours || (wait += 1) % HANDFUL) return;
    const n = Math.min(handful, run.pours);
    run.pours -= n;
    run.gold += n;
    emit('pour', { left: run.pours });
  }

  function hurt() {
    // Not beyond the third that is to be won here.
    const least = Math.round(DRAGON.health * (1 - (run.part + 1) / THIRDS));
    if (run.health <= least) return;
    run.health -= 1;
    const pay = DRAGON.pay.hit;
    run.gold += pay;
    emit('hit', { part: run.part, pay, combo: run.combo, health: run.health });
    if (run.health > least) return;
    run.pours = spare();
    handful = Math.ceil((run.pours * HANDFUL * TICK) / DRAGON.pay.pours);
    if (!run.health) return void slay();
    blow();
    leave();
  }

  function slay() {
    const pay = DRAGON.pay.slain;
    run.gold += pay;
    run.slain = true;
    run.mode = 'ending';
    end = DRAGON.end.won;
    setMove('won');
    emit('slain', { pay });
  }

  // Lets go of a ball of fire, at the tower or, the last time, at the hero.
  function blow() {
    run.ball = 0;
    run.balls -= 1;
    run.shots = [];
    emit('blow', { part: run.part });
  }

  // Down from the tower to the courtyard in one leap, before the fire gets there.
  function leave() {
    setMove('leaving');
    run.charge = 0;
    const [to] = list();
    face(to.x, to.z);
    hopTo(to, DRAGON.back);
    emit('back', {});
  }

  function leaving() {
    if (run.cur && along()) {
      run.cur = 0;
      // As good as a landing in the center, for whoever was quick.
      reward('perfect', { home: true });
    }
    // Not on to the next before the fire has struck.
    if (run.cur || run.ball !== null) return;
    onward();
    stand(0);
    setMove('landing');
  }

  function onward() {
    run.part += 1;
    run.cur = 0;
    run.drawn = 0;
  }

  function struck() {
    run.ball = null;
    const safe = run.move === 'leaving';
    emit('blast', { part: run.part, safe, ...run.pos });
    if (safe) return;
    run.charge = 0;
    run.combo = 0;
    run.askew = false;
    run.fall = null;
    breakStreak(run.score);
    run.score.rallyLeft = 0;
    if (run.part === THIRDS - 1) {
      run.mode = 'ending';
      end = DRAGON.end.lost;
      setMove('burnt');
      return;
    }
    Object.assign(run.hop, { sx: run.pos.x, sy: run.pos.y, sz: run.pos.z });
    onward();
    setMove('thrown');
  }

  // Through the air, back to the courtyard.
  function flyBack() {
    const { x, z, h } = list()[0];
    const { sx, sy, sz } = run.hop;
    const u = Math.min(1, run.moveTime / DRAGON.thrown);
    Object.assign(run.pos, { x: sx + (x - sx) * u, y: sy + (h - sy) * u + arcHeight(u, 2.6), z: sz + (z - sz) * u });
    if (u === 1 && !run.dazed) {
      run.dazed = true;
      emit('crash', { ...run.pos });
    }
    if (run.moveTime < DRAGON.thrown + DRAGON.dazed) return;
    run.dazed = false;
    stand(0);
    setMove('landing');
    emit('up', { part: run.part });
  }

  function finish() {
    run.mode = 'over';
    emit('over', { slain: run.slain, gold: run.gold });
  }

  run.step = function step() {
    if (run.mode === 'over') return;
    Object.assign(run.prev, run.pos);
    run.moveTime += TICK;
    since += TICK;
    pour();
    if (run.mode === 'ending') {
      end -= TICK;
      if (end <= 0) finish();
      return;
    }
    if (run.move === 'charging') {
      held += TICK;
      run.charge = chargeFromHold(held);
    } else if (run.move === 'flying') {
      if (along()) land();
    } else if (run.move === 'landing') {
      if (run.moveTime >= JUMP.landingLockout) {
        if (run.askew) settle();
        else setMove('idle');
      }
    } else if (run.move === 'settling') settling();
    else if (run.move === 'falling') falling();
    else if (run.move === 'leaving') leaving();
    else if (run.move === 'thrown') return void flyBack();

    for (const shot of [...run.shots]) {
      shot.left -= TICK;
      if (shot.left > 0 || run.ball !== null || run.mode !== 'playing') continue;
      run.shots.splice(run.shots.indexOf(shot), 1);
      hurt();
    }
    if (run.mode !== 'playing') return;
    if (run.ball !== null) {
      run.ball += TICK;
      if (run.ball >= DRAGON.ball) struck();
      return;
    }
    if (!drawing()) return;
    run.drawn += TICK;
    if (run.posted() && since > DRAGON.steady) run.combo = 0;
    if (run.drawn >= DRAGON.breath[run.part]) blow();
  };

  lookOn();
  return run;
}
