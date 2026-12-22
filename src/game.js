// Run controller: input → simulation → view/HUD/audio, plus all the little celebrations.
import * as THREE from 'three';
import { CFG } from './config.js';
import { HEROES, WORLDS, TEXT } from './data.js';
import { createRun, insidePlatform } from './sim/run.js';
import { perksFor, checkDecrees, finishRun, decreeText } from './state.js';
import { matIcon } from './ui/icons.js';

export function createGame({ view, audio, ui, store, debug, onEnd }) {
  let run = null, phase = 'idle', chargeT = 0, air = null, fallV = 0, deadT = 0, paused = false;
  let runId = 0, heroDef = null, yawGoal = 0, celebrate = 0, autoWait = 0, autoTarget = 0;
  let runDecrees = [], archHintShown = false, fallPush = null;
  const timers = [];
  const later = (s, fn) => timers.push({ at: s, fn });
  const tmp = new THREE.Vector3();

  const buzz = (ms) => { if (store.save.settings.haptics && navigator.vibrate) navigator.vibrate(ms); };

  function start() {
    const save = store.save;
    heroDef = HEROES.find((x) => x.id === save.hero) || HEROES[0];
    const seed = debug.seed ?? ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    run = createRun({ seed, mats: heroDef.mats, perks: perksFor(save, heroDef.id) });
    runId += 1; runDecrees = []; archHintShown = false;
    timers.length = 0;
    view.startRun(run, heroDef.look);
    view.syncPlatforms(run);
    yawGoal = view.hero.root.rotation.y;
    phase = 'ready'; chargeT = 0; air = null; paused = false; celebrate = 0;
    ui.hud.setup(heroDef.mats, save);
    ui.hud.setScore(0); ui.hud.setStreak(0);
    ui.hud.hint(save.settings.hints && save.stats.runs < 4 ? TEXT.hint : null);
    ui.show('game');
  }

  function pointerDown() {
    if (phase !== 'ready' || paused) return;
    phase = 'charging'; chargeT = 0;
    audio.chargeStart();
  }
  function pointerUp() { if (phase === 'charging' && !paused) release(); }

  function release() {
    audio.chargeStop();
    const cur = view.plat(run.index);
    const c = Math.min(1, chargeT / CFG.charge.maxTime);
    cur.charge = 0; cur.kick(-c * CFG.squish.charge);
    const startY = cur.topY();
    const out = run.jump(chargeT);
    view.hero.root.rotation.y = yawGoal = Math.atan2(out.dir.x, out.dir.z);
    air = { out, t: 0, dur: CFG.jump.duration, startY, height: CFG.jump.baseHeight + CFG.jump.heightPerUnit * out.dist };
    phase = 'air';
    audio.jump(); buzz(8);
    ui.hud.hint(null);
  }

  function landed() {
    const out = air.out;
    const save = store.save;
    const hero = view.hero;
    if (out.type === 'fall') {
      phase = 'falling'; fallV = 0; fallPush = null;
      // If we clipped a platform edge, nudge the tumble just outside it so we never fall *through* a prop.
      for (const p of [run.platforms[run.index], run.platforms[run.index + 1]]) {
        if (!p || !insidePlatform(p, out.land.x, out.land.z, 0.3)) continue;
        const dx = out.land.x - p.x, dz = out.land.z - p.z, edge = p.half + 0.3;
        let tx = out.land.x, tz = out.land.z;
        if (p.kind === 'box') { if (Math.abs(dx) > Math.abs(dz)) tx = p.x + Math.sign(dx || 1) * edge; else tz = p.z + Math.sign(dz || 1) * edge; }
        else { const l = Math.hypot(dx, dz) || 1; tx = p.x + (dx / l) * edge; tz = p.z + (dz / l) * edge; }
        fallPush = { x: tx, z: tz };
      }
      audio.fall(); ui.hud.setStreak(0);
      view.focusPoint(fallPush || out.land);
      return;
    }
    const p = view.plat(run.index);
    hero.root.position.y = p.topY();
    p.kick(-CFG.squish.land - (out.perfect ? 0.02 : 0));
    hero.landBump(out.perfect ? 0.26 : 0.2);
    audio.land(); buzz(12);
    const hp = hero.root.position;
    view.fx.dust(hp.x, p.topY(), hp.z, out.perfect ? 10 : 7);
    phase = 'ready';
    if (out.type === 'stay') { air = null; return; }

    const scr = view.project(tmp.set(hp.x, hp.y + 1.4, hp.z));
    if (out.perfect) {
      view.fx.ripple(p.data.x, p.topY(), p.data.z, '#ffffff', p.data.half * 1.6);
      if (out.streak > 1) later(0.12, () => view.fx.ripple(p.data.x, p.topY(), p.data.z, '#fff3a8', p.data.half * 2.2));
      view.fx.sparkle(hp.x, hp.y + 0.6, hp.z);
      audio.perfect(out.streak);
      const word = TEXT.perfect[Math.min(TEXT.perfect.length - 1, out.streak - 1)];
      ui.hud.popup(`${word} +${out.gain}`, scr.x, scr.y, 'perfect');
      celebrate = 1;
    } else {
      ui.hud.popup(`+${out.gain}`, scr.x, scr.y);
    }
    ui.hud.setScore(run.score, true);
    ui.hud.setStreak(run.streak);

    if (out.pickup && p.pickup) {
      p.pickup.getWorldPosition(tmp);
      const s = view.project(tmp);
      p.pickup.visible = false;
      view.fx.sparkle(tmp.x, tmp.y, tmp.z, out.pickup.mat === 'gold' ? '#ffd34d' : '#ffffff', 8);
      save.mats[out.pickup.mat] += out.pickup.amount;
      audio.pickup(out.pickup.mat);
      ui.hud.fly(out.pickup.mat, s.x, s.y, out.pickup.amount, { onArrive: () => audio.counter() });
    }
    if (out.prestige && p.arch) {
      p.arch.fanfare();
      audio.fanfare(); buzz([20, 40, 20]);
      const top = tmp.set(p.data.x, 3.6, p.data.z);
      view.fx.confetti(top.x, top.y, top.z, 46);
      const trumpets = p.arch.trumpetWorldPositions();
      for (let i = 0; i < 6; i++) later(0.1 + i * 0.22, () => view.fx.note(trumpets[i % 2]));
      save.prestige += out.prestige;
      const s = view.project(top);
      later(0.5, () => ui.hud.fly('prestige', s.x, s.y, out.prestige, { onArrive: () => audio.counter() }));
      ui.toast(`<b>${TEXT.arch}</b><span>+${out.prestige} ${matIcon('prestige')} Prestige</span>`, 'royal');
      celebrate = 1.5;
    }
    if (out.worldChanged) {
      view.setWorld(p.data.world);
      audio.world();
      later(out.prestige ? 1.2 : 0, () => ui.toast(`<i>${TEXT.enterWorld(WORLDS[p.data.world].name)}</i>`, 'world'));
    }
    const done = checkDecrees(save, run, runId);
    done.forEach((d, i) => later(0.6 + i * 0.8, () => {
      const el = ui.toast(`<b>${TEXT.decreeDone}</b><span>${decreeText(d)} · +${d.reward} ${matIcon('prestige')}</span>`, 'decree');
      audio.decree();
      const r = el.getBoundingClientRect();
      ui.hud.fly('prestige', r.left + r.width / 2, r.top + r.height / 2, d.reward, { delay: 250 });
    }));
    runDecrees.push(...done);

    store.persist();
    view.syncPlatforms(run);
    view.frame(run);
    const nxt = run.next();
    yawGoal = Math.atan2(nxt.x - run.pos.x, nxt.z - run.pos.z);
    if (nxt.arch && !archHintShown && save.settings.hints && save.stats.arches < 2) { archHintShown = true; ui.hud.hint(TEXT.hintArch); }
    air = null;
  }

  function endRun() {
    phase = 'over';
    const save = store.save;
    const { newBest } = finishRun(save, run);
    store.persist();
    onEnd({
      score: run.score, best: save.best, newBest, hops: run.hops, perfects: run.perfects, maxStreak: run.maxStreak,
      arches: run.arches, gathered: run.gathered, prestige: run.prestige + runDecrees.reduce((a, d) => a + d.reward, 0),
      decrees: runDecrees,
    });
  }

  function update(t, dt) {
    if (!run) return {};
    if (paused) return null;
    for (let i = timers.length - 1; i >= 0; i--) { timers[i].at -= dt; if (timers[i].at <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
    const hero = view.hero;
    let charge = 0, airU = -1;

    if (debug.auto && phase === 'ready') {
      autoWait += dt;
      if (autoWait > 0.35) { autoWait = 0; pointerDown(); autoTarget = run.idealCharge() * (Math.random() < 0.6 ? 1 : 0.94 + Math.random() * 0.12); }
    }
    if (phase === 'charging') {
      chargeT += dt;
      charge = Math.min(1, chargeT / CFG.charge.maxTime);
      view.plat(run.index).charge = charge;
      hero.root.position.y = view.plat(run.index).topY();
      if (debug.auto && chargeT >= autoTarget) release();
    } else if (phase === 'air') {
      air.t += dt;
      const u = Math.min(1, air.t / air.dur);
      airU = u;
      const o = air.out;
      const endY = o.type === 'land' ? view.plat(run.index).topY() : CFG.platformTop;
      hero.root.position.set(
        o.from.x + (o.land.x - o.from.x) * u,
        air.startY + (endY - air.startY) * u + 4 * air.height * u * (1 - u),
        o.from.z + (o.land.z - o.from.z) * u);
      if (u >= 1) landed();
    } else if (phase === 'falling') {
      fallV -= 22 * dt;
      hero.root.position.y += fallV * dt;
      if (fallPush) { const k = Math.min(1, dt * 14); hero.root.position.x += (fallPush.x - hero.root.position.x) * k; hero.root.position.z += (fallPush.z - hero.root.position.z) * k; }
      hero.root.rotation.x = Math.min(1.45, hero.root.rotation.x + dt * 5);
      if (hero.root.position.y <= 0.18) {
        hero.root.position.y = 0.18;
        phase = 'dead'; deadT = 0;
        audio.thud(); buzz(40);
        view.fx.dust(hero.root.position.x, 0, hero.root.position.z, 12);
      }
    } else if (phase === 'dead') {
      deadT += dt;
      if (deadT > 1.1) endRun();
    }

    // smooth turn toward the next platform
    if (phase === 'ready' || phase === 'charging') {
      let d = yawGoal - hero.root.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      hero.root.rotation.y += d * Math.min(1, dt * 10);
    }
    celebrate = Math.max(0, celebrate - dt);
    return {
      charge, air: airU, flip: air ? air.out.dist > 1.5 : false,
      lookYaw: phase === 'ready' && celebrate <= 0 ? view.headLookYaw() : 0,
      celebrate: Math.min(1, celebrate),
    };
  }

  return {
    start, update, pointerDown, pointerUp,
    get phase() { return phase; },
    get run() { return run; },
    get active() { return !!run && phase !== 'over' && phase !== 'idle'; },
    get paused() { return paused; },
    pause() {
      if (!run || phase === 'over') return;
      if (phase === 'charging') { audio.chargeStop(); view.plat(run.index).charge = 0; phase = 'ready'; }
      paused = true;
    },
    resume() { paused = false; },
    abandon() {
      if (!run) return;
      if (phase !== 'over') { finishRun(store.save, run); store.persist(); }
      phase = 'idle'; run = null;
    },
  };
}
