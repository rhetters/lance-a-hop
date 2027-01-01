import { createHelmet } from './helmet.js';
import * as THREE from 'three';
import { POSE, JUMP, FALL, KNIGHT_SCALE } from '../data/config.js';
import { HEROES } from '../data/heroes.js';
import { isDown } from '../sim/simulation.js';
import { heroModel, wavePennon } from './hero-model.js';
import { plainFigure } from './plain-figure.js';
import { weaponFor } from './weapons.js';

// How far the free arm swings back in the air, and out from the side, in degrees.
const SWING = [46, 18];
// The free hand on the stick of a horse: how far the arm turns ahead, in radians, and how far it reaches inward.
const REIN = [1.1, 0.8];
export const HORSE = 1.25;
// Where the plain figure's fist is.
const PLAIN_GRIP = [0.08, 0.3, 0.22];
// Once the lance is level the upper arm hangs down and back, the elbow tucks in, and the wrist gives a little.
const UPPER_ARM = new THREE.Vector3(-0.45, -0.85, 0.28).normalize();
const TUCK = 0.3;
const WRIST = 0.42;
// Lowered in the lists: near level, clear of the turf, and a little towards the rival's lane.
const COUCHED = { low: -0.06, right: 0.2 };
// A blow in the lists, in seconds: thrust up, held there, and back to rest. The point goes over the rail
// and not through it, so it rises steeply and leans to the rival's side only a little.
const STRIKE = { up: 0.09, till: 0.42, slope: 0.85, aside: 0.22, reach: 0.2 };
const Y_AXIS = new THREE.Vector3(0, 1, 0);

function easeOutBack(t, s = 1.6) {
  const u = t - 1;
  return 1 + u * u * ((s + 1) * u + s);
}

// Round the head of every hero.
const HELMET = { x: -0.04, y: 0.7, r: 0.44 };

const inAir = (sim) => sim.mode === 'flying' || sim.mode === 'joining';

// One set of poses and timings for every hero, so all of them move like the first knight. Only the
// sculpted figure, the arm it holds its weapon in and the weapon itself change.
export class Knight {
  constructor(skin = HEROES[0].skin) {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.lance = new THREE.Group();
    this.root.add(this.lance);
    this.lanceDir = new THREE.Vector3(0.25, 1, 0.05).normalize();
    this.lanceButt = new THREE.Vector3();
    this.tmpDir = new THREE.Vector3();
    this.hand = new THREE.Vector3();
    this.grip = new THREE.Vector3();
    // Shoulder, elbow, wrist.
    this.joints = [0, 1, 2].map(() => new THREE.Vector3());
    this.turns = [0, 1, 2].map(() => new THREE.Quaternion());
    this.weapon = null;
    this.rest = new THREE.Vector3();
    this.lowerFrom = new THREE.Vector3();
    this.lowering = false;
    this.shoulderDown = new THREE.Quaternion();
    this.wristAxis = new THREE.Vector3();
    this.viewDir = new THREE.Vector3(0, 0, 1);
    this.tmpQuat = new THREE.Quaternion();
    this.rallyGlow = 0;
    this.landT = 10;
    this.landPerfect = false;
    this.releaseT = 10;
    this.strikeT = 10;
    // Riding in the lists, where every weapon is lowered in front and struck with.
    this.tilting = false;
    // On a hobby horse, which goes wherever the rider goes.
    this.horse = null;
    this.riding = false;
    this.facingAngle = 0;
    this.down = 0;
    // For how long the hero has been floating away in space.
    this.afloat = 0;
    this.yOffset = 0;
    this.helmet = createHelmet();
    this.worn = 0;
    this.setSkin(skin, HEROES[0].id);
  }

  // The helmet pops on, and is gone again with the next quest.
  wear(on, dt) {
    this.worn = on ? Math.min(1, this.worn + dt / 0.38) : 0;
    this.helmet.visible = on;
    this.helmet.scale.setScalar(HELMET.r * (this.worn < 1 ? Math.max(0.01, easeOutBack(this.worn, 2.4)) : 1));
  }

