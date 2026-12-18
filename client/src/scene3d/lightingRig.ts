import * as THREE from 'three';
import type { SceneSettings } from '../types/studio.types';

export interface LightingRig {
  ambient: THREE.AmbientLight;
  key: THREE.DirectionalLight;
  fill: THREE.DirectionalLight;
  rim: THREE.DirectionalLight;
  ground: THREE.Mesh;
  apply: (settings: SceneSettings['lights']) => void;
  applyShadows: (enabled: boolean, mapSize: number, bias: number) => void;
}

export function setupLighting(scene: THREE.Scene, settings: SceneSettings['lights']): LightingRig {
  const ambient = new THREE.AmbientLight(settings.ambient.color, settings.ambient.intensity);
  const key = new THREE.DirectionalLight(settings.key.color, settings.key.intensity);
  key.position.set(5, 8, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 30;
  key.shadow.camera.left = -10;
  key.shadow.camera.right = 10;
  key.shadow.camera.top = 10;
  key.shadow.camera.bottom = -10;

  const fill = new THREE.DirectionalLight(settings.fill.color, settings.fill.intensity);
  fill.position.set(-6, 3, 4);

  const rim = new THREE.DirectionalLight(settings.rim.color, settings.rim.intensity);
  rim.position.set(0, 5, -6);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(20, 64),
    new THREE.MeshStandardMaterial({ color: 0x14182a, roughness: 0.9 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;

  scene.add(ambient, key, fill, rim, ground);
  const apply = (s: SceneSettings['lights']) => {
    ambient.color.set(s.ambient.color); ambient.intensity = s.ambient.intensity;
    key.color.set(s.key.color); key.intensity = s.key.intensity;
    fill.color.set(s.fill.color); fill.intensity = s.fill.intensity;
    rim.color.set(s.rim.color); rim.intensity = s.rim.intensity;
  };
  const applyShadows = (enabled: boolean, mapSize: number, bias: number) => {
    key.castShadow = enabled;
    const size = Math.max(256, Math.min(4096, Math.floor(mapSize || 1024)));
    if (key.shadow.mapSize.x !== size) {
      key.shadow.mapSize.set(size, size);
      if (key.shadow.map) { key.shadow.map.dispose(); (key.shadow.map as any) = null; }
    }
    key.shadow.bias = bias;
    ground.receiveShadow = enabled;
  };
  return { ambient, key, fill, rim, ground, apply, applyShadows };
}
