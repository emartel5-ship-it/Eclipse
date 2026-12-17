import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { loadAncientForestAssetCatalog } from "./ancient-forest-asset-loader.js";

test("pending assets are reported without attempting fake or placeholder loads", async () => {
  let loadCount = 0;
  const result = await loadAncientForestAssetCatalog(
    ["ancient_broadleaf_a", "hero_tree", "not-a-real-slot"],
    { loadModel: async () => { loadCount++; return { scene: new Group() }; } }
  );
  assert.equal(loadCount, 0);
  assert.deepEqual(result.loadedAssetIds, []);
  assert.deepEqual(result.missingAssetIds, [
    "ancient_broadleaf_a",
    "hero_tree",
    "not-a-real-slot"
  ]);
});

test("loader validates its input and loader function", async () => {
  await assert.rejects(
    loadAncientForestAssetCatalog("ancient_broadleaf_a"),
    /array/
  );
  await assert.rejects(
    loadAncientForestAssetCatalog([], { loadModel: null }),
    /loader function/
  );
});

test("catalog returns an isolated map and stable requested IDs", async () => {
  const result = await loadAncientForestAssetCatalog(
    ["ancient_broadleaf_a", "ancient_broadleaf_a"],
    { loadModel: async () => ({ scene: new Group() }) }
  );
  assert.deepEqual(result.requestedAssetIds, ["ancient_broadleaf_a"]);
  assert.equal(result.catalog.size, 0);
  assert.ok(Object.isFrozen(result));
});
