import * as THREE from 'three';
import { CAMERA, SCENE } from '../data/config.js';
import { DAILY } from '../data/dailies.js';
import { mulberry32 } from '../sim/rng.js';
import { ROAD, dressRoad } from './course-road.js';
import { River } from './course-river.js';
import { Tourney } from './course-tourney.js';
import { Tower } from './course-tower.js';
import { Field, SLOPE, put } from './field.js';
import { hobbyHorse } from './hobby-horse.js';
import { Knight } from './knight.js';
import { Splash } from './splash.js';

// Across the screen, up, and up the field.
const BESIDE = [[-0.5, 0, 0.12], [0.5, 0, 0.12], [0, 0, 0.5]];

// The Daily's courses but for The Targets, seen by the road's camera. What each is made of is in its own file:
// the tower, the river, the track, and the path that stands along a road.
export class CourseField extends Field {
  constructor(view, course) {
    super(view);
    this.id = course.id;
    this.still = () => view.reduceMotion;
    this.focus = new THREE.Vector3();
    this.at = new THREE.Vector3();
    // Where whoever the eye follows is.
    this.lead = new THREE.Vector3();
    this.to = new THREE.Vector3();
    this.splash = new Splash(this.scene, this.facing, this.up);
    this.run = null;
    this.floor = SCENE.hazardY;
    // What stays when another course is laid out.
    this.own = new Set(this.scene.children);
    this.dressed = [];
    this.haze = this.scene.fog.far;
    this.turf = this.grass.material;
    this.build();
    // The friends in a race: their heroes, and where each run stands.
    this.others = [];
    this.company = [];
    // A friend to look at instead of the hero, once the hero is in.
    this.watch = null;
    if (this.id === 'race') this.knight.mount(hobbyHorse(0));
  }

  build() {
    const Part = { tower: Tower, logs: River, race: Tourney }[this.id];
    this.part = Part ? new Part(this) : null;
  }

  // Takes down the course of the last race. The track with the horses changes by itself.
  clear() {
    for (const thing of this.dressed) {
      this.scene.remove(thing);
      thing.traverse(({ geometry, material }) => {
        geometry?.dispose();
        if (material?.map?.isCanvasTexture) material.map.dispose();
      });
    }
    this.standing = [];
    this.scene.fog.far = this.haze;
    Object.assign(this.grass, { visible: true, material: this.turf });
    this.grass.scale.setScalar(1);
    this.build();
  }

  // Heroes to ride along. They are kept, as a figure takes a while to make.
  bring(heroes) {
    while (this.others.length < heroes.length) {
      const knight = new Knight();
      if (this.id === 'race') knight.mount(hobbyHorse(this.others.length + 1));
      knight.viewDir.copy(this.near);
      this.scene.add(knight.root);
      const shade = this.shade();
      this.own.add(knight.root).add(shade);
      this.others.push({ knight, shade, at: new THREE.Vector3(), id: null });
    }
    this.others.forEach((o, i) => {
      const hero = heroes[i];
      if (hero && o.id !== hero.id) {
        o.id = hero.id;
        o.knight.setSkin(hero.skin, hero.id);
      }
      o.knight.onReset();
    });
  }

  // A carrot eaten, with gold for a perfect landing and no ring. The faster the horse, the more sand flies up.
  crunch({ index, kind, x, z }) {
    if (kind === 'same') return;
    this.part.eat(index);
    if (kind === 'perfect') this.part.hail(index === DAILY.last ? 1 : 0.35);
    else if (index === DAILY.last) this.part.hail(1);
    this.effects.puff(x, 0.35, z, '#F58A2A', 7, 1.7, 0.08, 2.2, 0.45);
    if (kind === 'perfect') this.effects.puff(x, 0.5, z, '#FFD65A', 9, 2.4, 0.09, 3, 0.6);
    if (this.run.speed > 1.6) this.effects.puff(x, 0, z, '#D9B06C', 8, 2.2, 0.1, 1.5, 0.5);
  }