  mount(horse) {
    this.horse = horse;
    this.riding = this.tilting = true;
    horse.scale.setScalar(HORSE / KNIGHT_SCALE);
    this.root.add(horse);
  }

  setSkin(skin, id) {
    this.skin = skin;
    this.id = id;
    this.body.clear();
    this.body.add(this.helmet);
    this.helmet.position.set(HELMET.x, HELMET.y, 0);
    this.lance.clear();
    this.weapon = weaponFor(id);
    this.rest.set(...this.weapon.rest).normalize();
    const { shaft, pennon } = this.weapon;
    this.pennon = pennon;
    this.lance.add(shaft);
    if (pennon) this.lance.add(pennon);
    this.model = heroModel(id, () => {
      if (this.id === id) this.setSkin(skin, id);
    });
    if (this.model) this.wearModel(this.model);
    else {
      this.grip.set(...PLAIN_GRIP);
      this.body.add(plainFigure(skin.color));
    }
  }

  wearModel(model) {
    this.body.add(new THREE.Mesh(model.geometry, model.material));
    this.grip.set(...this.skin.grip);
    const { uJoint } = model.sway;
    this.joints.forEach((j, i) => uJoint.value[i].copy(j.set(...this.skin.arm[i])));
    const upper = this.tmpDir.copy(this.joints[1]).sub(this.joints[0]).normalize();
    this.shoulderDown.setFromUnitVectors(upper, UPPER_ARM);
    this.wristAxis.copy(this.rest).cross(this.tmpDir.copy(this.joints[2]).sub(this.joints[1])).normalize();
    model.sway.uShoulder.value.set(...this.skin.shoulder);
    if (this.skin.tail) model.sway.uTail.value.set(...this.skin.tail);
  }

  onLand(perfect) {
    this.landT = 0;
    this.landPerfect = perfect;
  }

  onRelease() {
    this.releaseT = 0;
  }

  onStrike() {
    this.strikeT = 0;
  }

  onReset() {
    this.strikeT = 10;
    this.landT = 10;
    this.releaseT = 10;
    this.root.rotation.set(0, this.facingAngle, 0);
  }

  update(sim, pos, dt, now, weightless = false) {
    this.root.position.copy(pos);
    this.root.position.y += this.yOffset;
    this.root.scale.setScalar(KNIGHT_SCALE);
    const fall = isDown(sim) ? sim.fall : null;
    this.afloat = fall && weightless ? this.afloat + dt : 0;
    const toward = fall && fall.t >= fall.hang ? fall.face : sim.facing;
    const target = Math.atan2(-toward.z, toward.x);
    let diff = target - this.facingAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turnRate = inAir(sim) ? 1 : fall ? 1 - Math.exp(-dt * 24) : 1 - Math.exp(-dt * 18);
    this.facingAngle += diff * turnRate;
    this.landT += dt;
    this.releaseT += dt;
    this.strikeT += dt;

    let sy = 1;
    let sxz = 1;
    let lean = 0;
    if (sim.mode === 'charging') {
      const c = sim.charge;
      sy = 1 - (1 - POSE.chargeSquashY) * c;
      sxz = 1 + (POSE.chargeStretchXZ - 1) * c;
      lean = -0.12 * c;
    } else if (inAir(sim)) {
      const st = JUMP.launchStretchTime;
      if (this.releaseT < st) {
        sy = POSE.launchStretchY + (1 - POSE.launchStretchY) * (this.releaseT / st) * (this.releaseT / st);
        sxz = 1 / Math.sqrt(sy);
      }
      const s = Math.min(1, sim.hop.t / sim.hop.T);
      lean = 0.22 * (s - 0.35);
    } else if (this.landT < 0.4 && !fall) {
      const down = this.landPerfect ? POSE.perfectSquashTime : POSE.landSquashTime;
      const depth = this.landPerfect ? POSE.perfectSquashY : POSE.landSquashY;
      const settle = this.landPerfect ? 0.16 : 0.26;
      if (this.landT < down) {
        const u = this.landT / down;
        sy = 1 - (1 - depth) * Math.sin(u * Math.PI * 0.5);
      } else {
        const u = Math.min(1, (this.landT - down) / settle);
        sy = depth + (1 - depth) * easeOutBack(u, this.landPerfect ? 1.2 : 2.0);
      }
      sxz = 1 / Math.sqrt(sy);
    } else if (sim.mode === 'idle' || sim.mode === 'landing') {
      sy = 1 + 0.018 * Math.sin(now * 2.1);
      sxz = 1 - 0.008 * Math.sin(now * 2.1);
    }
    this.body.scale.set(sxz, sy, sxz);
    this.body.rotation.z = -lean;

    this.root.rotation.set(0, this.facingAngle, 0);
    if (this.strikeT < STRIKE.till && !fall) {
      // The whole body goes with it.
      const u = this.blow();
      this.root.rotation.y -= 0.55 * (this.weapon.aside ?? STRIKE.aside) * u;
      this.body.rotation.z = -0.2 * u;
    }
    if (this.horse) this.gallop(sim);
    if (sim.mode === 'grail') this.rejoice(sim.modeTime);
    if (fall && weightless) this.poseAdrift(fall);
    else if (fall && fall.drop && fall.t >= fall.hang) this.poseDrop(fall, -pos.y);
    else {
      this.fade(1);
      if (fall) this.poseFall(fall, dt);
    }
    this.updateCloth(sim, dt, now);
    this.updateLance(sim, dt, now);
  }

