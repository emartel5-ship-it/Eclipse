import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { buildHighlandsApproachSceneObject } from "./highlands-approach-scene.js";
import { PROTOTYPE_WORLD_ORIGIN } from "./prototype-world-transform.js";

test("Mossfall-to-Broken-Pass trail and verges are integrated into the live scene", () => {
  const forestTrail = new THREE.MeshStandardMaterial();
  const highlandTrail = new THREE.MeshStandardMaterial();
  const forestVerge = new THREE.MeshStandardMaterial();
  const highlandVerge = new THREE.MeshStandardMaterial();
  const route = buildHighlandsApproachSceneObject({
    forestTrailMaterial: forestTrail,
    highlandTrailMaterial: highlandTrail,
    forestShoulderMaterial: forestVerge,
    highlandShoulderMaterial: highlandVerge,
    castShadow: false
  });
  assert.ok(route instanceof THREE.Group);
  assert.equal(route.userData.sceneIntegrated, true);
  assert.equal(route.userData.routeId, "mossfall-to-broken-pass");
  assert.ok(route.userData.routeSectionCount > 30);
  assert.equal(route.userData.trailMeshCount, 2);
  assert.ok(route.userData.vergeMeshCount >= 2);
  assert.ok(route.children.every(mesh => mesh.isMesh));
  assert.ok(route.children.every(mesh =>
    mesh.geometry.getAttribute("position")?.count > 0 &&
    mesh.geometry.getAttribute("normal")?.count === mesh.geometry.getAttribute("position").count &&
    mesh.geometry.getAttribute("uv")?.count === mesh.geometry.getAttribute("position").count &&
    mesh.geometry.index?.count > 0
  ));
  assert.ok(route.children.some(mesh => mesh.material === forestTrail));
  assert.ok(route.children.some(mesh => mesh.material === highlandTrail));
  assert.ok(route.children.some(mesh => mesh.material === forestVerge));
  assert.ok(route.children.some(mesh => mesh.material === highlandVerge));
  assert.ok(route.children.every(mesh => !mesh.castShadow));
  assert.deepEqual(route.position.toArray(), [
    -PROTOTYPE_WORLD_ORIGIN.worldX,
    -PROTOTYPE_WORLD_ORIGIN.worldY,
    -PROTOTYPE_WORLD_ORIGIN.worldZ
  ]);
});

test("the bridge span remains reserved for the modeled timber deck", () => {
  const route = buildHighlandsApproachSceneObject();
  assert.ok(route.children.every(mesh => mesh.userData.surface !== "bridge"));
  assert.ok(route.children.some(mesh => mesh.userData.surface === "forest-trail"));
  assert.ok(route.children.some(mesh => mesh.userData.surface === "highland-trail"));
});
