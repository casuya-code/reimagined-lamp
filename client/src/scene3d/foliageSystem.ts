import * as THREE from 'three';
import type { FoliageSystem, QualityPreset, TerrainSettings } from '../types/studio.types';

function mulberry32(a: number) {
  return function() {
    let t = a += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface BillboardInstance {
  mesh: THREE.InstancedMesh;
  positions: Float32Array; // xyz per instance
  scales: Float32Array;    // uniform scale per instance
  yOffset: number;
}

export function buildFoliageGroup(systems: FoliageSystem[], terrain: TerrainSettings, sampleHeight: (x:number,z:number,t:TerrainSettings)=>number, quality: QualityPreset = 'high') {
  const group = new THREE.Group();
  group.name = 'foliage-group';
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const density = quality === 'low' ? 0.4 : quality === 'medium' ? 0.7 : 1;
  const billboards: BillboardInstance[] = [];

  for (const sys of systems) {
    const count = Math.max(0, Math.min(5000, Math.floor((sys.count || 0) * density)));
    if (!count) continue;
    const billboard = !!sys.billboard && sys.kind !== 'rock';
    let geo: THREE.BufferGeometry;
    let mat: THREE.Material;
    if (billboard) {
      geo = new THREE.PlaneGeometry(sys.kind === 'tree' ? 0.9 : 0.18, sys.kind === 'tree' ? 1.8 : 0.55);
      mat = new THREE.MeshStandardMaterial({ color: sys.kind === 'tree' ? 0x3f7a46 : 0x6ea85a, roughness: 1, side: THREE.DoubleSide, alphaTest: 0.02 });
    } else if (sys.kind === 'grass') {
      geo = new THREE.ConeGeometry(0.06, 0.5, 5);
      mat = new THREE.MeshStandardMaterial({ color: 0x6ea85a, roughness: 1 });
    } else if (sys.kind === 'tree') {
      geo = new THREE.ConeGeometry(0.35, 1.8, 7);
      mat = new THREE.MeshStandardMaterial({ color: 0x3f7a46, roughness: 1 });
    } else {
      geo = new THREE.DodecahedronGeometry(0.25, 0);
      mat = new THREE.MeshStandardMaterial({ color: 0x8a8a8f, roughness: 0.95 });
    }
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.castShadow = sys.kind !== 'grass' && !billboard;
    mesh.receiveShadow = true;
    const rand = mulberry32(sys.seed || 1);
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const yOffset = sys.kind === 'grass' ? 0.22 : sys.kind === 'tree' ? 0.9 : 0.18;
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * (sys.radius || 8);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = terrain.enabled ? sampleHeight(x, z, terrain) : 0;
      const s = (sys.scaleMin || 0.7) + rand() * ((sys.scaleMax || 1.2) - (sys.scaleMin || 0.7));
      positions[i * 3] = x;
      positions[i * 3 + 1] = y + yOffset * s;
      positions[i * 3 + 2] = z;
      scales[i] = s;
      dummy.position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      const v = 0.82 + rand() * 0.28;
      color.setRGB(v, v * (0.94 + rand() * 0.08), v * (0.92 + rand() * 0.08));
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);
    if (billboard) billboards.push({ mesh, positions, scales, yOffset });
  }

  (group.userData as any).billboards = billboards;
  return group;
}

export function updateFoliageBillboards(group: THREE.Group, cameraPosition: THREE.Vector3, time = 0, wind = 0) {
  const billboards = ((group.userData as any).billboards || []) as BillboardInstance[];
  if (!billboards.length) return;
  const dummy = new THREE.Object3D();
  for (const b of billboards) {
    const count = b.mesh.count;
    for (let i = 0; i < count; i++) {
      const x = b.positions[i * 3];
      const y = b.positions[i * 3 + 1];
      const z = b.positions[i * 3 + 2];
      const sway = Math.sin(time * (0.8 + wind * 0.6) + i * 0.37) * 0.03 * wind;
      dummy.position.set(x, y, z);
      dummy.rotation.set(sway * 0.3, Math.atan2(cameraPosition.x - x, cameraPosition.z - z), sway);
      dummy.scale.setScalar(b.scales[i]);
      dummy.updateMatrix();
      b.mesh.setMatrixAt(i, dummy.matrix);
    }
    b.mesh.instanceMatrix.needsUpdate = true;
  }
}
