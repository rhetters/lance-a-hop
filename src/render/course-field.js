import * as THREE from 'three';
import { CAMERA, SCENE } from '../data/config.js';
import { DAILY } from '../data/dailies.js';
import { mulberry32 } from '../sim/rng.js';
import { ROAD, dressRoad } from './course-road.js';
import { River } from './course-river.js';
import { Tower } from './course-tower.js';
import { Field, put } from './field.js';
import { Splash } from './splash.js';

// The Daily's five courses, seen by the road's camera. What each is made of is in its own file: the tower, the river,
// and the three that stand along a road.
export class CourseField extends Field {
  constructor(view, course) {
    super(view);
    this.id = course.id;
    this.still = () => view.reduceMotion;
    this.focus = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.to = new THREE.Vector3();
    this.splash = new Splash(this.scene, this.facing, this.up);
    this.run = null;
    this.floor = SCENE.hazardY;
    const parts = { tower: Tower, logs: River }[course.id];
    this.part = parts ? new parts(this) : null;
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
      this.laid = run.seed;
      const rng = mulberry32(run.seed ^ 0x5eed);
      if (this.part) this.part.lay(run, rng);
      else this.road = dressRoad(this, run, rng, ROAD[this.id]);
    }
    this.look(run, 1);
  }

  // Where the eye rests: between the hero and what comes next.
  look(run, k) {
    if (this.part?.still) this.focus.copy(this.part.still);
    else {
      const next = run.list[Math.min(DAILY.last, run.cur + 1)];
      const { x, z } = run.pos;
      if (this.id === 'logs') this.to.set(x, 0, z).addScaledVector(put(this.v, 0, 0, 1), 1.9);
      else this.to.set(x + (next.x - x) * CAMERA.followFraction, 0, z + (next.z - z) * CAMERA.followFraction).addScaledVector(put(this.v, 0, 0, 1), 0.8);
      this.focus.lerp(this.to, k);
    }
  }

  resize() {
    super.resize();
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
      if (e.kind === 'perfect') this.perfect = true;
    }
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
      this.knight.onReset();
      this.effects.puff(e.x, 0, e.z, '#FFF3B8', 10, 1.6, 0.1, 1.6, 0.5);
    }
  }

  render(run, dt, now, alpha = 1) {
    if (this.run !== run) this.lay(run);
    const { pos, prev } = run;
    this.at.set(prev.x + (pos.x - prev.x) * alpha, prev.y + (pos.y - prev.y) * alpha, prev.z + (pos.z - prev.z) * alpha);
    if (run.over || !run.ticks) this.at.copy(pos);
    // The tower turns under a hero who stays in one place.
    const seen = this.part?.see ? this.part.see(run, this.at) : run;
    this.knight.update(seen, this.at, dt, now);
    if (this.perfect) {
      this.effects.perfect(this.under(), '#FFFFFF');
      this.perfect = false;
    }
    const lying = run.mode === 'falling' || run.mode === 'results';
    this.heroShade.visible = !lying && this.id !== 'lantern';
    this.heroShade.position.set(this.at.x, 0.03, this.at.z);
    this.heroShade.scale.set(1.1, 1, 1.1);
    this.heroShade.material.opacity = 0.7 * Math.max(0.3, 1 - this.at.y * 0.3);
    this.look(run, 1 - Math.exp(-dt / CAMERA.responseTime * 1.6));
    this.part?.update(run, dt, now, alpha);
    this.road?.update(run, dt, now);
    this.splash.update(dt);
    this.shape();
    this.finish(dt, now);
  }
}
