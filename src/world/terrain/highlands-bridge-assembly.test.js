import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildHighlandsBridgeAssembly } from "./highlands-bridge-assembly.js";

test("complete Highlands ravine bridge assembles into six render meshes", () => {
  const bridge = buildHighlandsBridgeAssembly();
  assert.ok(bridge instanceof THREE.Group);
  assert.equal(bridge.name, "ECLIPSEHighlandsRavineBridge");
  assert.equal(bridge.children.length, 3);
  assert.equal(bridge.userData.renderMeshCount, 6);
  assert.ok(bridge.userData.plankCount > 0);
  assert.ok(bridge.userData.supportBeamCount > 0);
  assert.equal(bridge.userData.guardrailRunCount, 2);
  assert.ok(bridge.getObjectByName("HighlandsBridgeTimberDeck"));
  assert.ok(bridge.getObjectByName("HighlandsBridgeMetalFasteners"));
  assert.ok(bridge.getObjectByName("HighlandsBridgeStructuralSupports"));
  assert.ok(bridge.getObjectByName("HighlandsBridgeGuardrailInfill"));
  assert.ok(bridge.getObjectByName("HighlandsBridgeGuardrailPosts"));
  assert.ok(bridge.getObjectByName("HighlandsBridgeGuardrailTopRails"));
});

test("bridge assembly accepts shared approach data and materials", () => {
  const wood = new THREE.MeshStandardMaterial();
  const fastener = new THREE.MeshStandardMaterial();
  const support = new THREE.MeshStandardMaterial();
  const bridge = buildHighlandsBridgeAssembly({
    woodMaterial: wood,
    fastenerMaterial: fastener,
    supportMaterial: support,
    castShadow: false,
    receiveShadow: false
  });
  assert.equal(bridge.getObjectByName("HighlandsBridgeTimberDeck").material, wood);
  assert.equal(bridge.getObjectByName("HighlandsBridgeMetalFasteners").material, fastener);
  assert.equal(bridge.getObjectByName("HighlandsBridgeStructuralSupports").material, support);
  const meshes = [];
  bridge.traverse(object => { if (object.isMesh) meshes.push(object); });
  assert.ok(meshes.every(mesh => !mesh.castShadow && !mesh.receiveShadow));
});

test("bridge assembly rejects invalid surface input", () => {
  assert.throws(() => buildHighlandsBridgeAssembly({ surfaceData: {} }),
    /could not build deck or support geometry/);
});
