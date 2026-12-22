import * as THREE from 'three';
import { Knight } from './knight.js';

const IDLE = { mode: 'idle', charge: 0, facing: { x: 0.86, z: 0.51 }, hop: { t: 0, T: 1 } };

// Renders each hero once, in colour and as a dark silhouette, using the same models as play.
// Returns data URLs so the People list stays plain DOM.
export function renderPortraits(heroes, armor) {
  const out = {};
  let renderer;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 168;
    canvas.height = 208;
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(168, 208, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xfff4e6, 0x8a8478, 1.8));
    const sun = new THREE.DirectionalLight(0xffe9c7, 2.2);
    sun.position.set(2, 4, 3);
    scene.add(sun);
    const cam = new THREE.OrthographicCamera(-0.92, 0.92, 1.14, -1.14, 0.1, 50);
    cam.position.set(5, 2.6, 5);
    cam.lookAt(0, 0.95, 0);
    const pos = new THREE.Vector3();
    for (const h of heroes) {
      const k = new Knight(h.skin);
      k.setArmor(new THREE.Color(armor));
      for (let i = 0; i < 40; i++) k.update(IDLE, pos, 1 / 30, 1.2);
      scene.add(k.root);
      renderer.render(scene, cam);
      const color = canvas.toDataURL('image/png');
      k.setSilhouette('#2B2622');
      renderer.render(scene, cam);
      const dark = canvas.toDataURL('image/png');
      scene.remove(k.root);
      k.root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      out[h.id] = { color, dark };
    }
  } catch (e) {
    /* WebGL unavailable: the list falls back to names only */
  }
  if (renderer) {
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  }
  return out;
}
