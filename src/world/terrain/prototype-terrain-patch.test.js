import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildPrototypeTerrainPatchMesh } from "./prototype-terrain-patch.js";

test("prototype terrain patch creates bounded local Three.js terrain", () => {
  const mesh = buildPrototypeTerrainPatchMesh();
  assert.ok(mesh instanceof THREE.Mesh);
  assert.equal(mesh.name, "ECLIPSEPrototypeTerrainPatch");
  assert.equal(mesh.userData.localOrigin.x, 0);
  assert.equal(mesh.userData.localOrigin.z, 0);
  assert.equal(mesh.userData.halfExtent, 256);
  assert.equal(mesh.userData.worldWidth, 512);
  assert.equal(mesh.userData.worldDepth, 512);
  assert.ok(mesh.userData.acceptedCells > 0);
  assert.ok(mesh.geometry.getAttribute("position").count > 0);
  assert.ok(mesh.geometry.getAttribute("color").count > 0);
  assert.ok(mesh.geometry.getAttribute("normal").count > 0);
  assert.ok(mesh.geometry.index.count > 0);

  const positions = mesh.geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    assert.ok(Number.isFinite(positions.getX(i)));
    assert.ok(Number.isFinite(positions.getY(i)));
    assert.ok(Number.isFinite(positions.getZ(i)));
    assert.ok(Math.abs(positions.getX(i)) <= 256.001);
    assert.ok(Math.abs(positions.getZ(i)) <= 256.001);
  }
});

test("prototype terrain patch accepts custom material and render options", () => {
  const material = new THREE.MeshStandardMaterial({ color: 0xabcdef });
  const mesh = buildPrototypeTerrainPatchMesh({
    halfExtent: 48,
    cellSize: 8,
    material,
    castShadow: true,
    receiveShadow: false
  });
  assert.equal(mesh.material, material);
  assert.equal(mesh.castShadow, true);
  assert.equal(mesh.receiveShadow, false);
  assert.equal(mesh.userData.cellSize, 8);
});

test("prototype terrain patch rejects invalid dimensions and empty surface bounds", () => {
  assert.throws(() => buildPrototypeTerrainPatchMesh({ halfExtent: 0 }), /halfExtent/);
  assert.throws(() => buildPrototypeTerrainPatchMesh({ cellSize: -1 }), /cellSize/);
  assert.throws(() => buildPrototypeTerrainPatchMesh({ maxSubdivisionDepth: 99 }), /maxSubdivisionDepth/);
});
