// Renders each hero once into a small transparent PNG for the People screen.
import * as THREE from 'three';
import { buildHero } from './hero.js';

export function renderPortraits(heroes, size = 256) {
  const out = {};
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch { return out; }
  renderer.setSize(size, size, false);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9a7c9', 2.0));
  const sun = new THREE.DirectionalLight('#fff4e0', 1.8); sun.position.set(-2, 4, 5); scene.add(sun);
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  cam.position.set(-1.1, 1.5, 3.9); cam.lookAt(0, 0.82, 0);
  for (const h of heroes) {
    const hero = buildHero(h.look);
    hero.root.rotation.y = -0.3;
    hero.update({ t: 1.3, dt: 0.016, charge: 0, air: -1, wind: 1 });
    scene.add(hero.root);
    renderer.render(scene, cam);
    out[h.id] = renderer.domElement.toDataURL('image/png');
    scene.remove(hero.root);
  }
  renderer.dispose();
  renderer.forceContextLoss?.();
  return out;
}