  // Rider and horse as one: up at the front for the leap, down for the landing, and all over the place after a stumble.
  gallop(sim) {
    let pitch = 0;
    if (sim.mode === 'charging') pitch = 0.14 * sim.charge;
    else if (inAir(sim)) pitch = 0.75 * (0.5 - Math.min(1, sim.hop.t / sim.hop.T));
    else if (sim.tripped) pitch = -0.4 * Math.exp(-sim.modeTime * 4) * Math.cos(sim.modeTime * 17);
    this.horse.position.y = this.skin.lift || 0;
    this.horse.rotation.z = pitch;
    this.body.rotation.z = pitch;
    if (sim.tripped) this.root.rotation.x = 0.22 * Math.exp(-sim.modeTime * 3.5) * Math.sin(sim.modeTime * 14);
  }

  // Two glad little hops before the Grail, then the hero stands and looks.
  rejoice(t) {
    const u = (t - 0.5) / 0.42;
    if (u < 0 || u > 3) return;
    const s = u % 1;
    this.root.position.y += 4 * 0.42 * s * (1 - s);
    const squash = 1 - 0.14 * Math.max(0, 1 - Math.min(s, 1 - s) * 7);
    this.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
  }

  // Without weight nobody falls: a slow turn, and away, smaller and smaller. It goes by its own clock, so it does not stop
  // while the player is asked whether to ride on.
  poseAdrift(fall) {
    const t = this.afloat;
    const off = 0.5 * (1 - Math.exp(-t * 2.5)) + 0.12 * t;
    const size = KNIGHT_SCALE / (1 + 0.1 * t);
    const middle = this.tmpDir.copy(fall.start).setY(0.5 * KNIGHT_SCALE);
    middle.x += fall.face.x * off;
    middle.z += fall.face.z * off;
    // Up the picture, and nearer to the eye than any platform that is passed.
    const rise = 0.5 * (t - (1 - Math.exp(-t * 1.6)) / 1.6);
    middle.y += rise * this.viewDir.y ** -1 * 0.6;
    middle.addScaledVector(this.viewDir, 6);
    const turn = 0.9 * (t - (1 - Math.exp(-t * 2)) / 2);
    this.root.quaternion.setFromAxisAngle(this.viewDir, -turn).multiply(this.tmpQuat.setFromAxisAngle(Y_AXIS, this.facingAngle + 0.2 * t));
    this.root.scale.setScalar(size);
    this.body.rotation.z = 0;
    this.root.position.set(0, -0.5 * size, 0).applyQuaternion(this.root.quaternion).add(middle);
    this.fade(1);
  }

