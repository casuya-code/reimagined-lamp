import * as THREE from 'three';
import type { SkinData } from '../types/studio.types';

export interface SkinnedFigure {
  root: THREE.Group;
  mesh: THREE.SkinnedMesh;
  skeleton: THREE.Skeleton;
  bones: Record<string, THREE.Bone>;
  boneList: THREE.Bone[];
}

const BONE_NAMES = [
  'hips','spine','neck','head',
  'shoulderL','upperArmL','forearmL','handL',
  'shoulderR','upperArmR','forearmR','handR',
  'thighL','shinL','footL',
  'thighR','shinR','footR',
];

const BONE_POS: Record<string, [number,number,number]> = {
  hips:[0,1.35,0], spine:[0,0.45,0], neck:[0,0.55,0], head:[0,0.32,0],
  shoulderL:[-0.45,0.4,0], upperArmL:[-0.35,0,0], forearmL:[-0.55,0,0], handL:[-0.5,0,0],
  shoulderR:[0.45,0.4,0], upperArmR:[0.35,0,0], forearmR:[0.55,0,0], handR:[0.5,0,0],
  thighL:[-0.25,-0.3,0], shinL:[0,-0.7,0], footL:[0,-0.65,0.1],
  thighR:[0.25,-0.3,0], shinR:[0,-0.7,0], footR:[0,-0.65,0.1],
};
const PARENT: Record<string,string|undefined> = {
  spine:'hips', neck:'spine', head:'neck',
  shoulderL:'spine', upperArmL:'shoulderL', forearmL:'upperArmL', handL:'forearmL',
  shoulderR:'spine', upperArmR:'shoulderR', forearmR:'upperArmR', handR:'forearmR',
  thighL:'hips', shinL:'thighL', footL:'shinL',
  thighR:'hips', shinR:'thighR', footR:'shinR',
};

