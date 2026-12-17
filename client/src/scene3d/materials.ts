import * as THREE from 'three';
import type { SceneSettings } from '../types/studio.types';

export function createMaterials(settings: SceneSettings['figure']) {
  return {
    body: new THREE.MeshStandardMaterial({ color: settings.color, roughness: settings.roughness, metalness: settings.metalness }),
    joint: new THREE.MeshStandardMaterial({ color: 0x7c6cff, roughness: 0.3, metalness: 0.35 }),
    accent: new THREE.MeshStandardMaterial({ color: 0x43d6c0, roughness: 0.35, metalness: 0.25 }),
  };
}

export function applyFigureMaterial(root: THREE.Object3D, settings: SceneSettings['figure']) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (!mat || !('color' in mat)) return;
    // Heuristic: joint handles are spheres named as joints and use accent-ish purple; keep them.
    if (mesh.userData.isJointHandle) return;
    mat.color.set(settings.color);
    mat.metalness = settings.metalness;
    mat.roughness = settings.roughness;
  });
}
