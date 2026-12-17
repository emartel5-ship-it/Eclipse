import * as THREE from "three";

// Creates the prototype resource visual. Gathering behavior stays in main.js.
export function createGatheringNode(scene) {
  const node = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x3c7848, roughness: 0.8 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x73e6b0,
    emissive: 0x1b8e61,
    emissiveIntensity: 1.2,
    roughness: 0.28,
    metalness: 0.12
  });
  for (let i = 0; i < 3; i++) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.65, 6), stemMat);
    stem.position.set((i - 1) * 0.22, 0.32, 0);
    stem.rotation.z = (i - 1) * -0.22;
    node.add(stem);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.2 + (i % 2) * 0.05, 0), crystalMat);
    crystal.position.set((i - 1) * 0.22, 0.72 + (i % 2) * 0.12, 0);
    crystal.rotation.z = (i - 1) * 0.25;
    crystal.castShadow = true;
    node.add(crystal);
  }
  node.position.set(2.2, 0, -1.8);
  node.traverse(obj => { if (obj.isMesh) obj.castShadow = true; });
  scene.add(node);
  return node;
}