  onRival(i, e) {
    const { knight } = this.others[i];
    if (e.type === 'release') knight.onRelease();
    if (e.type === 'land') knight.onLand(e.kind === 'perfect');
    if (e.type === 'rise') knight.onReset();
  }

  // A little to the side of the middle, so that everybody can be seen on one platform.
  drawOthers(run, dt, now) {
    this.others.forEach((o, i) => {
      const it = this.company[i];
      o.knight.root.visible = o.shade.visible = !!it && !it.hidden;
      if (!o.shade.visible) return;
      this.between(o.at, it.run, it.alpha);
      const high = o.at.y;
      let seen = it.run;
      if (this.id === 'tower') seen = this.part.place(it.run, o.at, i + 1);
      else {
        // They are shown a little late, and meanwhile the logs have gone on.
        if (this.id === 'logs') o.at.add(this.part.gone(this.v, it.run, (this.watch || run).ticks));
        o.at.add(put(this.v, ...BESIDE[i]));
      }
      o.knight.update(seen, o.at, dt, now);
      o.shade.visible = it.run.mode !== 'falling' && this.id !== 'lantern';
      o.shade.position.set(o.at.x, o.at.y - high + 0.03, o.at.z);
      o.shade.material.opacity = 0.5;
    });
  }

  // Where a hero is between two ticks.
  between(out, { pos, prev, over, ticks }, alpha) {
    if (over || !ticks) out.copy(pos);
    else out.lerpVectors(prev, pos, alpha);
  }

  // Where on the screen a friend's name goes, or null if they are out of sight.
  over(i) {
    const v = this.w.copy(this.others[i].at).addScaledVector(this.up, 1.75).project(this.camera);
    if (!this.others[i].knight.root.visible || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 0.98) return null;
    const wide = this.canvas.clientWidth;
    return { x: Math.max(62, Math.min(wide - 62, (v.x * 0.5 + 0.5) * wide)), y: (-v.y * 0.5 + 0.5) * this.canvas.clientHeight };
  }

  fresh(hero) {
    if (this.heroId !== hero.id) {
      this.heroId = hero.id;
      this.knight.setSkin(hero.skin, hero.id);
    }
    this.knight.onReset();
    this.effects.stars();
    this.splash.stop();
    this.shake = 0;
    this.run = null;
  }

  // A course is laid out once its run is known, and again when it changes.
  lay(run) {
    this.run = run;
    if (this.laid !== run.seed) {
      if (this.laid !== undefined && this.id !== 'race') this.clear();
      this.laid = run.seed;
      const rng = mulberry32(run.seed ^ 0x5eed);
      if (this.part) this.part.lay(run, rng);
      else this.road = dressRoad(this, run, rng, ROAD[this.id]);
      this.dressed = this.scene.children.filter((c) => !this.own.has(c));
    }
    this.look(run, 1);
  }

  // Where the eye rests: between the hero and what comes next.
  look(hero, k) {
    const run = this.watch || hero;
    if (this.part?.still) this.focus.copy(this.part.still);
    else {
      const next = run.list[Math.min(DAILY.last, run.cur + 1)];
      const { x, z } = run.pos;
      if (this.id === 'logs') this.to.set(x, 0, z).addScaledVector(put(this.v, 0, 0, 1), 1.9);
      else this.to.set(x + (next.x - x) * CAMERA.followFraction, 0, z + (next.z - z) * CAMERA.followFraction).addScaledVector(put(this.v, 0, 0, 1), this.watch ? (-0.3 * this.tall) / SLOPE : 0.8);
      // Down the middle of the track, so that both stands stay in sight.
      if (this.id === 'race') {
        const off = (this.to.x + this.to.z) * 0.5 * 0.88;
        this.to.x -= off;
        this.to.z -= off;
      }
      this.focus.lerp(this.to, k);
    }
  }

  resize() {
    super.resize(this.id === 'race' ? 0.95 : 1);
    if (this.run) this.lookFrom(0);
  }

