import * as THREE from 'three';
import { disposeScene } from './sceneDispose';

export function mountHomePreview(container: HTMLElement) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 0.05, 5.4);
  camera.lookAt(0, -0.15, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.className = 'home-model-canvas';
  container.appendChild(renderer.domElement);

  const figure = new THREE.Group();
  scene.add(figure);

  const stone = new THREE.MeshStandardMaterial({
    color: 0xb8c1d4,
    roughness: 0.52,
    metalness: 0.18,
    flatShading: true,
  });
  const stoneDark = new THREE.MeshStandardMaterial({
    color: 0x707b92,
    roughness: 0.7,
    metalness: 0.1,
    flatShading: true,
  });
  const groove = new THREE.MeshStandardMaterial({
    color: 0x394154,
    roughness: 0.9,
    metalness: 0,
  });

  function add(geometry: THREE.BufferGeometry, material: THREE.Material, position: [number, number, number], scale?: [number, number, number]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    if (scale) mesh.scale.set(...scale);
    figure.add(mesh);
    return mesh;
  }

  // Faceted head and jaw block.
  add(new THREE.IcosahedronGeometry(1, 2), stone, [0, 0.34, 0], [0.72, 0.92, 0.66]);
  add(new THREE.IcosahedronGeometry(0.72, 1), stone, [0, -0.2, 0.08], [0.92, 0.72, 0.78]);

  // Brow ridge, eyes, nose, and mouth groove.
  add(new THREE.BoxGeometry(1.02, 0.13, 0.2), stoneDark, [0, 0.47, 0.56]);
  add(new THREE.SphereGeometry(0.1, 12, 8), groove, [-0.28, 0.24, 0.6], [1, 0.55, 0.35]);
  add(new THREE.SphereGeometry(0.1, 12, 8), groove, [0.28, 0.24, 0.6], [1, 0.55, 0.35]);
  const nose = add(new THREE.ConeGeometry(0.12, 0.42, 4), stone, [0, 0.08, 0.66]);
  nose.rotation.x = Math.PI / 2;
  add(new THREE.BoxGeometry(0.42, 0.035, 0.06), groove, [0, -0.3, 0.6]);

  // Ears, neck, shoulders, and plinth.
  add(new THREE.SphereGeometry(0.2, 12, 8), stoneDark, [-0.72, 0.08, 0], [0.6, 1, 0.55]);
  add(new THREE.SphereGeometry(0.2, 12, 8), stoneDark, [0.72, 0.08, 0], [0.6, 1, 0.55]);
  add(new THREE.CylinderGeometry(0.28, 0.38, 0.62, 8), stoneDark, [0, -0.78, 0]);
  add(new THREE.IcosahedronGeometry(1, 1), stone, [0, -1.18, 0], [1.22, 0.42, 0.62]);
  add(new THREE.CylinderGeometry(0.86, 0.92, 0.14, 24), stoneDark, [0, -1.52, 0]);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3, 4, 5);
  const fill = new THREE.DirectionalLight(0x6d5dfc, 1.3);
  fill.position.set(-4, 1, 3);
  const rim = new THREE.DirectionalLight(0x52d1b8, 1.8);
  rim.position.set(0, 2, -4);
  scene.add(key, fill, rim);

  let raf = 0;
  let last = performance.now();
  let pointerX = 0;
  let pointerY = 0;
  let targetX = 0;
  let targetY = 0;

  const onPointerMove = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };
  const onPointerLeave = () => {
    pointerX = 0;
    pointerY = 0;
  };
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerleave', onPointerLeave);

  const resize = () => {
    const w = container.clientWidth || 480;
    const h = container.clientHeight || 320;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    figure.rotation.y += dt * 0.28;
    targetX += (pointerY * 0.12 - targetX) * 0.06;
    targetY += (pointerX * 0.18 - targetY) * 0.06;
    figure.rotation.x = targetX;
    figure.position.y = -0.05 + Math.sin(now * 0.0012) * 0.03;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerleave', onPointerLeave);
    disposeScene(figure);
    renderer.dispose();
    renderer.domElement.remove();
  };
}
