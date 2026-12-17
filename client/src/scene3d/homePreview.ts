import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { disposeScene } from './sceneDispose';
import { buildFigure } from './figureBuilder';
import { applyFigureMaterial } from './materials';

export function mountHomePreview(container: HTMLElement) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
  camera.position.set(0, 1.25, 5.6);
  camera.lookAt(0, 1.0, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'home-model-canvas';
  container.appendChild(renderer.domElement);

  const root = new THREE.Group();
  scene.add(root);

  // Real studio figure (same rig used in the app)
  const figure = buildFigure({ color: '#d7dbe8', metalness: 0.2, roughness: 0.38 });
  applyFigureMaterial(figure.root, { color: '#d7dbe8', metalness: 0.2, roughness: 0.38 });
  figure.root.traverse((obj: any) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.material && 'envMapIntensity' in obj.material) obj.material.envMapIntensity = 0.8;
    }
  });
  figure.root.scale.setScalar(1.05);
  figure.root.position.y = -0.15;
  root.add(figure.root);

  // subtle "real" pose so it doesn't look like a T-pose mannequin
  const pose: Record<string, [number, number, number]> = {
    hips: [0, 0.25, 0],
    spine: [0.05, -0.08, 0],
    neck: [-0.05, -0.1, 0],
    head: [0.05, 0.18, 0],
    shoulderL: [0, 0, 0.2],
    upperArmL: [0.25, 0.15, 1.15],
    forearmL: [-0.55, 0.1, 0],
    shoulderR: [0, 0, -0.2],
    upperArmR: [0.35, -0.2, -1.05],
    forearmR: [-0.45, -0.15, 0],
    thighL: [-0.1, 0.05, 0.06],
    shinL: [0.15, 0, 0],
    thighR: [0.18, -0.05, -0.06],
    shinR: [0.25, 0, 0],
  };
  Object.entries(pose).forEach(([name, rot]) => {
    const p = figure.pivots[name];
    if (p) p.rotation.set(rot[0], rot[1], rot[2]);
  });

  // Ground shadow catcher
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 48),
    new THREE.ShadowMaterial({ opacity: 0.28 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  root.add(floor);

  // Soft pedestal
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.05, 0.16, 48),
    new THREE.MeshStandardMaterial({ color: 0x1b2033, roughness: 0.8, metalness: 0.2 })
  );
  pedestal.position.y = -0.24;
  pedestal.receiveShadow = true;
  pedestal.castShadow = true;
  root.add(pedestal);

  // Lighting (studio-like)
  scene.add(new THREE.AmbientLight(0xffffff, 0.45));
  const key = new THREE.DirectionalLight(0xfff1df, 2.6);
  key.position.set(3, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 15;
  key.shadow.camera.left = -3;
  key.shadow.camera.right = 3;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -2;
  const fill = new THREE.DirectionalLight(0x7c8cff, 1.0);
  fill.position.set(-4, 2, 3);
  const rim = new THREE.DirectionalLight(0x52d1b8, 1.8);
  rim.position.set(-2, 3, -4);
  scene.add(key, fill, rim);

  // Optionally load a real GLB model if one is provided at /models/hero.glb
  const loader = new GLTFLoader();
  loader.load('/models/hero.glb', (gltf) => {
    figure.root.visible = false;
    const model = gltf.scene;
    model.traverse((obj: any) => {
      if (obj.isMesh) { obj.castShadow = true; obj.receiveShadow = true; }
    });
    // center/scale model to fit
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scale = 2.2 / maxDim;
    model.scale.setScalar(scale);
    model.position.sub(center.multiplyScalar(scale));
    model.position.y += -0.15 - (box.min.y * scale);
    root.add(model);
  }, undefined, () => {
    // No external GLB found; keep the real rigged figure.
  });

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
    root.rotation.y += dt * 0.28;
    targetX += (pointerY * 0.12 - targetX) * 0.06;
    targetY += (pointerX * 0.18 - targetY) * 0.06;
    root.rotation.x = targetX;
    root.position.y = -0.05 + Math.sin(now * 0.0012) * 0.03;

    // subtle idle life on the rig
    const t = now * 0.001;
    if (figure.root.visible) {
      const spine = figure.pivots['spine'];
      const head = figure.pivots['head'];
      const upperArmL = figure.pivots['upperArmL'];
      const upperArmR = figure.pivots['upperArmR'];
      if (spine) spine.rotation.y = -0.08 + Math.sin(t * 0.8) * 0.04;
      if (head) head.rotation.y = 0.18 + Math.sin(t * 0.8 + 0.4) * 0.05;
      if (upperArmL) upperArmL.rotation.z = 1.15 + Math.sin(t * 1.2) * 0.03;
      if (upperArmR) upperArmR.rotation.z = -1.05 - Math.sin(t * 1.2) * 0.03;
    }

    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerleave', onPointerLeave);
    disposeScene(root);
    renderer.dispose();
    renderer.domElement.remove();
  };
}