export function buildSkinnedFigure(color = '#c8cbe0'): SkinnedFigure {
  const root = new THREE.Group();
  root.name = 'skinned-figure-root';

  // Build bones
  const bones: Record<string, THREE.Bone> = {};
  for (const name of BONE_NAMES) {
    const b = new THREE.Bone();
    b.name = name;
    const p = BONE_POS[name];
    b.position.set(p[0], p[1], p[2]);
    bones[name] = b;
  }
  for (const name of BONE_NAMES) {
    const parent = PARENT[name];
    if (parent) bones[parent].add(bones[name]);
    else root.add(bones[name]);
  }
  // ensure bones have stable rotations
  Object.values(bones).forEach(b => { b.rotation.order = 'YXZ'; });

  const boneList = BONE_NAMES.map(n => bones[n]);
  const skeleton = new THREE.Skeleton(boneList);

  // Create a merged body geometry (simple humanoid made of segments)
  const parts: THREE.BufferGeometry[] = [];
  const partBoneIndex: number[] = []; // which primary bone per part
  const addPart = (bone: string, geo: THREE.BufferGeometry, offset: [number,number,number]) => {
    geo.translate(offset[0], offset[1], offset[2]);
    parts.push(geo);
    partBoneIndex.push(BONE_NAMES.indexOf(bone));
  };
  // torso/head/limbs as capsules/boxes positioned in bind pose (world-ish around y=0..2.2)
  addPart('hips', new THREE.BoxGeometry(0.7,0.35,0.35, 2,2,2), [0,1.35,0]);
  addPart('spine', new THREE.BoxGeometry(0.55,0.7,0.3,2,3,2), [0,1.85,0]);
  addPart('neck', new THREE.BoxGeometry(0.18,0.18,0.18,1,1,1), [0,2.3,0]);
  addPart('head', new THREE.SphereGeometry(0.24, 10, 10), [0,2.6,0]);
  // arms
  addPart('upperArmL', new THREE.BoxGeometry(0.55,0.18,0.18,3,1,1), [-0.72,2.15,0]);
  addPart('forearmL', new THREE.BoxGeometry(0.5,0.15,0.15,3,1,1), [-1.25,2.15,0]);
  addPart('handL', new THREE.BoxGeometry(0.16,0.18,0.12,1,1,1), [-1.6,2.15,0]);
  addPart('upperArmR', new THREE.BoxGeometry(0.55,0.18,0.18,3,1,1), [0.72,2.15,0]);
  addPart('forearmR', new THREE.BoxGeometry(0.5,0.15,0.15,3,1,1), [1.25,2.15,0]);
  addPart('handR', new THREE.BoxGeometry(0.16,0.18,0.12,1,1,1), [1.6,2.15,0]);
  // legs
  addPart('thighL', new THREE.BoxGeometry(0.22,0.7,0.22,2,3,2), [-0.25,0.85,0]);
  addPart('shinL', new THREE.BoxGeometry(0.18,0.65,0.18,2,3,2), [-0.25,0.2,0]);
  addPart('footL', new THREE.BoxGeometry(0.2,0.12,0.35,2,1,2), [-0.25,-0.2,0.1]);
  addPart('thighR', new THREE.BoxGeometry(0.22,0.7,0.22,2,3,2), [0.25,0.85,0]);
  addPart('shinR', new THREE.BoxGeometry(0.18,0.65,0.18,2,3,2), [0.25,0.2,0]);
  addPart('footR', new THREE.BoxGeometry(0.2,0.12,0.35,2,1,2), [0.25,-0.2,0.1]);

  // merge manually
  let totalVerts = 0;
  let totalIdx = 0;
  for (const g of parts) { totalVerts += g.getAttribute('position').count; totalIdx += (g.index ? g.index.count : g.getAttribute('position').count); }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const skinIndex = new Uint16Array(totalVerts * 4);
  const skinWeight = new Float32Array(totalVerts * 4);
  const indices: number[] = [];
  let vOff = 0;
  for (let p = 0; p < parts.length; p++) {
    const g = parts[p];
    const pAttr = g.getAttribute('position') as THREE.BufferAttribute;
    const nAttr = g.getAttribute('normal') as THREE.BufferAttribute;
    const uAttr = g.getAttribute('uv') as THREE.BufferAttribute;
    const count = pAttr.count;
    for (let i = 0; i < count; i++) {
      pos[(vOff + i) * 3] = pAttr.getX(i);
      pos[(vOff + i) * 3 + 1] = pAttr.getY(i);
      pos[(vOff + i) * 3 + 2] = pAttr.getZ(i);
      norm[(vOff + i) * 3] = nAttr.getX(i);
      norm[(vOff + i) * 3 + 1] = nAttr.getY(i);
      norm[(vOff + i) * 3 + 2] = nAttr.getZ(i);
      uv[(vOff + i) * 2] = uAttr ? uAttr.getX(i) : 0;
      uv[(vOff + i) * 2 + 1] = uAttr ? uAttr.getY(i) : 0;
      const bi = partBoneIndex[p];
      skinIndex[(vOff + i) * 4] = bi;
      skinIndex[(vOff + i) * 4 + 1] = 0;
      skinIndex[(vOff + i) * 4 + 2] = 0;
      skinIndex[(vOff + i) * 4 + 3] = 0;
      skinWeight[(vOff + i) * 4] = 1;
      skinWeight[(vOff + i) * 4 + 1] = 0;
      skinWeight[(vOff + i) * 4 + 2] = 0;
      skinWeight[(vOff + i) * 4 + 3] = 0;
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) indices.push(g.index.getX(i) + vOff);
    } else {
      for (let i = 0; i < count; i++) indices.push(i + vOff);
    }
    vOff += count;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  const material = new THREE.MeshStandardMaterial({ color, metalness: 0.15, roughness: 0.45, skinning: true, vertexColors: false } as any);
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'skinned-body';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.add(bones['hips']);
  mesh.bind(skeleton);
  mesh.frustumCulled = false;
  root.add(mesh);

  // helpers (skeleton)
  const helper = new THREE.SkeletonHelper(mesh);
  (helper.material as any).linewidth = 1;
  helper.visible = false;
  root.add(helper);
  (root as any).userData.skeletonHelper = helper;

  return { root, mesh, skeleton, bones, boneList };
}

