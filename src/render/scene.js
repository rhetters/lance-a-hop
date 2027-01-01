import * as THREE from 'three';
import { CAMERA, GEN, SCENE, WORLD, SQUISH, PICKUP, QUEST, FALL } from '../data/config.js';
import { LANDS, inkFor, isOpen } from '../data/worlds.js';
import { HEROES, gatherFrom, pickupKind } from '../data/heroes.js';
import { worldOf } from '../sim/generation.js';
import { Knight } from './knight.js';
import { Effects } from './effects.js';
import { buildPickup } from './props.js';
import { overHole } from '../sim/hole.js';
import { isDown } from '../sim/simulation.js';
import { Painted, paintedGate, paintedPlatform, texture } from './painted.js';
import { STAGES } from './stages.js';
import { Chasm } from './chasm.js';
import { Gloom } from './gloom.js';
import { Weather } from './weather.js';
import { Grail } from './grail.js';
import { starGlow } from './star.js';
import { Flags } from './flags.js';
import { Space } from './space.js';
import { BRINK, SPACE, inSpace, stretchOf } from '../data/endless.js';
import { Splash } from './splash.js';
import { Twisting } from './twisting.js';

const POOL = GEN.ahead + GEN.behind + 3;
const PICKUP_POOL = 5;
// The one stage without daylight.
const DARK = STAGES.findIndex((s) => s.dark);
const SHADOW_DIR = new THREE.Vector3(0.7, 0, 1.3).normalize();
const LIGHT_DIR = new THREE.Vector3(-0.7, 2.6, -1.3).normalize();
const WHITE = new THREE.Color(1, 1, 1);
const isStar = (p) => p.world === SPACE && !stretchOf(p.index);

function makeBlobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 31);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.6, 'rgba(0,0,0,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

function easeOut(u) {
  const v = 1 - u;
  return 1 - v * v * v;
}

function easeOutBack(t, s = 1.7) {
  const u = t - 1;
  return 1 + u * u * ((s + 1) * u + s);
}

