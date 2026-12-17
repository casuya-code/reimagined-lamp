import * as THREE from 'three';
import { pointerGuard } from './pointerGuard';
import { getJointRotation, getState, setJointRotation, setSelectedJoint, setState, snapshotForHistory, applyIkDrag } from '../state/appStore';

export interface OrbitLike {
  enabled: boolean;
}

export function attachJointDragger(
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  handles: THREE.Object3D[],
  orbit: OrbitLike
) {
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let active: THREE.Object3D | null = null;
  let lastX = 0;
  let lastY = 0;
  let historyPushed = false;
  let ikMode = false;

  const stopDrag = () => {
    if (!active) return;
    active = null;
    orbit.enabled = true;
    if (getState().tool === 'rotate') setState({ tool: 'orbit' });
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (pointerGuard.current !== 'none') return;
    if (getState().tool === 'paint') return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(handles, false);
    if (!hits.length) {
      // Don't clear prop selection here; prop picker / empty-click logic handles it.
      if (getState().selectedJoint) setSelectedJoint(null);
      return;
    }
    if (!pointerGuard.acquire('joint-drag', e.pointerId)) return;
    active = hits[0].object;
    if (getState().lockedJoints.includes(active.name)) { pointerGuard.release(e.pointerId); active = null; return; }
    ikMode = e.altKey || getState().settings.ikEnabled;
    setSelectedJoint(active.name, e.shiftKey);
    setState({ tool: 'rotate' });
    orbit.enabled = false;
    lastX = e.clientX;
    lastY = e.clientY;
    historyPushed = false;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!active || pointerGuard.current !== 'joint-drag' || pointerGuard.activePointerId !== e.pointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (dx === 0 && dy === 0) return;
    if (!historyPushed) { snapshotForHistory(); historyPushed = true; }
    lastX = e.clientX;
    lastY = e.clientY;

    // Alt-drag on end effectors uses simple IK chain distribution.
    if (ikMode && applyIkDrag(active.name, dx, dy)) return;

    const current = getJointRotation(active.name);
    const s = getState();
    const snap = s.snapEnabled ? (s.snapDegrees * Math.PI) / 180 : 0;
    const ny = snap ? snapValue(current.y + dx * 0.01, snap) : current.y + dx * 0.01;
    const nx = snap ? snapValue(current.x + dy * 0.01, snap) : current.x + dy * 0.01;
    setJointRotation(active.name, 'y', ny);
    setJointRotation(active.name, 'x', nx);
  });

  const release = (e: PointerEvent) => {
    if (pointerGuard.activePointerId !== e.pointerId) return;
    stopDrag();
    pointerGuard.release(e.pointerId);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);

  // Safety: if global guard is cleared (blur/tab hide), also clear local drag state.
  pointerGuard.onChange((lock) => {
    if (lock !== 'joint-drag') stopDrag();
  });
}

function snapValue(v: number, step: number) {
  return Math.round(v / step) * step;
}
