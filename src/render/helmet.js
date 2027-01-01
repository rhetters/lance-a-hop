import * as THREE from 'three';

// The glass dome a hero wears in space, over a golden collar.
const VERT = `
  varying vec3 vN;
  void main() {
    vN = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

// Clear in the middle, bright round the rim, with the light of a window at the upper left.
const FRAG = `
  varying vec3 vN;
  void main() {
    vec3 n = normalize(vN);
    float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.2);
    float spot = smoothstep(0.32, 0.2, length((n.xy - vec2(-0.46, 0.5)) * vec2(1.0, 0.7)));
    float small = smoothstep(0.1, 0.06, length(n.xy - vec2(-0.12, 0.72)));
    vec3 col = mix(vec3(0.62, 0.85, 1.0), vec3(1.0), max(rim * 0.6, max(spot, small)));
    gl_FragColor = vec4(col, clamp(0.13 + rim * 0.75 + spot * 0.6 + small * 0.6, 0.0, 0.95));
    #include <colorspace_fragment>
  }`;

export function createHelmet() {
  const group = new THREE.Group();
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(1, 36, 24),
    new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false }),
  );
  glass.material.userData.clear = true;
  glass.renderOrder = 6;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.085, 10, 36).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#E9B44A' }));
  collar.position.y = -0.76;
  group.add(glass, collar);
  group.visible = false;
  return group;
}