export function applySkinWeights(mesh: THREE.SkinnedMesh, skin: SkinData) {
  const geo = mesh.geometry;
  const skinIndex = geo.getAttribute('skinIndex') as THREE.BufferAttribute | null;
  const skinWeight = geo.getAttribute('skinWeight') as THREE.BufferAttribute | null;
  if (!skinIndex || !skinWeight || !mesh.skeleton?.bones?.length) return;
  const boneNames = mesh.skeleton.bones.map(b => b.name);
  const vCount = skinWeight.count;
  const hasPaint = skin.weights && Object.keys(skin.weights).length > 0;
  if (!hasPaint) return; // keep default weights

  for (let vi = 0; vi < vCount; vi++) {
    // collect influences for this vertex
    const influences: { bi: number; w: number }[] = [];
    for (let bi = 0; bi < boneNames.length; bi++) {
      const arr = skin.weights[boneNames[bi]];
      const w = arr && arr.length > vi ? (arr[vi] ?? 0) : 0;
      if (w > 0.0001) influences.push({ bi, w });
    }
    if (!influences.length) {
      // fallback to nearest bone by original assignment
      continue;
    }
    influences.sort((a,b)=>b.w-a.w);
    const top = influences.slice(0,4);
    const sum = top.reduce((a,b)=>a+b.w,0) || 1;
    for (let k=0;k<4;k++) {
      const inf = top[k];
      skinIndex.setComponent(vi, k, inf ? inf.bi : 0);
      skinWeight.setComponent(vi, k, inf ? inf.w / sum : 0);
    }
  }
  skinIndex.needsUpdate = true;
  skinWeight.needsUpdate = true;
}

export function autoAssignWeights(mesh: THREE.SkinnedMesh) {
  // Assign weights based on nearest bone position (simple distance-based)
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const skinIndex = geo.getAttribute('skinIndex') as THREE.BufferAttribute;
  const skinWeight = geo.getAttribute('skinWeight') as THREE.BufferAttribute;
  const bones = mesh.skeleton.bones;
  if (!bones.length || !skinIndex || !skinWeight) return {} as Record<string, number[]>;
  // ensure world matrices are current
  mesh.updateMatrixWorld(true);
  const boneWorldPos = bones.map((b) => { const v = new THREE.Vector3(); b.getWorldPosition(v); return v; });

  const v = new THREE.Vector3();
  const result: Record<string, number[]> = {};
  bones.forEach(b => { result[b.name] = new Array(pos.count).fill(0); });

  for (let i = 0; i < pos.count; i++) {
    v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
    // find 2 nearest bones
    const dists = bones.map((b, bi) => ({ bi, name: b.name, d: v.distanceTo(boneWorldPos[bi]) + 0.0001 }));
    dists.sort((a,b)=>a.d-b.d);
    const top = dists.slice(0,2);
    const inv = top.map(t => 1 / (t.d * t.d));
    const sum = inv.reduce((a,b)=>a+b,0) || 1;
    for (let k=0;k<4;k++){
      const t = top[k];
      const w = t ? inv[k] / sum : 0;
      skinIndex.setComponent(i,k, t ? t.bi : 0);
      skinWeight.setComponent(i,k, w);
      if (t) result[t.name][i] = w;
    }
  }
  skinIndex.needsUpdate = true;
  skinWeight.needsUpdate = true;
  return result;
}

export function getBoneNames() { return [...BONE_NAMES]; }
export function applyWeightHeatmap(mesh: THREE.SkinnedMesh, boneName: string, weights: Record<string, number[]>) {
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (!pos) return;
  const count = pos.count;
  let col = geo.getAttribute('color') as THREE.BufferAttribute | null;
  if (!col) { col = new THREE.BufferAttribute(new Float32Array(count * 3), 3); geo.setAttribute('color', col); }
  const arr = weights[boneName] || [];
  for (let i = 0; i < count; i++) {
    const w = Math.max(0, Math.min(1, arr[i] || 0));
    // blue->cyan->green->yellow->red
    const r = Math.min(1, Math.max(0, w * 2 - 0.2));
    const g = Math.min(1, Math.max(0, 1 - Math.abs(w - 0.5) * 1.5));
    const b = Math.min(1, Math.max(0, 1 - w * 1.5));
    col.setXYZ(i, r, g, b);
  }
  col.needsUpdate = true;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  mats.forEach((m: any) => { if ('vertexColors' in m) { m.vertexColors = true; m.needsUpdate = true; } });
}
export function clearWeightHeatmap(mesh: THREE.SkinnedMesh) {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  mats.forEach((m: any) => { if (m && 'vertexColors' in m) { m.vertexColors = false; m.needsUpdate = true; } });
}
