import * as THREE from 'three';
import type { WaterSettings } from '../types/studio.types';

function makeNormalTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const nx = Math.sin(x * 0.18) + Math.sin((x + y) * 0.09) * 0.5 + Math.cos(y * 0.05) * 0.25;
      const ny = Math.cos(y * 0.18) + Math.sin((y - x) * 0.09) * 0.5 + Math.sin(x * 0.05) * 0.25;
      img.data[i] = Math.round(127 + nx * 28);
      img.data[i + 1] = Math.round(127 + ny * 28);
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

function makeFoamTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const n = (Math.sin(x * 0.22) + Math.cos(y * 0.19) + Math.sin((x + y) * 0.13) + Math.cos((x - y) * 0.07)) / 4;
      const v = Math.max(0, Math.min(1, n * 0.5 + 0.5));
      const edge = 1 - Math.abs(v - 0.55) * 2.2;
      const a = Math.max(0, Math.min(1, edge));
      img.data[i] = 255; img.data[i + 1] = 255; img.data[i + 2] = 255; img.data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createWaterSystem() {
  const normalMap = makeNormalTexture();
  const foamMap = makeFoamTexture();
  const geometry = new THREE.PlaneGeometry(1, 1, 1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0x2c7f9e,
    metalness: 0.02,
    roughness: 0.12,
    transmission: 0.72,
    thickness: 0.8,
    ior: 1.333,
    transparent: true,
    opacity: 0.82,
    envMapIntensity: 1,
    normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'WaterPlane';
  mesh.receiveShadow = true;
  mesh.renderOrder = 2;
  mesh.position.y = 0;

  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xdff7ff,
    map: foamMap,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const foamMesh = new THREE.Mesh(geometry.clone(), foamMat);
  foamMesh.name = 'WaterFoam';
  foamMesh.position.y = 0.01;
  foamMesh.renderOrder = 3;
  mesh.add(foamMesh);

  let lastSize = 0;
  let t = 0;

  function sync(settings: WaterSettings) {
    mesh.visible = !!settings.enabled;
    foamMesh.visible = !!settings.enabled && (settings.foam ?? 0) > 0.001;
    if (!settings.enabled) return;
    const size = Math.max(2, settings.size || 24);
    if (Math.abs(size - lastSize) > 0.001) {
      mesh.scale.set(size, 1, size);
      lastSize = size;
    }
    mesh.position.y = settings.level ?? 0;
    foamMesh.position.y = 0.01 + Math.max(0, settings.waveHeight ?? 0.08) * 0.15;
    material.color.set(settings.color || '#2c7f9e');
    material.opacity = Math.max(0.05, Math.min(1, settings.opacity ?? 0.82));
    material.roughness = Math.max(0, Math.min(1, settings.roughness ?? 0.12));
    material.transmission = Math.max(0, Math.min(1, (1 - material.opacity) * 0.35 + 0.45));
    material.envMapIntensity = Math.max(0, settings.envIntensity ?? 1);
    material.normalScale.setScalar(0.15 + Math.max(0, settings.waveHeight ?? 0.08) * 2.2);
    normalMap.repeat.set(Math.max(1, size / 6), Math.max(1, size / 6));
    foamMap.repeat.set(Math.max(1, size / 5), Math.max(1, size / 5));
    foamMat.color.set((settings as any).foamColor || '#dff7ff');
    foamMat.opacity = Math.max(0, Math.min(1, (settings as any).foam ?? 0.35)) * 0.6;
  }

  function update(settings: WaterSettings, dt: number) {
    if (!settings.enabled) return;
    t += Math.max(0, dt) * (settings.waveSpeed ?? 1);
    normalMap.offset.x = t * 0.03;
    normalMap.offset.y = Math.sin(t * 0.35) * 0.015;
    foamMap.offset.x = -t * 0.02;
    foamMap.offset.y = t * 0.015;
  }

  function dispose() {
    geometry.dispose();
    (foamMesh.geometry as THREE.BufferGeometry).dispose();
    normalMap.dispose();
    foamMap.dispose();
    material.dispose();
    foamMat.dispose();
  }

  return { mesh, sync, update, dispose };
}
