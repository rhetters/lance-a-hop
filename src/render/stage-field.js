import * as THREE from 'three';
import { SCENE } from '../data/config.js';
import { gatherFrom } from '../data/heroes.js';
import { put } from './field.js';
import { Knight } from './knight.js';

const BESIDE = [[-0.45, 0, 0.1], [0.45, 0, 0.1], [0, 0, 0.45]];
const STANDS = ['idle', 'charging', 'landing', 'grail'];

// A race on a stage of the quest. The road itself is drawn as in the quest, by scene.js, for the hero or for the friend
// that is looked at. The others are put in beside them. It answers to the same words as CourseField.
export class StageField {
  constructor(view) {
    this.view = view;
    this.run = null;
    this.watch = null;
    this.company = [];
    this.extras = [];
    this.heroes = [];
    this.shown = null;
    this.v = new THREE.Vector3();
  }

  fresh(hero) {
    this.hero = hero;
    this.run = null;
    this.shown = null;
    // Nothing is gathered in a race.
    this.view.setGather(gatherFrom([]));
  }

  bring(heroes) {
    this.heroes = heroes;
  }

  // The road belongs to the quest again.
  away() {
    for (const x of this.extras) x.knight.root.visible = x.shade.visible = false;
  }

  extra(i) {
    if (!this.extras[i]) {
      const { scene, knight, knightShadow } = this.view;
      const it = { knight: new Knight(), shade: new THREE.Mesh(knightShadow.geometry, knightShadow.material.clone()), at: new THREE.Vector3(), run: null };
      it.knight.viewDir.copy(knight.viewDir);
      it.shade.renderOrder = 3;
      it.shade.material.opacity = 0.6;
      it.shade.scale.setScalar(0.6);
      scene.add(it.knight.root, it.shade);
      this.extras[i] = it;
    }
    return this.extras[i];
  }

  heroOf(run) {
    return run === this.run ? this.hero : this.heroes[this.company.findIndex((c) => c.run === run)];
  }

  // The way a hero falls depends on what is about: water, the edge of the sky, and things not to lie in.
  settle(run) {
    const { painted } = this.view;
    run.sim.solids = () => this.view.solids();
    run.sim.river = (x, z) => painted.river(x, z);
    run.sim.sky = (x, z) => painted.ground.sky(x, z);
  }

  look(run, first) {
    const { view } = this;
    this.shown = run;
    view.setHero(this.heroOf(run));
    if (first) view.onEvent({ type: 'reset' }, run.sim);
    else {
      view.effects.stars();
      view.splash.stop();
      view.holdCamera = false;
      view.knight.onReset();
      view.snapCamera(run.sim);
    }
  }

  onEvent(e) {
    if (this.shown === this.run && this.run) this.view.onEvent(e, this.run.sim);
  }

  onRival(i, e) {
    const { run } = this.company[i] || {};
    if (run && run === this.shown) return void this.view.onEvent(e, run.sim);
    const it = run && this.extras.find((x) => x.run === run);
    if (!it) return;
    if (e.type === 'release') it.knight.onRelease();
    if (e.type === 'land') it.knight.onLand(e.kind === 'perfect');
    if (e.type === 'joined') it.knight.onLand(false);
    if (e.type === 'relay') {
      it.knight.onReset();
      it.knight.onRelease();
    }
  }

  // Everyone but the one the eye follows.
  drawOthers(alpha, dt, now) {
    const all = this.company.filter((c) => c.run !== this.shown);
    if (this.shown !== this.run) all.push({ run: this.run, alpha, hidden: false });
    for (let i = 0; i < Math.max(all.length, this.extras.length); i++) {
      const it = this.extra(i);
      const c = all[i];
      it.knight.root.visible = it.shade.visible = !!c && !c.hidden;
      if (!c || c.hidden) {
        it.run = null;
        continue;
      }
      const { sim } = c.run;
      if (it.run !== c.run) {
        it.run = c.run;
        const hero = this.heroOf(c.run);
        it.knight.setSkin(hero.skin, hero.id);
        it.knight.onReset();
      }
      const stands = STANDS.includes(sim.mode);
      it.at.lerpVectors(sim.prev, sim.pos, c.run.over ? 1 : c.alpha).add(put(this.v, ...BESIDE[i]));
      const low = stands ? -sim.sunk() : 0;
      it.at.y += low;
      it.knight.update(sim, it.at, dt, now);
      const { fall } = sim;
      if (sim.mode === 'falling' && fall?.drop && fall.t >= fall.hang) {
        // A long way down, as in scene.js.
        const deep = Math.max(0, -it.at.y);
        it.knight.root.position.y += deep - deep / (1 + deep / fall.vanish);
      }
      it.shade.visible = stands || (sim.mode === 'falling' && !fall.drop && !fall.wet);
      it.shade.position.set(it.at.x, stands ? low + 0.02 : SCENE.hazardY + 0.02, it.at.z);
    }
  }

  over(i) {
    const { run } = this.company[i] || {};
    const it = run && this.extras.find((x) => x.run === run && x.knight.root.visible);
    // The name of the one who is looked at stands over the hero in the middle.
    const at = it ? it.at : run === this.shown && run ? this.view.knight.root.position : null;
    return this.above(at);
  }

  // Over the one in the middle.
  overHero() {
    return this.above(this.view.knight.root.position);
  }

  above(at) {
    if (!at) return null;
    const { camera, canvas, up } = this.view;
    const v = this.v.copy(at).addScaledVector(up, 1.75).project(camera);
    if (Math.abs(v.x) > 1.05 || Math.abs(v.y) > 0.98) return null;
    const wide = canvas.clientWidth;
    return { x: Math.max(62, Math.min(wide - 62, (v.x * 0.5 + 0.5) * wide)), y: (-v.y * 0.5 + 0.5) * canvas.clientHeight };
  }

  // The road is measured together with the quest's own.
  resize() {}

  render(run, dt, now, alpha = 1) {
    const first = this.run !== run;
    if (first) {
      this.run = run;
      this.settle(run);
      for (const c of this.company) this.settle(c.run);
    }
    const eyed = this.watch || run;
    if (first || this.shown !== eyed) this.look(eyed, first);
    this.drawOthers(alpha, dt, now);
    const a = eyed === run ? alpha : this.company.find((c) => c.run === eyed)?.alpha ?? 1;
    // The panel covers the foot of the screen for whoever is in.
    this.view.render(eyed.sim, eyed.over ? 1 : a, dt, now, run.over || eyed.sim.mode === 'asking');
  }
}
