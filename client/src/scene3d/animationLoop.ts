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
  const poses = samplePropsAt(time);
  for (const [id, obj] of propObjects.entries()) {
    const t = poses[id];
    if (!t) continue;
    obj.position.set(t.position[0], t.position[1], t.position[2]);
    obj.rotation.set(t.rotation[0], t.rotation[1], t.rotation[2]);
    obj.scale.set(t.scale[0], t.scale[1], t.scale[2]);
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
