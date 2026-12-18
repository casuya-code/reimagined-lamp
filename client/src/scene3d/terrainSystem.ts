import * as THREE from 'three';
import type { TerrainSettings } from '../types/studio.types';

export interface TerrainSystem {
  group: THREE.Group;
  mesh: THREE.Mesh;
  rebuild: (settings: TerrainSettings) => void;
  applyHeights: (settings: TerrainSettings) => void;
  applyPaint: (settings: TerrainSettings) => void;
  sampleHeight: (x: number, z: number, settings: TerrainSettings) => number;
  dispose: () => void;
}

const TERRAIN_VERT = `
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormalW;
attribute vec3 paintColor;
varying vec3 vPaint;
void main(){
  vUv = uv;
  vPaint = paintColor;
  vec4 wp = modelMatrix * vec4(position,1.0);
  vWorldPos = wp.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const TERRAIN_FRAG = `
uniform vec3 grassColor;
uniform vec3 dirtColor;
uniform vec3 rockColor;
varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vNormalW;
varying vec3 vPaint;
void main(){
  vec3 n = normalize(vNormalW);
  float slope = 1.0 - clamp(n.y, 0.0, 1.0);
  // blend weights from paint + slope assist
  float grassW = clamp(vPaint.r, 0.0, 1.0);
  float dirtW  = clamp(vPaint.g, 0.0, 1.0);
  float rockW  = clamp(vPaint.b + slope * 0.35, 0.0, 1.0);
  float sum = grassW + dirtW + rockW + 0.0001;
  grassW /= sum; dirtW /= sum; rockW /= sum;
  vec3 base = grassColor * grassW + dirtColor * dirtW + rockColor * rockW;
  // simple lighting-friendly variation
  float shade = 0.75 + 0.25 * clamp(n.y, 0.0, 1.0);
  vec3 col = base * shade;
  gl_FragColor = vec4(col, 1.0);
}`;

export function createTerrainSystem(): TerrainSystem {
  const group = new THREE.Group();
  group.name = 'terrain-group';
  const geometry = new THREE.PlaneGeometry(20, 20, 64, 64);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      grassColor: { value: new THREE.Color('#5d8f4a') },
      dirtColor: { value: new THREE.Color('#8a5a3a') },
      rockColor: { value: new THREE.Color('#7f7f85') },
    },
    vertexShader: TERRAIN_VERT,
    fragmentShader: TERRAIN_FRAG,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'terrain-mesh';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.userData.isTerrain = true;
  group.add(mesh);

  function ensurePaintAttr(geo: THREE.BufferGeometry, count: number) {
    const existing = geo.getAttribute('paintColor') as THREE.BufferAttribute | undefined;
    if (existing && existing.count === count) return existing;
    const attr = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i < count; i++) { attr.setXYZ(i, 1, 0, 0); }
    geo.setAttribute('paintColor', attr);
    return attr;
  }

  function rebuild(settings: TerrainSettings) {
    const res = Math.max(8, Math.min(128, Math.floor(settings.resolution || 64)));
    const w = settings.width || 20;
    const d = settings.depth || 20;
    const next = new THREE.PlaneGeometry(w, d, res, res);
    next.rotateX(-Math.PI / 2);
    mesh.geometry.dispose();
    mesh.geometry = next;
    const count = (next.getAttribute('position') as THREE.BufferAttribute).count;
    ensurePaintAttr(next, count);
    applyHeights({ ...settings, resolution: res, width: w, depth: d });
    applyPaint({ ...settings, resolution: res, width: w, depth: d });
  }

  function applyHeights(settings: TerrainSettings) {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const res = Math.max(8, Math.min(128, Math.floor(settings.resolution || 64)));
    const expected = (res + 1) * (res + 1);
    const heights = settings.heights && settings.heights.length === expected ? settings.heights : new Array(expected).fill(0);
    for (let i = 0; i < pos.count && i < heights.length; i++) {
      pos.setY(i, (heights[i] || 0) * (settings.heightScale ?? 2));
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
  }

  function applyPaint(settings: TerrainSettings) {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const count = pos.count;
    const attr = ensurePaintAttr(geo, count);
    const paint = settings.paint || [];
    for (let i = 0; i < count; i++) {
      const g = paint[i * 3] ?? 1;
      const d = paint[i * 3 + 1] ?? 0;
      const r = paint[i * 3 + 2] ?? 0;
      attr.setXYZ(i, g, d, r);
    }
    attr.needsUpdate = true;
  }

  function sampleHeight(x: number, z: number, settings: TerrainSettings) {
    const w = settings.width || 20;
    const d = settings.depth || 20;
    const res = Math.max(8, Math.min(128, Math.floor(settings.resolution || 64)));
    const u = (x + w / 2) / w;
    const v = (z + d / 2) / d;
    if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
    const gx = u * res;
    const gz = v * res;
    const x0 = Math.floor(gx), x1 = Math.min(res, x0 + 1);
    const z0 = Math.floor(gz), z1 = Math.min(res, z0 + 1);
    const tx = gx - x0, tz = gz - z0;
    const idx = (ix: number, iz: number) => iz * (res + 1) + ix;
    const h = settings.heights || [];
    const h00 = h[idx(x0, z0)] || 0;
    const h10 = h[idx(x1, z0)] || 0;
    const h01 = h[idx(x0, z1)] || 0;
    const h11 = h[idx(x1, z1)] || 0;
    const ha = h00 * (1 - tx) + h10 * tx;
    const hb = h01 * (1 - tx) + h11 * tx;
    return (ha * (1 - tz) + hb * tz) * (settings.heightScale ?? 2);
  }

  function dispose() {
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  }

  return { group, mesh, rebuild, applyHeights, applyPaint, sampleHeight, dispose };
}
