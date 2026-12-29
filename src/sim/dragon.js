// The rules of Slay a Dragon. No screen and no sound. The leaderboard tells it again, so deploy the server after a change.
import { JUMP, TICK } from '../data/config.js';
import { DRAGON } from '../data/side-quests.js';
import { arcHeight, chargeFromHold, hopFromCharge, resolveLanding } from './jump.js';
import { mulberry32 } from './rng.js';

const THIRDS = DRAGON.ways.length;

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
    // Blows, or landings in the center, one right after another.
    combo: 0,
    health: DRAGON.health,
    // Which of the three places it is, and the platforms on the way there.
    part: 0,
    ways,
    cur: 0,
    // What the hero does: idle, charging, flying, landing, falling, thrown, won or burnt.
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
    // Shots on their way, and burning ones left.
    shots: [],
    burning: 0,
    fired: 0,
    fall: null,
  };
  let events = [];
  let held = 0;
  let since = 9;
  let harm = 0;
  let end = 0;
  const emit = (type, data) => events.push({ type, ...data });

  run.drain = (fn) => {
    const all = events;
    events = [];
    all.forEach(fn);
  };

  const list = () => run.ways[run.part];
  const last = () => list().length - 1;
  // Whether the hero is where they fight from.
  run.posted = () => run.cur === last() && run.mode === 'playing' && !['falling', 'thrown', 'flying'].includes(run.move);
  // How far the breath is drawn, from 0 to 1.
  run.flame = () => (run.mode !== 'playing' ? 0 : Math.min(1, run.drawn / DRAGON.breath[run.part]));

  // Lies on the ground, so that the finger is to be let go.
  Object.defineProperty(run, 'down', { get: () => ['falling', 'thrown', 'burnt', 'won'].includes(run.move) });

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

  // What to tell the player, until it has been done.
  run.how = function how() {
    if (run.mode !== 'playing' || run.down || run.ball !== null) return '';
    if (run.posted()) return run.fired < 5 ? ['shoot', 'shoot', 'strike'][run.part] : '';
    return run.cur ? '' : ['left', 'right', 'gate'][run.part];
  };

  function shoot() {
    if (since < DRAGON.again || run.ball !== null) return false;
    run.combo = since <= DRAGON.steady ? run.combo + 1 : 1;
    since = 0;
    run.fired += 1;
    const burns = run.burning > 0;
    if (burns) run.burning -= 1;
    run.shots.push({ left: DRAGON.flight[run.part], whole: DRAGON.flight[run.part], burns });
    emit('shot', { part: run.part, burns, combo: run.combo });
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
    // Nobody hops over the battlements, nor into the dragon.
    const most = next.index === last() ? Math.hypot(next.x - run.pos.x, next.z - run.pos.z) + next.r * 0.6 : Infinity;
    Object.assign(run.hop, { sx: run.pos.x, sy: run.pos.y, sz: run.pos.z, dx: run.facing.x, dz: run.facing.z, D: Math.min(distance, most), T, H, ey: next.h, t: 0 });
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
    if (kind === 'fall') return tumble(at);
    run.cur = platform.index;
    Object.assign(run.pos, at, { y: platform.h });
    const perfect = kind === 'perfect';
    if (perfect) {
      run.combo += 1;
      run.burning += DRAGON.burning.each;
      run.gold += DRAGON.pay.center;
    } else run.combo = 0;
    setMove('landing');
    lookOn();
    const posted = run.cur === last();
    if (posted) {
      run.fired = 0;
      run.combo = 0;
      since = 9;
    }
    emit('landed', { ...run.pos, r: platform.r, perfect, pay: perfect ? DRAGON.pay.center : 0, posted, combo: run.combo });
    return undefined;
  }

  // Down beside the platforms, and then back up to where the hop began.
  function tumble(at) {
    const { dx, dz } = run.hop;
    const from = { ...run.pos };
    const to = { x: at.x, z: at.z };
    for (let i = 0; i < 8; i++) {
      for (const p of list()) {
        const long = Math.hypot(to.x - p.x, to.z - p.z) || 1;
        const short = p.r + 0.7 - long;
        if (short <= 0) continue;
        to.x += ((to.x - p.x) / long) * short;
        to.z += ((to.z - p.z) / long) * short;
      }
    }
    run.fall = { from, to, face: { x: dx, z: dz } };
    run.combo = 0;
    setMove('falling');
    emit('fall', {});
  }

  function falling() {
    const { from, to } = run.fall;
    const u = Math.min(1, run.moveTime / DRAGON.down);
    Object.assign(run.pos, { x: from.x + (to.x - from.x) * u, y: from.y * (1 - u * u), z: from.z + (to.z - from.z) * u });
    if (u === 1 && !run.fall.lies) {
      run.fall.lies = true;
      emit('thud', { x: to.x, z: to.z });
    }
    if (run.moveTime < DRAGON.down + DRAGON.lies) return;
    run.fall = null;
    stand(run.cur);
    setMove('landing');
    emit('rise', { ...run.pos });
  }

  function hurt({ burns }) {
    // Not beyond the third that is to be won here.
    const least = Math.round(DRAGON.health * (1 - (run.part + 1) / THIRDS));
    const took = Math.min(run.health - least, burns ? DRAGON.burning.harm : 1);
    if (took <= 0) return;
    run.health -= took;
    harm += took;
    const pay = Math.floor(harm / DRAGON.pay.harm);
    harm -= pay * DRAGON.pay.harm;
    run.gold += pay;
    emit('hit', { part: run.part, burns, took, pay, combo: run.combo, health: run.health });
    if (run.health > least) return;
    const spare = Math.max(0, Math.floor(DRAGON.breath[run.part] - run.drawn));
    if (!run.health) return void slay(spare);
    const more = DRAGON.pay.third + spare * DRAGON.pay.spare;
    run.gold += more;
    emit('third', { part: run.part, pay: more });
    blow();
  }

  function slay(spare) {
    const pay = DRAGON.pay.slain + spare * DRAGON.pay.swift;
    run.gold += pay;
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

  function struck() {
    run.ball = null;
    run.charge = 0;
    run.combo = 0;
    run.fall = null;
    emit('blast', { part: run.part, ...run.pos });
    if (run.part === THIRDS - 1) {
      run.mode = 'ending';
      end = DRAGON.end.lost;
      setMove('burnt');
      return;
    }
    Object.assign(run.hop, { sx: run.pos.x, sy: run.pos.y, sz: run.pos.z });
    run.part += 1;
    run.cur = 0;
    run.fired = 0;
    run.drawn = 0;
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
    emit('over', { slain: !run.health, left: run.health / DRAGON.health, gold: run.gold });
  }

  run.step = function step() {
    if (run.mode === 'over') return;
    Object.assign(run.prev, run.pos);
    run.moveTime += TICK;
    since += TICK;
    if (run.mode === 'ending') {
      end -= TICK;
      if (end <= 0) finish();
      return;
    }
    if (run.move === 'charging') {
      held += TICK;
      run.charge = chargeFromHold(held);
    } else if (run.move === 'flying') {
      const h = run.hop;
      h.t += TICK;
      const s = Math.min(1, h.t / h.T);
      Object.assign(run.pos, { x: h.sx + h.dx * h.D * s, y: h.sy + (h.ey - h.sy) * s + arcHeight(s, h.H), z: h.sz + h.dz * h.D * s });
      if (s >= 1) land();
    } else if (run.move === 'landing') {
      if (run.moveTime >= JUMP.landingLockout) setMove('idle');
    } else if (run.move === 'falling') falling();
    else if (run.move === 'thrown') return void flyBack();

    for (const shot of [...run.shots]) {
      shot.left -= TICK;
      if (shot.left > 0 || run.ball !== null || run.mode !== 'playing') continue;
      run.shots.splice(run.shots.indexOf(shot), 1);
      hurt(shot);
    }
    if (run.mode !== 'playing') return;
    if (run.ball !== null) {
      run.ball += TICK;
      if (run.ball >= DRAGON.ball) struck();
      return;
    }
    run.drawn += TICK;
    if (run.posted() && since > DRAGON.steady) run.combo = 0;
    if (run.drawn >= DRAGON.breath[run.part]) blow();
  };

  lookOn();
  return run;
}
