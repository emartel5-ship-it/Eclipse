import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildHighlandsBridgeSupportMesh } from "./highlands-bridge-support-mesh.js";
import { buildHighlandsBridgeSupportData } from "./highlands-bridge-support.js";

test("Highlands bridge supports become one batched Three.js mesh", () => {
  const data = buildHighlandsBridgeSupportData();
  assert.ok(data);
  const mesh = buildHighlandsBridgeSupportMesh(data);
  assert.ok(mesh instanceof THREE.Mesh);
  assert.equal(mesh.name, "HighlandsBridgeStructuralSupports");
  assert.equal(mesh.userData.beamCount,
    data.girders.length + data.crossBeams.length + data.diagonalBraces.length);
  assert.equal(mesh.geometry.getAttribute("position").count,
    [...data.girders, ...data.crossBeams, ...data.diagonalBraces]
      .reduce((sum, beam) => sum + beam.vertexCount, 0));
  assert.equal(mesh.geometry.getAttribute("normal").count,
    mesh.geometry.getAttribute("position").count);
  assert.ok(mesh.geometry.index.count > 0);
  assert.ok(mesh.castShadow && mesh.receiveShadow);
  assert.ok(mesh.material instanceof THREE.MeshStandardMaterial);
});

test("bridge support adapter rejects invalid data", () => {
  assert.throws(() => buildHighlandsBridgeSupportMesh(null), /valid support data/);
  assert.throws(() => buildHighlandsBridgeSupportMesh({
    girders: [{}], crossBeams: [], diagonalBraces: []
  }), /invalid beam geometry/);
});

test("bridge support adapter accepts material and shadow overrides", () => {
  const material = new THREE.MeshStandardMaterial({ color: 0x777777 });
  const mesh = buildHighlandsBridgeSupportMesh(buildHighlandsBridgeSupportData(), {
    material,
    castShadow: false,
    receiveShadow: false
  });
  assert.equal(mesh.material, material);
  assert.equal(mesh.castShadow, false);
  assert.equal(mesh.receiveShadow, false);
});
