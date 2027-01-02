import test from "node:test";
import assert from "node:assert/strict";
import { getHighlandsRockPlacementPlan } from "./highlands-rock-placement-plan.js";

const bounds = {
  minX: 850, maxX: 1150,
  minZ: -1650, maxZ: -1350
};

test("Highlands talus plan never promotes unreviewed or pending rock models", () => {
  const plan = getHighlandsRockPlacementPlan(bounds);
  assert.equal(plan.instanceCount, 0);
  assert.deepEqual(plan.eligibleAssetIds, []);
  assert.equal(plan.reason, "no-approved-rock-assets");
});

test("only imported, non-source-only, reviewed rock definitions are eligible", () => {
  const assetDefinitions = {
    approved: { role: "rock", status: "imported", artDirectionReview: "approved" },
    reviewUnspecified: { role: "rock", status: "imported" },
    unreviewed: { role: "rock", status: "imported", artDirectionReview: "unreviewed" },
    pending: { role: "rock", status: "pending", artDirectionReview: "approved" },
    source: { role: "rock", status: "imported", sourceOnly: true, artDirectionReview: "approved" },
    tree: { role: "canopy", status: "imported", artDirectionReview: "approved" }
  };
  const plan = getHighlandsRockPlacementPlan(bounds, {
    assetDefinitions,
    sampleSurface: () => ({ terrainHeight: 240 })
  });
  assert.deepEqual(plan.eligibleAssetIds, ["approved", "reviewUnspecified"]);
  assert.equal(plan.instanceCount, 0);
  assert.equal(plan.reason, "no-valid-talus-sites");
});

test("flat terrain does not receive cliff-base talus placements", () => {
  const plan = getHighlandsRockPlacementPlan(bounds, {
    assetDefinitions: {
      approved_boulder: {
        role: "rock",
        status: "imported",
        artDirectionReview: "approved"
      }
    },
    sampleSurface: () => ({ terrainHeight: 240 })
  });
  assert.equal(plan.instanceCount, 0);
  assert.equal(plan.reason, "no-valid-talus-sites");
});

test("invalid bounds and caps fail safely", () => {
  assert.equal(getHighlandsRockPlacementPlan(null).reason, "invalid-options");
  assert.equal(getHighlandsRockPlacementPlan(bounds, { maxInstances: 0 }).reason, "instance-cap-zero");
  assert.equal(getHighlandsRockPlacementPlan({
    minX: 20, maxX: 10, minZ: 0, maxZ: 10
  }).instanceCount, 0);
});
