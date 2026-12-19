import * as THREE from "three";
import { buildRockFootprint } from "../collisions/rock-footprint.js";

// Builds the temporary trees and rocks used by the prototype map.
// Collision records are returned to main.js so the existing player collision
// and surface logic continues to use the same shared data.
export function createPrototypeEnvironment(scene, { includeTraversalTestProps = false } = {}) {
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x574333, roughness: 1 });
  const leafMats = [0x385b43, 0x46694b, 0x55754e].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x777b70, roughness: 1 });
  // Lightweight temporary circular colliders for the prototype trees and rocks.
  const environmentColliders = includeTraversalTestProps ? [{
    type: "climbable", x: 0, z: -5.35, width: 4.4, depth: 0.35
  }] : [];
  
  function addTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.22, .34, 2.7, 7), trunkMat);
    trunk.position.y = 1.35;
    trunk.castShadow = true;
    tree.add(trunk);
    for (let j = 0; j < 3; j++) {
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25 - j * .16, 1), leafMats[(j + Math.round(x + z)) % leafMats.length]);
      crown.position.set((j % 2) * .25 - .12, 2.5 + j * .72, 0);
      crown.scale.set(1.1, 1.05, 1);
      crown.castShadow = true;
      tree.add(crown);
    }
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    scene.add(tree);
    // Collision is based on the trunk, not the wide decorative canopy.
    environmentColliders.push({ type: "tree", x, z, radius: 0.38 * scale });
  }
  function addRock(x, z, scale = 1) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
    rock.position.set(x, .35 * scale, z);
    rock.scale.set(1.1 * scale, .65 * scale, .9 * scale);
    rock.rotation.set(.2, x * .13, .1);
    rock.castShadow = true;
    rock.receiveShadow = true;
    scene.add(rock);
    rock.updateMatrixWorld(true);
    environmentColliders.push({
      type: "rock",
      x,
      z,
      top: 1.0 * scale,
      rayTop: 2.8 * scale + 0.5,
      mesh: rock,
      footprint: buildRockFootprint(rock)
    });
  }
  if (includeTraversalTestProps) {
    for (let i = 0; i < 34; i++) {
      const a = i * 2.399;
      const r = 13 + (i % 5) * 3.2;
      addTree(Math.cos(a) * r, Math.sin(a) * r, .75 + (i % 4) * .13);
    }
    for (let i = 0; i < 20; i++) {
      const a = i * 2.1;
      const r = 5 + (i % 4) * 2.2;
      addRock(Math.cos(a) * r, Math.sin(a) * r, .5 + (i % 3) * .25);
    }
  }
  return environmentColliders;
}
