import * as THREE from 'three';
import type { ParticleEmitter } from '../types/studio.types';

type P = { p: THREE.Vector3; v: THREE.Vector3; age: number; life: number; alive: boolean };

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function dirFromSpread(dir: [number,number,number], spread: number, rnd: () => number) {
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  if (d.lengthSq() < 1e-6) d.set(0,1,0);
  // random point in cone
  const u = rnd();
  const v = rnd();
  const theta = 2 * Math.PI * u;
  const cosMax = Math.cos(Math.max(0, Math.min(Math.PI, spread)));
  const cosPhi = cosMax + (1 - cosMax) * v;
  const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
  // build basis
  const up = Math.abs(d.y) < 0.99 ? new THREE.Vector3(0,1,0) : new THREE.Vector3(1,0,0);
  const right = new THREE.Vector3().crossVectors(d, up).normalize();
  const forward = new THREE.Vector3().crossVectors(right, d).normalize();
  return new THREE.Vector3()
    .addScaledVector(d, cosPhi)
    .addScaledVector(right, Math.cos(theta) * sinPhi)
    .addScaledVector(forward, Math.sin(theta) * sinPhi)
    .normalize();
}

export class ParticleSystem {
  group = new THREE.Group();
  private meshes = new Map<string, THREE.Points>();
  private cache = new Map<string, { time: number; particles: P[]; acc: number }>();

  dispose() {
    for (const m of this.meshes.values()) { this.group.remove(m); m.geometry.dispose(); (m.material as any).dispose?.(); }
    this.meshes.clear();
    this.cache.clear();
  }

  sync(emitters: ParticleEmitter[], getParentWorldPos: (id: string) => THREE.Vector3 | null) {
    const ids = new Set(emitters.map(e=>e.id));
    for (const [id,m] of this.meshes) { if (!ids.has(id)) { this.group.remove(m); m.geometry.dispose(); (m.material as any).dispose?.(); this.meshes.delete(id); this.cache.delete(id); } }
    for (const e of emitters) {
      if (!this.meshes.has(e.id)) {
        const max = 6000;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max*3), 3));
        geo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(max), 1));
        const mat = new THREE.PointsMaterial({ color: e.color || '#ffffff', size: e.size || 0.05, transparent: true, opacity: e.opacity ?? 0.9, depthWrite: false, blending: e.preset === 'sparks' ? THREE.AdditiveBlending : THREE.NormalBlending });
        const points = new THREE.Points(geo, mat);
        points.frustumCulled = false;
        this.group.add(points);
        this.meshes.set(e.id, points);
      }
      const points = this.meshes.get(e.id)!;
      const mat = points.material as THREE.PointsMaterial;
      mat.color.set(e.color || '#ffffff');
      mat.size = e.size || 0.05;
      mat.opacity = e.opacity ?? 0.9;
      mat.blending = e.preset === 'sparks' ? THREE.AdditiveBlending : THREE.NormalBlending;
      mat.needsUpdate = true;
    }
  }

  update(time: number, emitters: ParticleEmitter[], getParentWorldPos: (id: string) => THREE.Vector3 | null) {
    for (const e of emitters) {
      const points = this.meshes.get(e.id);
      if (!points) continue;
      const geo = points.geometry as THREE.BufferGeometry;
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      const alphaAttr = geo.getAttribute('aAlpha') as THREE.BufferAttribute;
      const max = posAttr.count;
      if (!e.enabled || time < e.startTime || time > e.endTime) {
        for (let i=0;i<max;i++){ posAttr.setXYZ(i, 999999,999999,999999); alphaAttr.setX(i,0); }
        posAttr.needsUpdate = true; alphaAttr.needsUpdate = true;
        this.cache.delete(e.id);
        continue;
      }

      // Deterministic simulation from startTime to time with fixed dt.
      const fixedDt = 1/60;
      const start = e.startTime;
      const target = Math.max(start, time);
      const steps = Math.min(2000, Math.floor((target - start) / fixedDt));
      const rnd = mulberry32((e.seed || 1) >>> 0);
      const particles: P[] = [];
      let acc = 0;
      const emitPosBase = new THREE.Vector3(...e.position);
      const parentPos = e.parentPropId ? getParentWorldPos(e.parentPropId) : null;
      const emitterOrigin = () => (e.worldSpace && parentPos ? parentPos.clone().add(emitPosBase) : emitPosBase.clone());

      const spawn = (n: number) => {
        for (let i=0;i<n;i++) {
          if (particles.length >= max) break;
          const dir = dirFromSpread(e.direction, e.spread ?? 0.5, rnd);
          const speed = e.speed * (0.6 + rnd()*0.8);
          particles.push({
            p: emitterOrigin(),
            v: dir.multiplyScalar(speed),
            age: 0,
            life: e.lifetime * (0.7 + rnd()*0.6),
            alive: true,
          });
        }
      };

      // initial burst
      if (e.burst > 0) spawn(e.burst);

      for (let s=0;s<steps;s++) {
        acc += e.rate * fixedDt;
        const n = Math.floor(acc);
        if (n > 0) { spawn(n); acc -= n; }
        const g = new THREE.Vector3(...e.gravity);
        for (const p of particles) {
          if (!p.alive) continue;
          p.age += fixedDt;
          if (p.age >= p.life) { p.alive = false; continue; }
          p.v.addScaledVector(g, fixedDt);
          p.v.multiplyScalar(Math.max(0, 1 - e.drag * fixedDt));
          p.p.addScaledVector(p.v, fixedDt);
          // simple ground kill/bounce
          if (p.p.y < 0 && e.preset === 'pour') { p.p.y = 0; p.v.y *= -0.2; p.v.x *= 0.7; p.v.z *= 0.7; }
          if (p.p.y < -1) { p.alive = false; }
        }
        // compact occasionally
        if (s % 30 === 0) {
          for (let i=particles.length-1;i>=0;i--) if (!particles[i].alive) particles.splice(i,1);
        }
      }

      let write = 0;
      for (let i=0;i<particles.length && write < max;i++) {
        const p = particles[i];
        if (!p.alive) continue;
        posAttr.setXYZ(write, p.p.x, p.p.y, p.p.z);
        const lifeT = 1 - (p.age / Math.max(0.0001, p.life));
        alphaAttr.setX(write, Math.max(0, Math.min(1, lifeT)));
        write++;
      }
      for (let i=write;i<max;i++){ posAttr.setXYZ(i,999999,999999,999999); alphaAttr.setX(i,0); }
      posAttr.needsUpdate = true; alphaAttr.needsUpdate = true;
      geo.setDrawRange(0, max);
    }
  }
}