  lookFrom(jolt) {
    super.lookFrom(jolt);
    this.grass.position.y = this.floor;
  }

  // Where the hero is on the screen, a little above the head.
  spot() {
    const v = this.w.copy(this.at).addScaledVector(this.up, 1.1).project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * this.canvas.clientWidth, y: (-v.y * 0.5 + 0.5) * this.canvas.clientHeight };
  }

  // The platform under the hero, for the rings that spread over it.
  under() {
    return { x: this.at.x, z: this.at.z, r: this.id === 'logs' ? 0.9 : this.run.list[this.run.cur].r };
  }

  levelUp() {
    this.effects.levelUp(this.under());
  }

  onEvent(e) {
    if (e.type === 'release') this.knight.onRelease();
    if (e.type === 'land') {
      this.knight.onLand(e.kind === 'perfect');
      const { x, z } = this.id === 'tower' ? this.part.hero : e;
      this.effects.puff(x, 0, z, this.id === 'logs' ? '#DFF3F0' : '#D9C39A', 6, 1.3, 0.07, 0.5, 0.35);
      if (this.id === 'race') this.crunch(e);
      else if (e.kind === 'perfect') this.perfect = true;
    }
    if (e.type === 'trip') this.effects.puff(e.x, 0, e.z, '#D9B06C', 10, 1.8, 0.13, 0.9, 0.55);
    if (e.type === 'splash') {
      const [x, z] = [e.x + e.hx * 0.6, e.z + e.hz * 0.6];
      this.shake = 1;
      if (e.wet) {
        this.splash.start(x, z);
        this.splash.at.y = this.part.level + 0.03;
      } else {
        this.effects.puff(x, SCENE.hazardY, z, '#C9B183', 9, 1.6, 0.13, 1.1, 0.6);
        this.effects.stars(x, SCENE.hazardY + 0.55, z);
      }
    }
    if (e.type === 'rise') {
      this.effects.stars();
      this.splash.stop();
      this.knight.onReset();
      this.effects.puff(e.x, 0, e.z, '#FFF3B8', 10, 1.6, 0.1, 1.6, 0.5);
    }
  }

  render(run, dt, now, alpha = 1) {
    if (this.run !== run) this.lay(run);
    this.between(this.at, run, alpha);
    this.lead.copy(this.at);
    const eyed = this.watch || run;
    if (this.watch) this.between(this.lead, this.watch, this.company.find((c) => c.run === this.watch)?.alpha ?? 1);
    // The tower turns under a hero who stays in one place.
    let seen = run;
    if (this.id === 'tower') {
      const first = this.part.see(eyed, this.lead);
      if (this.watch) seen = this.part.place(run, this.at, 0);
      else {
        seen = first;
        this.at.copy(this.lead);
      }
    }
    this.knight.update(seen, this.at, dt, now);
    if (this.perfect) {
      this.effects.perfect(this.under(), '#FFFFFF');
      this.perfect = false;
    }
    const lying = run.mode === 'falling' || run.mode === 'results';
    this.heroShade.visible = !lying && this.id !== 'lantern' && !(this.watch && this.id === 'tower');
    this.heroShade.position.set(this.at.x, 0.03, this.at.z);
    this.heroShade.scale.set(1.1, 1, 1.1);
    this.heroShade.material.opacity = 0.7 * Math.max(0.3, 1 - this.at.y * 0.3);
    this.drawOthers(run, dt, now);
    this.look(run, 1 - Math.exp(-dt / CAMERA.responseTime * 1.6 * Math.sqrt(eyed.speed || 1)));
    // The faster, the more the rider shines.
    if (this.id === 'race') this.knight.setRally(Math.min(1, (run.speed - 1) / 2), dt);
    if (this.id === 'race') this.part.update(eyed, dt, now, !this.watch);
    else this.part?.update(eyed, dt, now, alpha);
    this.road?.update(eyed, dt, now);
    this.splash.update(dt);
    this.shape();
    this.finish(dt, now);
  }
}
