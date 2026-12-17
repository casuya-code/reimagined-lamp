import * as THREE from 'three';

export function disposeScene(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    mats.forEach((m) => {
      Object.values(m).forEach((value) => {
        if (value && (value as THREE.Texture).isTexture) (value as THREE.Texture).dispose();
      });
      m.dispose();
    });
  });
}
