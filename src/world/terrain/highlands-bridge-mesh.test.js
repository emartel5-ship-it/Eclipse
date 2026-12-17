import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildHighlandsBridgeDeckMesh } from "./highlands-bridge-mesh.js";
import { buildHighlandsBridgeDeckData } from "./highlands-bridge-deck.js";

test("Highlands bridge deck becomes two batched Three.js meshes", () => {
  const data = buildHighlandsBridgeDeckData();
  const group = buildHighlandsBridgeDeckMesh(data);
  assert.ok(group instanceof THREE.Group);
  assert.equal(group.name, "HighlandsRavineBridgeDeck");
  assert.equal(group.userData.plankCount, data.plankCount);
  assert.equal(group.userData.batchedMeshCount, 2);
  assert.equal(group.children.length, 2);

  const timber = group.getObjectByName("HighlandsBridgeTimberDeck");
  const fasteners = group.getObjectByName("HighlandsBridgeMetalFasteners");
  assert.ok(timber instanceof THREE.Mesh);
  assert.ok(fasteners instanceof THREE.Mesh);
  assert.equal(timber.geometry.getAttribute("position").count, data.plankCount * 8);
  assert.equal(timber.geometry.getAttribute("normal").count, data.plankCount * 8);
  assert.equal(timber.geometry.getAttribute("uv").count, data.plankCount * 8);
  assert.equal(timber.geometry.getAttribute("color").count, data.plankCount * 8);
  assert.equal(timber.geometry.index.count, data.plankCount * 36);
  assert.equal(fasteners.geometry.getAttribute("position").count,
    data.planks.reduce((sum, plank) => sum + plank.fasteners.reduce(
      (inner, fastener) => inner + fastener.vertexCount, 0), 0));
  assert.ok(timber.material.vertexColors);
  assert.ok(timber.castShadow && timber.receiveShadow);
  assert.ok(fasteners.castShadow && fasteners.receiveShadow);
});

test("bridge mesh adapter rejects missing and malformed geometry", () => {
  assert.throws(() => buildHighlandsBridgeDeckMesh(null), /non-empty plank data/);
  assert.throws(() => buildHighlandsBridgeDeckMesh({ planks: [{}] }), /invalid plank geometry/);
});

test("bridge mesh adapter supports caller-provided materials and shadow settings", () => {
  const wood = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const metal = new THREE.MeshStandardMaterial({ color: 0x888888 });
  const group = buildHighlandsBridgeDeckMesh(buildHighlandsBridgeDeckData(), {
    woodMaterial: wood,
    fastenerMaterial: metal,
    castShadow: false,
    receiveShadow: false
  });
  assert.equal(group.getObjectByName("HighlandsBridgeTimberDeck").material, wood);
  assert.equal(group.getObjectByName("HighlandsBridgeMetalFasteners").material, metal);
  for (const mesh of group.children) {
    assert.equal(mesh.castShadow, false);
    assert.equal(mesh.receiveShadow, false);
  }
});