  // A long way down: tips flat on the front or the back and stays so, smaller and smaller.
  poseDrop(fall, depth) {
    this.body.rotation.z = 0;
    const u = Math.min(1, (fall.t - fall.hang) / (fall.thud - fall.hang));
    const way = fall.kind === 'edge' ? 1 : -1;
    const from = fall.kind === 'edge' ? 0.22 : 0.14;
    const flat = 1.25 + 0.06 * Math.sin(fall.t * 9);
    this.root.rotation.z = way * (from + (flat - from) * (1 - Math.exp(-(fall.t - fall.hang) * 5)));
    this.body.scale.set(0.94, 1.1, 0.94);
    // Shrinks a little less than the distance would have it, to stay readable.
    const far = 1 / (1 + 0.65 * Math.max(0, depth - (fall.hang ? FALL.dangle + 0.1 : 0)) / fall.vanish);
    this.root.scale.setScalar(Math.max(0.001, KNIGHT_SCALE * far * (1 - u ** 9)));
    this.fade(u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4);
  }

  // The paint is shared by every scene the hero is in, so another may have left it faded. It is looked at each time and
  // never remembered, or a hero who fell at the Daily would be unseen on the road.
  fade(a) {
    this.root.traverse((o) => {
      if (!o.isMesh || o.material.opacity === a) return;
      // Glass is seen through even when nothing fades.
      o.material.transparent = a < 1 || !!o.material.userData.clear;
      o.material.opacity = a;
    });
  }

  // Over the edge or flat on the face, then a hard stop, and there the hero stays.
  poseFall(fall, dt) {
    this.down = fall.t < fall.thud ? 0 : this.down + dt;
    const onBack = fall.kind === 'edge';
    // A face plant tips a little past level: the helm digs in and the heels stay up.
    const flat = onBack ? 1.5 : fall.wet ? -1.35 : -1.72;
    let pitch;
    let thick = 1;
    if (fall.t < fall.hang) {
      const u = fall.t / fall.hang;
      const hit = Math.exp(-fall.t * 16);
      thick = 1 - 0.34 * hit;
      // Clinging on, a slow wobble, and then the balance goes.
      pitch = -0.3 * (1 - hit) * (1 - u * u) + 0.05 * Math.sin(fall.t * 46) + 0.22 * u * u * u;
    } else if (fall.t < fall.thud) {
      const u = (fall.t - fall.hang) / (fall.thud - fall.hang);
      const from = onBack ? 0.22 : -0.14;
      pitch = from + (flat - from) * (onBack ? u * u : u * (0.4 + 0.6 * u));
    } else if (fall.wet) {
      // Head first and still tipping, or feet up last if it was over backwards.
      pitch = flat + (onBack ? 0.7 : -0.35) * Math.min(1, this.down * 1.4);
    } else {
      const t = this.down;
      // Flattened by the blow, and one small twitch of the heels.
      thick = 1 - 0.46 * Math.exp(-t * 13) * Math.cos(t * 26);
      const kick = t > 0.34 && t < 0.6 ? Math.sin(((t - 0.34) / 0.26) * Math.PI * 2) * 0.05 : 0;
      pitch = flat + (onBack ? -kick : kick);
    }
    const wide = 1 / Math.sqrt(thick);
    this.body.scale.set(thick, wide, wide);
    this.body.rotation.z = 0;
    this.root.rotation.z = pitch;
    // Rest on whatever is lowest at this angle, so nothing sinks into the ground.
    const u = fall.t < fall.hang ? 0 : Math.min(1, (fall.t - fall.hang) / (fall.thud - fall.hang));
    this.root.position.y += u * this.clearance(pitch, thick, wide) * KNIGHT_SCALE;
    if (fall.wet && fall.t >= fall.thud) {
      // In with the speed of the fall, held up for a blink, then down and gone.
      const t = Math.min(1.5, this.down);
      this.root.position.y -= 0.42 * (1 - Math.exp(-t * 16)) + 2.6 * Math.max(0, t - 0.08) ** 1.5;
    }
  }

