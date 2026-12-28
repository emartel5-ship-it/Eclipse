import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  buildHighlandsApproachSceneObject,
  HIGHLANDS_APPROACH_TEXTURE_TILE_METERS
} from "./highlands-approach-scene.js";
import { PROTOTYPE_WORLD_ORIGIN } from "./prototype-world-transform.js";

test("Mossfall-to-Broken-Pass trail is integrated without detached verge strips", () => {
  const forestTrail = new THREE.MeshStandardMaterial();
  const highlandTrail = new THREE.MeshStandardMaterial();
  const route = buildHighlandsApproachSceneObject({
    forestTrailMaterial: forestTrail,
    highlandTrailMaterial: highlandTrail,
    castShadow: false
  });
  assert.ok(route instanceof THREE.Group);
  assert.equal(route.userData.sceneIntegrated, true);
  assert.equal(route.userData.routeId, "mossfall-to-broken-pass");
  assert.ok(route.userData.routeSectionCount > 30);
  assert.equal(route.userData.trailMeshCount, 2);
  assert.equal(route.userData.vergeMeshCount, 0);
  assert.equal(route.children.length, 2);
  assert.ok(route.children.every(mesh => mesh.userData.kind !== "verge"));
  assert.ok(route.children.every(mesh => mesh.isMesh));
  assert.ok(route.children.every(mesh =>
    mesh.geometry.getAttribute("position")?.count > 0 &&
    mesh.geometry.getAttribute("normal")?.count === mesh.geometry.getAttribute("position").count &&
    mesh.geometry.getAttribute("uv")?.count === mesh.geometry.getAttribute("position").count &&
    mesh.geometry.index?.count > 0
  ));
  assert.ok(route.children.some(mesh => mesh.material === forestTrail));
  assert.ok(route.children.some(mesh => mesh.material === highlandTrail));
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
  assert.equal(route.children.some(mesh => mesh.userData.kind === "verge"), false);
});


test("Highlands trail UVs use the matching world-scale tile for each PBR surface", () => {
  const route = buildHighlandsApproachSceneObject();
  for (const mesh of route.children) {
    const tileMeters = HIGHLANDS_APPROACH_TEXTURE_TILE_METERS[mesh.userData.surface];
    const positions = mesh.geometry.getAttribute("position");
    const uvs = mesh.geometry.getAttribute("uv");
    assert.ok(tileMeters > 0);
    const firstRowWidth = Math.hypot(
      positions.getX(1) - positions.getX(0),
      positions.getZ(1) - positions.getZ(0)
    );
    assert.ok(Math.abs(uvs.getY(1) - firstRowWidth / tileMeters) < 1e-5,
      mesh.userData.surface + " cross-trail texture scale should match its PBR tile size");

    const nextRowDistance = Math.hypot(
      positions.getX(2) - positions.getX(0),
      positions.getZ(2) - positions.getZ(0)
    );
    assert.ok(Math.abs(uvs.getX(2) - nextRowDistance / tileMeters) < 1e-5,
      mesh.userData.surface + " along-trail texture scale should match its PBR tile size");
  }
});