function smoothDamp(cur, target, vel, smoothTime, dt) {
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = cur - target;
  const temp = (vel.v + omega * change) * dt;
  vel.v = (vel.v - omega * temp) * exp;
  return target + (change + temp) * exp;
}

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.palettes = LANDS.map((w) => ({
      sky: new THREE.Color(w.sky),
      hazard: new THREE.Color(w.hazard),
      key: new THREE.Color(w.key),
    }));
    this.blend = { sky: new THREE.Color(), hazard: new THREE.Color(), key: new THREE.Color() };
    this.fadeT = 1;
    this.camera = new THREE.OrthographicCamera(-5, 5, 10, -10, 0.1, 200);
    this.focus = new THREE.Vector3();
    this.focusTarget = new THREE.Vector3();
    this.velX = { v: 0 };
    this.velZ = { v: 0 };
    const yaw = THREE.MathUtils.degToRad(CAMERA.yawDeg);
    const pitch = THREE.MathUtils.degToRad(CAMERA.pitchDeg);
    const fwd = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
    this.camOffset = new THREE.Vector3()
      .addScaledVector(fwd, -Math.cos(pitch) * CAMERA.distance)
      .add(new THREE.Vector3(0, Math.sin(pitch) * CAMERA.distance, 0));

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.6);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.scene.fog = new THREE.Fog(0xffffff, CAMERA.distance + 6, CAMERA.distance + 40);

    const blobTex = makeBlobTexture();
    const shadowGeo = new THREE.PlaneGeometry(1, 1);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.55 });
    this.shadows = new THREE.InstancedMesh(shadowGeo, this.shadowMat, POOL);
    this.shadows.frustumCulled = false;
    this.shadows.renderOrder = 1;
    this.scene.add(this.shadows);
    this.knightShadow = new THREE.Mesh(shadowGeo, new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.8 }));
    this.knightShadow.renderOrder = 3;
    this.scene.add(this.knightShadow);

    this.pool = [];
    for (let i = 0; i < POOL; i++) {
      const mesh = new THREE.Mesh();
      mesh.visible = false;
      this.scene.add(mesh);
      this.pool.push({ mesh, index: -1, y: 0, v: 0, s: 1 });
    }
    this.byIndex = new Map();

    this.pickupGeo = { wood: buildPickup('wood'), stone: buildPickup('stone') };
    const pickupMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
    this.pickups = [];
    for (let i = 0; i < PICKUP_POOL; i++) {
      const mesh = new THREE.Mesh(this.pickupGeo.wood, pickupMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.pickups.push({ mesh, index: -1 });
    }
    this.collected = new Set();

    this.twisting = new Twisting();
    this.painted = new Painted(this.scene, this.camOffset, this.renderer, blobTex);
    this.trumpeters = this.painted.trumpeters;
    this.flags = new Flags(this.scene, texture('tok-prestige'), this.painted.facing);
    this.gather = gatherFrom([]);
    this.chasm = new Chasm(this.scene, this.camOffset.clone().normalize());
    this.gloom = new Gloom(this.scene);
    this.weather = new Weather(this.scene, this.painted.facing);

    this.hero = HEROES[0];
    this.knight = new Knight(this.hero.skin);
    this.knight.viewDir.copy(this.camOffset).normalize();
    this.scene.add(this.knight.root);
    // Up on the screen, as a direction in the world.
    this.up = new THREE.Vector3(0, 1, 0).addScaledVector(this.knight.viewDir, -this.knight.viewDir.y).normalize();
    this.effects = new Effects(this.scene, this.knight.viewDir);
    this.splash = new Splash(this.scene, this.painted.facing, this.up);
    // From the eye onward.
    this.away = this.knight.viewDir.clone().negate();
    this.space = new Space(this.scene, this.painted.facing, this.knight.viewDir, texture);
    this.grail = new Grail(this.scene, this.painted.facing, this.knight.viewDir);
    this.interp = new THREE.Vector3();
    this.tip = new THREE.Vector3();
    this.holdCamera = false;
    this.lift = 0;
    this.liftAt = 0;
    this.shake = 0;
    this.seed = -1;
    this.viewHeight = 20;
    this.reduceMotion = false;
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-SHADOW_DIR.z, SHADOW_DIR.x));
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
    this._v = new THREE.Vector3();
  }

  resize(width, height) {
    this.renderer.setSize(width, height, false);
    const aspect = width / Math.max(1, height);
    let w = CAMERA.viewWidth;
    let h = w / aspect;
    if (h < CAMERA.minViewHeight) {
      h = CAMERA.minViewHeight;
      w = h * aspect;
    }
    this.viewHeight = h;
    this.camera.left = -w / 2;
    this.camera.right = w / 2;
    this.camera.top = h / 2;
    this.camera.bottom = -h / 2;
    this.camera.updateProjectionMatrix();
  }

  isLost() {
    return this.renderer.getContext().isContextLost();
  }

  setHero(hero) {
    this.hero = hero;
    this.knight.setSkin(hero.skin, hero.id);
  }

  setGather(gather) {
    this.gather = gather;
    for (const s of this.pickups) {
      s.index = -1;
      s.mesh.visible = false;
    }
  }

  // Height of a platform top this frame: the drop-in reveal plus the squish spring.
  topY(i) {
    const slot = this.byIndex.get(i);
    return slot ? slot.mesh.position.y : 0;
  }

  syncPlatforms(sim, now, dt) {
    const lo = Math.max(sim.gen.base, sim.cur - GEN.behind);
    const hi = Math.min(sim.last, sim.cur + GEN.visibleAhead);
    const fresh = this.seed !== sim.seed;
    for (const slot of this.pool) {
      if (slot.index >= 0 && (slot.index < lo || slot.index > hi || this.seed !== sim.seed)) {
        this.byIndex.delete(slot.index);
        slot.index = -1;
        slot.mesh.visible = false;
        slot.mesh.clear();
      }
    }
    this.seed = sim.seed;
    let si = 0;
    for (let i = lo; i <= hi; i++) {
      const p = sim.gen.get(i);
      if (!this.byIndex.has(i)) {
        const slot = this.pool.find((q) => q.index < 0);
        if (!slot) break;
        const { types } = LANDS[p.world];
        const entry = p.index === BRINK ? paintedPlatform(SPACE, 'brink') : paintedPlatform(p.world, (stretchOf(i)?.looks || types)[p.type], overHole(sim.gen, p));
        const m = slot.mesh;
        m.geometry = entry.geometry;
        m.material = entry.material;
        m.position.set(p.x, 0, p.z);
        slot.s = p.r * p.sizeJitter;
        // Rocks and balls of ice keep their shape at any size.
        slot.tall = stretchOf(i) ? slot.s : 1;
        m.scale.set(slot.s, slot.tall, slot.s);
        // Shade is painted on, so these never turn.
        m.rotation.set(p.tiltX, 0, p.tiltZ);
        m.visible = true;
        if (p.kind === 'gate') m.add(paintedGate(p.world));
        if (isStar(p)) m.add(starGlow(texture('space-glow'), this.painted.facing, this.away, slot.s));
        slot.index = i;
        slot.deep = overHole(sim.gen, p);
        slot.born = fresh || i <= sim.cur ? -1e9 : now;
        slot.y = 0;
        slot.v = 0;
        this.twisting.dress(sim, slot, p);
        this.byIndex.set(i, slot);
      }
      const slot = this.byIndex.get(i);
      if (slot) {
        const u = Math.min(1, (now - slot.born) / GEN.revealTime);
        slot.reveal = u;
        const drop = u >= 1 ? 0 : (1 - easeOut(u)) * 1.6;
        this.twisting.move(sim, slot, p, dt, now, this.reduceMotion);
        slot.mesh.position.y = drop + slot.y + slot.low;
        const bulge = 1 - slot.y * SQUISH.bulge * (isStar(p) ? SQUISH.starBulge : 1);
        slot.mesh.scale.set(slot.s * bulge, slot.tall, slot.s * bulge);
      }
      if (si < POOL && !isOpen(p) && !slot?.deep && !slot?.broken && !slot?.gone) {
        const len = p.r * 2.4;
        const off = 0.45 * p.r + 0.35;
        this._p.set(p.x + SHADOW_DIR.x * off, SCENE.hazardY + 0.015, p.z + SHADOW_DIR.z * off);
        this._s.set(len * 1.35, 1, len * 0.85);
        this._m.compose(this._p, this._q, this._s);
        this.shadows.setMatrixAt(si++, this._m);
      }
    }
    this._s.set(0, 0, 0);
    this._m.compose(this._p, this._q, this._s);
    for (; si < POOL; si++) this.shadows.setMatrixAt(si, this._m);
    this.shadows.instanceMatrix.needsUpdate = true;
    this.painted.sync(sim, lo, Math.min(sim.last, hi + 3));
    this.chasm.sync(sim, lo, hi, now);
    this.syncPickups(sim, lo, hi, now);
    this.flags.sync(sim, hi, now, this.reduceMotion, (i) => this.topY(i), (i) => easeOut(this.byIndex.get(i)?.reveal ?? 1));
    this.painted.wash(sim, lo, hi, now);
  }

  syncPickups(sim, lo, hi, now) {
    for (const s of this.pickups) {
      if (s.index >= 0 && (s.index < lo || s.index > hi || s.seed !== sim.seed || this.collected.has(s.index))) {
        s.index = -1;
        s.mesh.visible = false;
      }
    }
    for (let i = lo; i <= hi; i++) {
      const p = sim.gen.get(i);
      const kind = p.pickup && !this.collected.has(i) ? pickupKind(this.gather, i) : null;
      if (!kind) continue;
      let s = this.pickups.find((q) => q.index === i);
      if (!s) {
        s = this.pickups.find((q) => q.index < 0);
        if (!s) break;
        s.index = i;
        s.seed = sim.seed;
        s.mesh.geometry = this.pickupGeo[kind];
        s.mesh.visible = true;
      }
      const slot = this.byIndex.get(i);
      const off = p.r * PICKUP.rimOffset;
      const bob = this.reduceMotion ? 0.04 : 0.05 + 0.04 * Math.sin(now * 2.4 + i);
      s.mesh.position.set(p.x + Math.cos(p.pickupAngle) * off, this.topY(i) + bob, p.z - Math.sin(p.pickupAngle) * off);
      s.mesh.rotation.set(0, (this.reduceMotion ? 0 : now * 0.8) + i, 0);
      const u = slot ? slot.reveal : 1;
      s.mesh.scale.setScalar(PICKUP.scale * (u >= 1 ? 1 : Math.max(0.01, easeOutBack(u))));
    }
  }

  // Each visible platform rides a damped spring. Bracing presses the current one down,
  // a landing kicks the new one, and release lets it ring back up.
  updateSquish(sim, dt) {
    const steps = 2;
    const h = Math.min(dt, 1 / 20) / steps;
    for (const slot of this.pool) {
      if (slot.index < 0) continue;
      const target = slot.index === sim.cur && sim.mode === 'charging' ? -SQUISH.chargeDepth * sim.charge : 0;
      for (let k = 0; k < steps; k++) {
        const a = SQUISH.stiffness * (target - slot.y) - SQUISH.damping * slot.v;
        slot.v += a * h;
        slot.y += slot.v * h;
      }
    }
  }

  // Palette blend across the 6 platforms after a gate.
  updatePalette(sim, dt) {
    const n = sim.cur;
    const w = worldOf(n);
    const gate = w === SPACE ? BRINK + 1 : w * WORLD.platformsPerWorld;
    const from = Math.max(0, w - 1);
    const target = Math.min(1, (n - gate) / WORLD.crossFadePlatforms);
    if (this.lastWorld !== w || this.snap) {
      if (this.snap) this.fadeT = target;
      this.lastWorld = w;
      this.snap = false;
    }
    this.fadeT += (target - this.fadeT) * (1 - Math.exp(-dt * 3));
    const a = this.palettes[from];
    const b = this.palettes[w];
    const t = n < WORLD.platformsPerWorld ? 1 : this.fadeT;
    this.applyPalette(a, b, t);
    this.snowing = (LANDS[from].snow ? 1 - t : 0) + (LANDS[w].snow ? t : 0);
    return { world: t < 0.5 ? from : w, t };
  }

  applyPalette(a, b, t) {
    const bl = this.blend;
    bl.sky.copy(a.sky).lerp(b.sky, t);
    bl.hazard.copy(a.hazard).lerp(b.hazard, t);
    bl.key.copy(a.key).lerp(b.key, t);
    this.scene.background = bl.sky;
    this.scene.fog.color.copy(bl.sky);
    this.hemi.color.copy(bl.sky).lerp(WHITE, 0.4);
    this.hemi.groundColor.copy(bl.hazard);
    this.sun.color.copy(bl.key);
  }

  onEvent(e, sim) {
    switch (e.type) {
      case 'reset':
        this.effects.stars();
        this.splash.stop();
        this.grail.reset();
        this.lift = 0;
        this.shake = 0;
        this.holdCamera = false;
        this.snap = true;
        this.collected.clear();
        this.trumpeters.reset();
        this.knight.onReset();
        this.snapCamera(sim);
        break;
      case 'release': {
        this.knight.onRelease();
        const lp = sim.landingPoint();
        this.focusTarget.set(
          sim.hop.sx + (lp.x - sim.hop.sx) * CAMERA.releaseBias, 0,
          sim.hop.sz + (lp.z - sim.hop.sz) * CAMERA.releaseBias,
        );
        break;
      }
      case 'land': {
        const p = sim.gen.get(e.index);
        this.knight.onLand(e.kind === 'perfect');
        this.effects.landing(e.x, e.z, stretchOf(e.index)?.landing || LANDS[p.world].landing);
        if (e.kind === 'perfect') this.effects.perfect(p, '#FFFFFF');
        const slot = this.byIndex.get(e.index);
        if (slot) slot.v -= (e.kind === 'perfect' ? SQUISH.perfectImpulse : SQUISH.landImpulse) * (isStar(p) ? SQUISH.star : 1);
        break;
      }
      case 'strain':
        if (e.how === 'ice') this.effects.puff(sim.pos.x, 0, sim.pos.z, '#F6FAFC', 5, 1.5, 0.05, 0.8, 0.35);
        break;
      case 'gaveWay': {
        const { x, z } = sim.gen.get(e.index);
        this.twisting.give(this.byIndex.get(e.index), e.how, this.clock);
        if (e.how !== 'sink') this.effects.puff(x, -0.2, z, e.how === 'ice' ? '#DCEFF7' : '#5B4D48', 20, 2.6, 0.17, 1.6, 0.7);
        break;
      }
      case 'relay':
        this.twisting.mend(this.byIndex.get(sim.cur), this.clock);
        this.effects.stars();
        this.splash.stop();
        this.shake = 0;
        this.holdCamera = false;
        this.velX.v = 0;
        this.velZ.v = 0;
        this.knight.onReset();
        this.knight.onRelease();
        break;
      case 'joined': {
        const p = sim.gen.get(e.index);
        this.knight.onLand(false);
        this.effects.landing(e.x, e.z, stretchOf(e.index)?.landing || LANDS[p.world].landing);
        this.effects.perfect(p, '#FFD65A');
        const slot = this.byIndex.get(e.index);
        if (slot) slot.v -= SQUISH.perfectImpulse;
        break;
      }
      case 'grail':
        this.grail.reach();
        break;
      case 'pickup':
        this.collected.add(e.index);
        break;
      case 'arch':
        this.trumpeters.blow(e.index);
        break;
      case 'fall':
        this.holdCamera = true;
        break;
      case 'splash': {
        if (e.wet) {
          this.splash.start(e.x + e.hx * 0.45, e.z + e.hz * 0.45);
          this.effects.splash(e.x + e.hx * 0.45, e.z + e.hz * 0.45, 'water', this.blend.hazard);
          this.shake = this.reduceMotion ? 0 : 0.35;
          break;
        }
        // Dust goes up from the middle of the body, and the stars come out round the head.
        this.effects.splash(e.x + e.hx * 0.7, e.z + e.hz * 0.7, this.groundAt(e), this.blend.hazard);
        this.effects.stars(e.x + e.hx * 1.05, SCENE.hazardY + (e.kind === 'edge' ? 0.62 : 0.72), e.z + e.hz * 1.05);
        this.shake = this.reduceMotion ? 0 : 1;
        break;
      }
      default:
        break;
    }
  }

  solids() {
    return this.painted.solids();
  }

  // What the hero came down on: water, or whatever the ground is made of at that spot.
  groundAt({ wet, x, z }) {
    return wet ? 'water' : this.painted.groundAt(x, z);
  }

  // The camera has no perspective, so a long fall gets its own: the further down, the slower and
  // smaller on the screen. The hero stays in the shaft of air between the platforms, so whatever
  // stands nearer covers the way down, and so does the rim of a hole.
  sink(fall, y) {
    const top = fall.hang ? FALL.dangle + 0.1 : 0;
    const depth = Math.max(0, -y - top);
    this.knight.root.position.y += depth - depth / (1 + depth / fall.vanish);
  }

  // Slides the picture up while a panel covers the foot of the screen, so the hero stays in view.
  updateLift(sim, on, now) {
    const step = Math.min(0.1, Math.max(0, now - this.liftAt));
    this.liftAt = now;
    let to = 0;
    if (on && !sim.fall?.drop && !sim.fall?.wet) {
      const y = this._v.copy(this.knight.root.position).sub(this.focus).dot(this.up);
      to = Math.max(0, this.viewHeight * 0.17 - y);
    }
    this.lift += (to - this.lift) * (1 - Math.exp(-step * 13));
    if (!on && this.lift < 0.004) this.lift = 0;
  }

  levelUp(platform) {
    if (!this.reduceMotion) this.effects.levelUp(platform);
  }

  // A puff that hides one hero turning into another.
  tradePlaces({ x, z, r }) {
    this.effects.ring(x, 0.04, z, '#FFF3B8', r * 0.2, r * 1.4, 0.45, 0.9);
    this.effects.puff(x, 0.7, z, '#FFF3B8', 16, 1.5, 0.2, 1.2, 0.5);
  }

  // Screen position in CSS pixels, relative to the canvas.
  project(x, y, z) {
    const v = this._v.set(x, y, z).project(this.camera);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
  }

  // Where the trumpet by a platform ends, and to which `side` it points.
  hornScreen(index) {
    const at = this.trumpeters.bellAt(index, this._p);
    return at && { ...this.project(at.x, at.y, at.z), side: this.trumpeters.sideOf(index) };
  }

  // The middle of the flag on a platform.
  flagScreen(sim, index) {
    const { x, z } = this.flags.foot(sim, sim.gen.get(index));
    return this.project(x, this.topY(index) + 0.5, z);
  }

  // The score's ink. Where there is no daylight it depends on what lies behind the score itself.
  inkOver(world) {
    if (this.gloom.overhead) return inkFor(DARK);
    return world === DARK ? inkFor(DARK + 1) : inkFor(world);
  }

  followTarget(sim) {
    if (sim.mode === 'flying') return;
    const next = sim.gen.get(Math.min(sim.last, sim.cur + 1));
    const f = CAMERA.followFraction;
    // One hopping in from behind is met where they will stand.
    const at = sim.mode === 'joining' ? sim.gen.get(sim.cur) : sim.pos;
    // The picture keeps still while a cloud drifts.
    const to = next.home || next;
    this.focusTarget.set(at.x + (to.x - at.x) * f, 0, at.z + (to.z - at.z) * f);
  }

  snapCamera(sim) {
    this.followTarget(sim);
    this.focus.copy(this.focusTarget);
    this.velX.v = 0;
    this.velZ.v = 0;
  }

  render(sim, alpha, dt, now, panel = false) {
    this.clock = now;
    this.updateSquish(sim, dt);
    this.syncPlatforms(sim, now, dt);
    const pal = this.updatePalette(sim, dt);
    const ip = this.interp.set(
      sim.prev.x + (sim.pos.x - sim.prev.x) * alpha,
      sim.prev.y + (sim.pos.y - sim.prev.y) * alpha,
      sim.prev.z + (sim.pos.z - sim.prev.z) * alpha,
    );
    const grounded = sim.mode === 'idle' || sim.mode === 'charging' || sim.mode === 'landing' || sim.mode === 'grail';
    const block = this.byIndex.get(sim.cur);
    this.knight.yOffset = grounded && block ? block.y + block.low : 0;
    this.knight.gust = this.gust || 0;
    this.knight.wear(sim.endless && sim.cur >= BRINK, dt);
    this.knight.update(sim, ip, dt, now, inSpace(sim));
    if (!inSpace(sim) && sim.fall?.drop && sim.fall.t >= sim.fall.hang && isDown(sim)) this.sink(sim.fall, ip.y);
    // A dark shape fades below a hero on the way to the river bed.
    const under = sim.fall?.wet ? sim.fall.t - sim.fall.thud : -1;
    this.knight.setRally(sim.score.rallyLeft > 0 ? 1 : 0, dt);
    this.trumpeters.update(sim.cur, dt, now, this.reduceMotion);

    let groundY = SCENE.hazardY;
    for (let i = Math.max(sim.gen.base, sim.cur - 1); i <= Math.min(sim.last, sim.cur + 3); i++) {
      const p = sim.gen.get(i);
      if (this.byIndex.get(i)?.broken || this.byIndex.get(i)?.gone) continue;
      if (Math.hypot(ip.x - p.x, ip.z - p.z) < p.r * 0.98 && ip.y >= -0.05) groundY = 0;
    }
    const height = Math.max(0, ip.y - groundY);
    const ks = (isDown(sim) ? 0.95 : 0.62) * Math.max(0.35, 1 - height * 0.25);
    const lying = isDown(sim) && sim.fall ? sim.fall.head : null;
    const overAir = groundY < 0 && isOpen(sim.gen.get(sim.cur));
    this.knightShadow.visible = !overAir && under < 1 && (!lying || (!sim.fall.drop && sim.fall.t > sim.fall.hang));
    if (lying) this.knightShadow.position.set(ip.x + lying.x * 0.65, groundY + 0.02, ip.z + lying.z * 0.65);
    else this.knightShadow.position.set(ip.x, groundY + 0.02 + (groundY === 0 ? this.knight.yOffset : 0), ip.z);
    this.knightShadow.scale.set(ks, 1, ks);
    this.knightShadow.material.opacity = 0.75 * Math.max(0.3, 1 - height * 0.3) * (under > 0 ? Math.max(0, 1 - under) : 1);

    if (!this.holdCamera) {
      this.followTarget(sim);
      const st = CAMERA.responseTime * 0.45;
      this.focus.x = smoothDamp(this.focus.x, this.focusTarget.x, this.velX, st, dt);
      this.focus.z = smoothDamp(this.focus.z, this.focusTarget.z, this.velZ, st, dt);
    }
    this.camera.position.copy(this.focus).add(this.camOffset);
    this.camera.lookAt(this.focus);
    this.updateLift(sim, panel, now);
    this.shake *= Math.exp(-dt * 11);
    const jolt = this.shake > 0.01 ? 0.2 * this.shake * Math.sin(now * 74) : 0;
    this.camera.position.addScaledVector(this.up, jolt - this.lift);
    this.painted.update(this.focus, now, this.reduceMotion);
    this.chasm.follow(this.focus);
    this.sun.position.copy(this.focus).addScaledVector(LIGHT_DIR, 20);
    this.sun.target.position.copy(this.focus);
    const last = !sim.endless && this.byIndex.has(QUEST.last) ? sim.gen.get(QUEST.last) : null;
    this.grail.update(last, last ? this.topY(QUEST.last) : 0, dt, now, this.reduceMotion);
    this.space.update(sim, this.focus, dt, now, this.reduceMotion);
    this.gust = this.weather.update(this.snowing, this.focus, this.knight.viewDir, dt, this.reduceMotion, this.renderer.getPixelRatio());
    this.knight.lanceTip(this.tip);
    this.splash.update(dt);
    const next = sim.gen.get(Math.min(sim.last, sim.cur + 1));
    const here = sim.gen.get(sim.cur);
    this.gloom.update(this.camera, this.knight.root.position, this.painted.ground.span(DARK), Math.hypot(next.x - here.x, next.z - here.z) + next.r, dt, now, this.reduceMotion);
    this.effects.update(dt, this.tip, sim.score.rallyLeft > 0 && sim.mode !== 'falling');
    this.renderer.render(this.scene, this.camera);
    return pal;
  }
}
