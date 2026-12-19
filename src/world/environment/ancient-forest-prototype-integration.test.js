import test from "node:test";
import assert from "node:assert/strict";
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from "three";
import { addAncientForestPrototypeVegetation } from "./ancient-forest-prototype-integration.js";
import { ANCIENT_FOREST_PLACEMENT_ZONES } from "./ancient-forest-placement.js";
import { PROTOTYPE_WORLD_ORIGIN } from "../terrain/prototype-world-transform.js";

const rangerZone = ANCIENT_FOREST_PLACEMENT_ZONES.find(zone => zone.id === "ranger-clearing");
const rangerBounds = {
  minX: rangerZone.center[0] - rangerZone.radius,
  maxX: rangerZone.center[0] + rangerZone.radius,
  minZ: rangerZone.center[1] - rangerZone.radius,
  maxZ: rangerZone.center[1] + rangerZone.radius
};

function makeTemplate() {
  const root = new Group();
  root.add(new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial()));
  return root;
}

test("prototype integration transforms authored world placements and adds real catalog meshes", async () => {
  const scene = new Group();
  let requestedIds = [];
  const result = await addAncientForestPrototypeVegetation(scene, rangerBounds, {
    loadCatalog: async assetIds => {
      requestedIds = assetIds;
      const catalog = new Map(assetIds.map(assetId => [assetId, makeTemplate()]));
      return { catalog, loadedAssetIds: assetIds, missingAssetIds: [] };
    }
  });

  assert.ok(result.plannedInstanceCount > 0);
  assert.equal(result.renderedInstanceCount, result.plannedInstanceCount);
  assert.deepEqual(result.excludedAssetIds, []);
  assert.deepEqual(result.failedAssets, []);
  assert.ok(Array.isArray(result.loadedAssetIds));
  assert.ok(Array.isArray(result.missingAssetIds));
  assert.equal(result.group.parent, scene);
  assert.ok(requestedIds.length > 0);
  assert.ok(requestedIds.length <= 8, "prototype chunk should load at most eight unique model files");
  assert.ok(result.localInstancePlan.instances.every(instance =>
    Math.abs(instance.x) <= 256 && Math.abs(instance.z) <= 256
  ));

  const firstWorldInstance = result.localInstancePlan.instances[0];
  const originalZone = rangerZone;
  assert.ok(firstWorldInstance.x >= originalZone.center[0] - originalZone.radius - PROTOTYPE_WORLD_ORIGIN.worldX);
});

test("prototype integration validates scene, instance cap and loader", async () => {
  await assert.rejects(
    addAncientForestPrototypeVegetation(null, rangerBounds),
    /scene or group/
  );
  await assert.rejects(
    addAncientForestPrototypeVegetation(new Group(), rangerBounds, { maxInstances: -1 }),
    /non-negative integer/
  );
  await assert.rejects(
    addAncientForestPrototypeVegetation(new Group(), rangerBounds, { loadCatalog: null }),
    /catalog loader/
  );
});
