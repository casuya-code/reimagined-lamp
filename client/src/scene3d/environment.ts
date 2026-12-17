import * as THREE from 'three';

export interface Environment {
  group: THREE.Group;
  update: (dt: number) => void;
}

export function buildEnvironment(): Environment {
  const group = new THREE.Group();

  const platform = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.2, 0.35, 64),
    new THREE.MeshStandardMaterial({ color: 0x1b2140, roughness: 0.85, metalness: 0.1 })
  );
  platform.position.y = -0.18;
  platform.receiveShadow = true;
  group.add(platform);

  const underside = new THREE.Mesh(
    new THREE.ConeGeometry(4.1, 2.6, 10, 1),
    new THREE.MeshStandardMaterial({ color: 0x12162b, roughness: 1, flatShading: true })
  );
  underside.rotation.x = Math.PI;
  underside.position.y = -1.5;
  group.add(underside);

  // Floating landmark shards around the rig.
  const shardMat = new THREE.MeshStandardMaterial({ color: 0x2a3263, roughness: 0.6, metalness: 0.25, flatShading: true });
  const shards: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 + Math.random() * 0.35, 0), shardMat);
    const angle = (i / 7) * Math.PI * 2;
    shard.position.set(Math.cos(angle) * 4.8, 0.8 + Math.random() * 1.6, Math.sin(angle) * 4.8);
    shard.userData.baseY = shard.position.y;
    shards.push(shard);
    group.add(shard);
  }

  // Stylised waterfall: translucent cyan ribbons falling off the island edge.
  const waterMat = new THREE.MeshBasicMaterial({
    color: 0x43d6c0,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ribbons: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.35 + i * 0.1, 2.6), waterMat.clone());
    ribbon.position.set(-3.6 + i * 0.3, -1.4, 1.2 + i * 0.25);
    ribbon.rotation.y = 0.2 + i * 0.15;
    (ribbon.material as THREE.MeshBasicMaterial).opacity = 0.3 - i * 0.06;
    ribbons.push(ribbon);
    group.add(ribbon);
  }

  const mistGeo = new THREE.BufferGeometry();
  const count = 120;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = -3.6 + Math.random() * 1.2;
    positions[i * 3 + 1] = -2.6 + Math.random() * 1.6;
    positions[i * 3 + 2] = 1 + Math.random() * 1.2;
  }
  mistGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mist = new THREE.Points(
    mistGeo,
    new THREE.PointsMaterial({ color: 0x9ff5ea, size: 0.05, transparent: true, opacity: 0.7 })
  );
  group.add(mist);

  let time = 0;
  return {
    group,
    update(dt) {
      time += dt;
      shards.forEach((shard, i) => {
        shard.rotation.y += dt * (0.2 + i * 0.03);
        shard.position.y = (shard.userData.baseY as number) + Math.sin(time * 0.8 + i) * 0.08;
      });
      ribbons.forEach((ribbon, i) => {
        ribbon.position.y = -1.4 + Math.sin(time * 2 + i) * 0.08;
        ribbon.scale.y = 1 + Math.sin(time * 3 + i * 0.7) * 0.06;
      });
      mist.rotation.y += dt * 0.05;
    },
  };
}
