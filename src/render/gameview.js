// The playfield: camera, lights, platforms, hero, clouds, ambience and effects.
import * as THREE from 'three';
import { CFG } from '../config.js';
import { WORLDS } from '../data.js';
import { mat, mesh, G, easeOutBack, clamp01 } from './kit.js';
import { buildPlatform } from './platforms.js';
import { buildHero } from './hero.js';
import { createEffects, createAmbience } from './effects.js';

const CAM_OFFSET = new THREE.Vector3(-7, 9.5, 7);
const MENU_OFFSET = new THREE.Vector3(-8.5, 4.6, 8.5);   // lower angle so we can see the hero's face
const camOffset = CAM_OFFSET.clone(), camOffsetGoal = CAM_OFFSET.clone();
const CAM_YAW = Math.atan2(CAM_OFFSET.x, CAM_OFFSET.z); // direction a model must face to look at the camera

export function createGameView(renderer) {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 60);
  const hemi = new THREE.HemisphereLight('#ffffff', '#b9a7c9', 1.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 0.5, far: 30 });
  sun.shadow.bias = -0.002;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.16, color: '#3a2850' }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const fx = createEffects(scene);
  const ambience = createAmbience(scene);

  // drifting clouds
  const clouds = [];
  const cloudMat = mat('#ffffff', { transparent: true, opacity: 0.7 });
  for (let i = 0; i < 7; i++) {
    const c = new THREE.Group();
    const n = 3 + (i % 3);
    for (let j = 0; j < n; j++) c.add(mesh(G.sphere(0.35 + Math.random() * 0.3, 10, 8), cloudMat, { x: j * 0.45 - n * 0.2, y: Math.random() * 0.15, z: (Math.random() - 0.5) * 0.3, s: [1, 0.7, 1], shadow: false }));
    c.position.set((Math.random() - 0.5) * 20, -1.2 - Math.random() * 1.5, (Math.random() - 0.5) * 20);
    c.scale.setScalar(0.8 + Math.random() * 0.6);
    c.userData.speed = 0.15 + Math.random() * 0.2;
        scene.add(c); clouds.push(c);
  }

  const plats = new Map();
  let hero = null, heroLook = null;
  const camTarget = new THREE.Vector3(0, 0.8, 0);
  const camGoal = new THREE.Vector3(0, 0.8, 0);
  let zoom = 1, zoomGoal = 1;
  let worldIdx = 0;
  let viewH = 10, aspect = 0.5;
  let menuMode = true;

  function resize(w, h) {
    aspect = w / h;
    viewH = aspect < 0.8 ? 10.5 : 8.5;
    camera.left = -viewH * aspect / 2; camera.right = viewH * aspect / 2;
    camera.top = viewH / 2; camera.bottom = -viewH / 2;
    camera.updateProjectionMatrix();
  }

  function setHero(look) {
    if (hero) scene.remove(hero.root);
    heroLook = look;
    hero = buildHero(look);
    scene.add(hero.root);
    return hero;
  }

  function clearPlatforms() {
    for (const p of plats.values()) scene.remove(p.group);
    plats.clear();
    fx.clear();
  }

  function addPlatform(p, drop = false) {
    if (plats.has(p.i)) return plats.get(p.i);
    const v = buildPlatform(p, WORLDS[p.world]);
    v.dropT = drop ? 0 : 1;
    scene.add(v.group);
    plats.set(p.i, v);
    return v;
  }

  function setWorld(i, instant = false) {
    worldIdx = i;
    const w = WORLDS[i];
    const root = document.documentElement.style;
    root.setProperty('--sky1', w.sky[0]); root.setProperty('--sky2', w.sky[1]);
    if (instant) document.documentElement.classList.add('no-sky-anim');
    else document.documentElement.classList.remove('no-sky-anim');
    ambience.setKind(w.particle);
    hemi.intensity = 1.6 * w.light;
    sun.intensity = 2.0 * w.light;
    sun.color.set(i === 9 ? '#c9d4ff' : i === 5 ? '#ffd2b0' : '#fff4e0');
  }

  const view = {
    scene, camera, fx, CAM_YAW,
    get hero() { return hero; },
    plats,
    resize,
    setHero,
    setWorld,
    get world() { return worldIdx; },

    /** Main-menu framing: one pedestal, the hero facing us. */
    showMenu(look) {
      menuMode = true;
      clearPlatforms();
      setHero(look);
      const ped = addPlatform({ i: -1, x: 0, z: 0, half: 0.8, kind: 'cyl', type: 'pillar', world: worldIdx, variant: 3 });
      hero.root.position.set(0, ped.topY(), 0);
      hero.root.rotation.y = CAM_YAW;
      camGoal.set(0, aspect > 1 ? 1.75 : 1.45, 0); camTarget.copy(camGoal);
      zoomGoal = zoom = 1.9;
      camOffsetGoal.copy(MENU_OFFSET); camOffset.copy(MENU_OFFSET);
    },

    startRun(run, look) {
      menuMode = false;
      clearPlatforms();
      setHero(look);
      for (let i = 0; i <= Math.min(run.platforms.length - 1, 2); i++) addPlatform(run.platforms[i]);
      const p0 = run.platforms[0];
      hero.root.position.set(p0.x, CFG.platformTop, p0.z);
      view.faceToward(run.platforms[1]);
      setWorld(p0.world, true);
      zoomGoal = 1;
      camOffsetGoal.copy(CAM_OFFSET); camOffset.copy(CAM_OFFSET);
      view.frame(run, true);
    },

    focusPoint(p) { camGoal.set(p.x, 0.6, p.z); },

    faceToward(p) {
      const from = hero.root.position;
      hero.root.rotation.y = Math.atan2(p.x - from.x, p.z - from.z);
    },

    frame(run, instant = false) {
      const n = run.next();
      const x = (run.pos.x + n.x) / 2, z = (run.pos.z + n.z) / 2;
      camGoal.set(x, 0.8, z);
      if (instant) { camTarget.copy(camGoal); zoom = zoomGoal; }
    },

    /** keep 2 behind, current, and 2 ahead */
    syncPlatforms(run) {
      for (let i = Math.max(0, run.index - 2); i <= run.index + 2; i++) {
        if (run.platforms[i] && !plats.has(i)) addPlatform(run.platforms[i], i > run.index);
      }
      for (const [i, v] of plats) if (i < run.index - 3) { scene.remove(v.group); plats.delete(i); }
    },

    plat(i) { return plats.get(i); },

    project(v3, out = { x: 0, y: 0 }) {
      const v = v3.clone().project(camera);
      const el = renderer.domElement;
      out.x = (v.x * 0.5 + 0.5) * el.clientWidth;
      out.y = (-v.y * 0.5 + 0.5) * el.clientHeight;
      return out;
    },

    headLookYaw() { return hero ? clampAngle(CAM_YAW - hero.root.rotation.y, 1.1) : 0; },

    update(t, dt, heroState, settings) {
      const reduced = settings.reducedMotion;
      const wind = reduced ? 0.4 : 1 + Math.sin(t * 0.37) * 0.35;
      for (const v of plats.values()) {
        if (v.dropT < 1) {
          v.dropT = Math.min(1, v.dropT + dt * 2.6);
          const e = reduced ? 1 : easeOutBack(v.dropT);
          v.group.position.y = (1 - e) * 2.5;
          v.group.scale.setScalar(0.4 + 0.6 * clamp01(v.dropT * 2));
        }
        v.update(t, dt, wind);
      }
      if (hero) hero.update({ t, dt, wind, reduced, ...heroState });
      if (menuMode && hero) hero.root.rotation.y = CAM_YAW + 0.45 + Math.sin(t * 0.6) * 0.2;

      for (const c of clouds) {
        c.position.x += c.userData.speed * dt * wind;
        if (c.position.x - camTarget.x > 12) { c.position.x = camTarget.x - 12; c.position.z = camTarget.z + (Math.random() - 0.5) * 18; }
        if (Math.abs(c.position.z - camTarget.z) > 12) c.position.z = camTarget.z + (Math.random() - 0.5) * 18;
        if (c.position.x - camTarget.x < -14) c.position.x = camTarget.x + 10;
      }

      const k = 1 - Math.pow(0.02, dt);
      camTarget.lerp(camGoal, k);
      zoom += (zoomGoal - zoom) * k;
      camera.zoom = zoom;
      camOffset.lerp(camOffsetGoal, k);
      camera.position.copy(camTarget).add(camOffset);
      camera.lookAt(camTarget);
      camera.updateProjectionMatrix();
      sun.position.copy(camTarget).add(new THREE.Vector3(-4, 10, 3));
      sun.target.position.copy(camTarget);
      ground.position.set(camTarget.x, 0, camTarget.z);
      ambience.update(t, dt, camTarget, wind, reduced);
      fx.update(dt);
    },
    render() { renderer.render(scene, camera); },
  };
  return view;
}

function clampAngle(a, lim) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return Math.max(-lim, Math.min(lim, a));
}