  // How far the figure reaches below its feet when tipped over by `pitch`.
  clearance(pitch, sx, sy) {
    const g = this.model && this.model.geometry;
    if (!g) return 0.3 * Math.abs(Math.sin(pitch));
    const p = g.attributes.position;
    const soft = g.attributes.soft;
    const s = Math.sin(pitch) * sx;
    const c = Math.cos(pitch) * sy;
    let low = 0;
    // Cloth folds flat under a body, so the plume and cape do not prop it up.
    for (let i = 0; i < p.count; i += 2) {
      if (soft.getX(i) > 0.05 || soft.getY(i) > 0.05) continue;
      low = Math.min(low, p.getX(i) * s + p.getY(i) * c);
    }
    return -low - 0.02;
  }

  // Wind and inertia on the soft parts: plume, cape, free arm, pennon.
  updateCloth(sim, dt, now) {
    if (this.pennon) wavePennon(this.pennon, now);
    if (!this.model) return;
    const air = this.afloat ? 0.55 : inAir(sim) || (sim.mode === 'falling' && sim.fall.drop) ? 1 : 0.8 * (this.gust || 0);
    const land = this.landT < 0.5 ? Math.exp(-this.landT * 9) * Math.cos(this.landT * 30) : 0;
    const { uTime, uAir, uLand, uArm, uOut } = this.model.sway;
    uTime.value = now % 600;
    uAir.value += (air - uAir.value) * (1 - Math.exp(-dt * 16));
    const [back, out] = this.skin.swing || SWING;
    const swing = 1 - Math.exp(-dt * 14);
    // The free hand holds the horse's stick. Without a horse the arm swings.
    const holds = this.riding && !isDown(sim);
    const [ahead, inward] = this.skin.rein || REIN;
    uArm.value += ((holds ? ahead : -THREE.MathUtils.degToRad(back) * air) - uArm.value) * swing;
    uOut.value += ((holds ? -inward : Math.tan(THREE.MathUtils.degToRad(out)) * air) - uOut.value) * swing;
    uLand.value = land;
  }

  // Poses the lance arm for the way the lance points: shoulder, elbow, wrist. The fist never
  // moves along the shaft, and the hand goes wherever the arm carries it.
  poseArm() {
    const [shoulder, elbow, wrist] = this.turns;
    const aim = this.tmpDir.copy(this.lanceDir).applyQuaternion(this.tmpQuat.copy(this.body.quaternion).invert());
    // 0 at ease, 1 with the lance level. A hammer also swings the other way, up past its rest.
    const { span } = this.weapon;
    const pitch = (v) => Math.atan2(v.y, v.x);
    const level = span
      ? THREE.MathUtils.clamp((pitch(this.rest) - pitch(aim)) / span, -1, 1)
      : Math.min(1, this.rest.angleTo(aim) / 1.31);
    shoulder.identity().slerp(this.shoulderDown, Math.abs(level));
    if (level < 0) shoulder.invert();
    wrist.setFromAxisAngle(this.wristAxis, WRIST * Math.max(0, level));
    // The elbow takes up whatever the other two leave over.
    elbow.setFromUnitVectors(this.rest, aim).premultiply(this.tmpQuat.setFromAxisAngle(aim, TUCK * Math.max(0, level)));
    elbow.premultiply(this.tmpQuat.copy(shoulder).invert()).multiply(this.tmpQuat.copy(wrist).invert());
    this.hand.copy(this.grip);
    for (let i = 2; i >= 0; i--) {
      const q = this.turns[i];
      this.hand.sub(this.joints[i]).applyQuaternion(q).add(this.joints[i]);
      const s = Math.hypot(q.x, q.y, q.z);
      const turn = this.model.sway.uTurn.value[i];
      if (s < 1e-5) turn.set(0, 0, 1, 0);
      else turn.set(q.x / s, q.y / s, q.z / s, 2 * Math.atan2(s, q.w));
    }
  }

