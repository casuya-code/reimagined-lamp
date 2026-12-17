import * as THREE from 'three';
import { createMaterials } from './materials';
import type { SceneSettings } from '../types/studio.types';

export interface Figure {
  root: THREE.Group;
  pivots: Record<string, THREE.Object3D>;
  handles: THREE.Object3D[];
  meshesByJoint: Record<string, THREE.Mesh>;
}

interface JointSpec {
  name: string;
  parent?: string;
  position: [number, number, number];
  size?: [number, number, number];
  handle?: boolean;
}

const SPEC: JointSpec[] = [
  { name: 'hips', position: [0, 1.35, 0], size: [0.7, 0.4, 0.35] },
  { name: 'spine', parent: 'hips', position: [0, 0.45, 0], size: [0.55, 0.7, 0.3] },
  { name: 'neck', parent: 'spine', position: [0, 0.55, 0], size: [0.18, 0.18, 0.18] },
  { name: 'head', parent: 'neck', position: [0, 0.32, 0], size: [0.42, 0.48, 0.4], handle: true },
  { name: 'shoulderL', parent: 'spine', position: [-0.45, 0.4, 0], size: [0.22, 0.2, 0.22] },
  { name: 'upperArmL', parent: 'shoulderL', position: [-0.35, 0, 0], size: [0.6, 0.18, 0.18], handle: true },
  { name: 'forearmL', parent: 'upperArmL', position: [-0.55, 0, 0], size: [0.5, 0.15, 0.15], handle: true },
  { name: 'handL', parent: 'forearmL', position: [-0.5, 0, 0], size: [0.16, 0.2, 0.12] },
  { name: 'shoulderR', parent: 'spine', position: [0.45, 0.4, 0], size: [0.22, 0.2, 0.22] },
  { name: 'upperArmR', parent: 'shoulderR', position: [0.35, 0, 0], size: [0.6, 0.18, 0.18], handle: true },
  { name: 'forearmR', parent: 'upperArmR', position: [0.55, 0, 0], size: [0.5, 0.15, 0.15], handle: true },
  { name: 'handR', parent: 'forearmR', position: [0.5, 0, 0], size: [0.16, 0.2, 0.12] },
  { name: 'thighL', parent: 'hips', position: [-0.25, -0.3, 0], size: [0.22, 0.7, 0.22], handle: true },
  { name: 'shinL', parent: 'thighL', position: [0, -0.7, 0], size: [0.18, 0.65, 0.18], handle: true },
  { name: 'footL', parent: 'shinL', position: [0, -0.65, 0.1], size: [0.2, 0.12, 0.35] },
  { name: 'thighR', parent: 'hips', position: [0.25, -0.3, 0], size: [0.22, 0.7, 0.22], handle: true },
  { name: 'shinR', parent: 'thighR', position: [0, -0.7, 0], size: [0.18, 0.65, 0.18], handle: true },
  { name: 'footR', parent: 'shinR', position: [0, -0.65, 0.1], size: [0.2, 0.12, 0.35] },
];

export function buildFigure(settings?: SceneSettings['figure']): Figure {
  const materials = createMaterials(settings || { color: '#c8cbe0', metalness: 0.15, roughness: 0.45 });
  const root = new THREE.Group();
  root.name = 'figure-root';
  const pivots: Record<string, THREE.Object3D> = {};
  const handles: THREE.Object3D[] = [];
  const meshesByJoint: Record<string, THREE.Mesh> = {};

  for (const joint of SPEC) {
    const pivot = new THREE.Group();
    pivot.name = joint.name;
    pivot.position.set(...joint.position);
    pivot.rotation.order = 'YXZ'; // more stable for yaw/pitch posing than default XYZ
    pivot.userData.joint = true;
    pivots[joint.name] = pivot;

    if (joint.parent) pivots[joint.parent].add(pivot);
    else root.add(pivot);

    if (joint.size) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...joint.size), materials.body.clone());
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = `${joint.name}-mesh`;
      mesh.userData.jointName = joint.name;
      mesh.userData.paintable = true;
      mesh.position.set(
        joint.name.includes('Arm') || joint.name.includes('forearm') ? (joint.name.endsWith('L') ? -joint.size[0] / 2 : joint.size[0] / 2) : 0,
        joint.name.includes('thigh') || joint.name.includes('shin') ? -joint.size[1] / 2 : 0,
        0
      );
      pivot.add(mesh);
      meshesByJoint[joint.name] = mesh;
    }

    if (joint.handle) {
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), materials.joint.clone());
      handle.name = joint.name;
      handle.userData.isJointHandle = true;
      handle.userData.joint = joint.name;
      pivot.add(handle);
      handles.push(handle);
    }
  }

  return { root, pivots, handles, meshesByJoint };
}
