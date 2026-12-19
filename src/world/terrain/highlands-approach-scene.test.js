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


test("approach surface sampler follows rendered trail ribbons but excludes verges", async () => {
  const { createHighlandsApproachSurfaceSampler } = await import("./highlands-approach-scene.js");
  const route = buildHighlandsApproachSceneObject();
  const trail = route.children.find(mesh => mesh.userData.kind === "trail");
  const positions = trail.geometry.getAttribute("position");
  const indices = trail.geometry.index;
  const a = indices.getX(0), b = indices.getX(1), c = indices.getX(2);
  const x = (positions.getX(a) + positions.getX(b) + positions.getX(c)) / 3;
  const z = (positions.getZ(a) + positions.getZ(b) + positions.getZ(c)) / 3;
  const expectedY = (positions.getY(a) + positions.getY(b) + positions.getY(c)) / 3 -
    PROTOTYPE_WORLD_ORIGIN.worldY;
  const sample = createHighlandsApproachSurfaceSampler(route);
  const height = sample(x - PROTOTYPE_WORLD_ORIGIN.worldX, z - PROTOTYPE_WORLD_ORIGIN.worldZ);
  assert.ok(Number.isFinite(height));
  assert.ok(Math.abs(height - expectedY) < 0.1);
  assert.equal(sample(10000, 10000), null);
  assert.ok(route.children.some(mesh => mesh.userData.kind === "verge"));
});