  // The hand rides on the body through every squash and lean, and the lance stays in it.
  updateLance(sim, dt, now) {
    const d = this.tmpDir;
    const { length, hold, rest, fly, strike = STRIKE.slope, aside = STRIKE.aside } = this.weapon;
    const low = this.tilting ? COUCHED.low : this.weapon.low;
    let rate = 9;
    if (sim.mode === 'charging') {
      // Sinks in step with the squat, from wherever it was at the press. Only a full charge
      // brings the point level with the platform top.
      if (!this.lowering) this.lowerFrom.copy(this.lanceDir);
      const c = sim.charge;
      const from = Math.atan2(this.lowerFrom.y, this.lowerFrom.x);
      const to = low ?? -Math.asin((this.hand.y - 0.02) / (length - hold));
      const pitch = from + (to - from) * c;
      d.set(Math.cos(pitch), Math.sin(pitch), this.lowerFrom.z * (1 - c) + (this.tilting ? COUCHED.right * c : 0)).normalize();
      rate = 1000;
    } else if (this.strikeT < STRIKE.till && !isDown(sim)) {
      d.set(1, Math.tan(strike), aside).normalize();
      rate = 34;
    } else if (this.afloat) {
      d.set(0.5, 1, 0.35).normalize();
      rate = 2;
    } else if (sim.fall && isDown(sim)) {
      // On the back it still points at the sky. On the face it drops flat beside the hero.
      if (sim.fall.t < sim.fall.hang) d.set(-0.12, 1, 0.3).normalize();
      else if (sim.fall.kind === 'edge') d.set(1, 0.25, 0.1).normalize();
      else d.set(-0.02, 1, 0.5).normalize();
      rate = 16;
    } else if (inAir(sim)) {
      d.set(1, fly === undefined ? 0.1 : Math.tan(fly), -0.04).normalize();
      rate = 12;
    } else {
      const sway = Math.sin(now * 0.9) * 0.06 + Math.sin(now * 0.37) * 0.04;
      d.set(rest[0] + sway, rest[1], rest[2]).normalize();
    }
    this.lowering = sim.mode === 'charging';
    this.lanceDir.lerp(d, 1 - Math.exp(-dt * rate)).normalize();
    if (this.model) this.poseArm();
    else this.hand.copy(this.grip);
    this.hand.multiply(this.body.scale).applyQuaternion(this.body.quaternion);
    this.lanceButt.copy(this.hand).addScaledVector(this.lanceDir, STRIKE.reach * this.blow() - hold);
    this.lance.position.copy(this.lanceButt);
    this.lance.quaternion.setFromUnitVectors(Y_AXIS, this.lanceDir);
    if (this.pennon) {
      // The painted pennon turns about the shaft so its face is always toward the player.
      const v = this.tmpDir.copy(this.viewDir);
      v.applyQuaternion(this.tmpQuat.copy(this.root.quaternion).invert());
      v.applyQuaternion(this.tmpQuat.copy(this.lance.quaternion).invert());
      this.pennon.rotation.y = Math.atan2(-v.x, -v.z) + 0.3 * Math.sin(now * 0.9);
    }
  }

  // How far out the blow is, 0 to 1.
  blow() {
    if (this.strikeT >= STRIKE.till) return 0;
    return Math.min(1, this.strikeT / STRIKE.up) * Math.min(1, (STRIKE.till - this.strikeT) / 0.16);
  }

  setRally(amount, dt) {
    this.rallyGlow += (amount - this.rallyGlow) * (1 - Math.exp(-dt * 8));
    if (this.model) this.model.material.emissiveIntensity = 0.14 + 0.3 * this.rallyGlow;
  }

  lanceTip(out) {
    out.copy(this.lanceDir).multiplyScalar(this.weapon.length).add(this.lanceButt);
    return this.root.localToWorld(out);
  }
}
