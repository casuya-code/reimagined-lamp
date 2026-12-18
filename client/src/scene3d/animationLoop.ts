import { getState, samplePoseAt, samplePropsAt, setState } from '../state/appStore';
import type { Figure } from './figureBuilder';
import * as THREE from 'three';

export function applyPose(figure: Figure, time: number) {
  const { keyframes } = getState();
  if (!keyframes.length) {
    // Reset to bind pose when there are no keyframes.
    Object.values(figure.pivots).forEach((p) => p.rotation.set(0, 0, 0));
    return;
  }
  const pose = samplePoseAt(time);
  const names = new Set([...Object.keys(pose), ...Object.keys(figure.pivots)]);
  names.forEach((name) => {
    const pivot = figure.pivots[name];
    if (!pivot) return;
    const rot = pose[name] || { x: 0, y: 0, z: 0 };
    pivot.rotation.set(rot.x, rot.y, rot.z);
  });
}

export function applyPropPoses(propObjects: Map<string, THREE.Object3D>, time: number) {
  const state = getState();
  const poses = samplePropsAt(time);
  for (const [id, obj] of propObjects.entries()) {
    const t = poses[id];
    if (!t) continue;
    obj.position.set(t.position[0], t.position[1], t.position[2]);
    obj.rotation.set(t.rotation[0], t.rotation[1], t.rotation[2]);
    // For instanced props, base scale stays 1; per-instance scales are applied to matrices.
    if ((obj as any).isInstancedMesh) {
      obj.scale.set(1, 1, 1);
      const prop = state.props.find((p) => p.id === id) as any;
      const instances = Array.isArray(prop?.instances) ? prop.instances : [];
      const mesh = obj as unknown as THREE.InstancedMesh;
      const dummy = new THREE.Object3D();
      const max = Math.max(1, instances.length);
      // If instance count differs, matrices may be stale but count is fixed at creation; clamp.
      const count = Math.min(mesh.count, max);
      for (let i = 0; i < count; i++) {
        const inst = instances[i];
        if (!inst || inst.visible === false) {
          dummy.position.set(999999, 999999, 999999);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(0.0001, 0.0001, 0.0001);
        } else {
          dummy.position.set(inst.position?.[0] ?? 0, inst.position?.[1] ?? 0, inst.position?.[2] ?? 0);
          dummy.rotation.set(inst.rotation?.[0] ?? 0, inst.rotation?.[1] ?? 0, inst.rotation?.[2] ?? 0);
          const s = inst.scale || [1, 1, 1];
          dummy.scale.set(s[0] ?? 1, s[1] ?? 1, s[2] ?? 1);
        }
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    } else {
      obj.scale.set(t.scale[0], t.scale[1], t.scale[2]);
    }
  }
}

export function startAnimationLoop(
  renderer: import('three').WebGLRenderer,
  scene: import('three').Scene,
  camera: import('three').Camera,
  figure: Figure,
  onFrame?: (dt: number) => void,
  renderFn?: () => void
) {
  let raf = 0;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const state = getState();
    if (state.playing) {
      const start = Math.max(0, Math.min(state.rangeStart ?? 0, state.duration));
      const end = Math.max(start + 0.001, Math.min(state.rangeEnd ?? state.duration, state.duration));
      let next = state.currentTime + dt * state.playbackSpeed;
      if (next > end) {
        if (state.loop) next = start + ((next - start) % Math.max(end - start, 0.001));
        else {
          next = end;
          setState({ currentTime: next, playing: false });
        }
      }
      if (next < start) next = start;
      if (getState().playing) setState({ currentTime: Number(next.toFixed(4)) });
    }
    applyPose(figure, getState().currentTime);
    onFrame?.(dt);
    if (renderFn) renderFn();
    else renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
