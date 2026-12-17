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


test("successful GLTF scenes are reused across chunk catalog requests", async () => {
  let loadCount = 0;
  const scene = new Group();
  const loadModel = async () => { loadCount++; return { scene }; };
  const first = await loadAncientForestAssetCatalog(
    ["fern_cluster"], { loadModel }
  );
  const second = await loadAncientForestAssetCatalog(
    ["fern_cluster"], { loadModel }
  );
  assert.equal(loadCount, 1);
  assert.equal(first.catalog.get("fern_cluster"), scene);
  assert.equal(second.catalog.get("fern_cluster"), scene);
});

test("failed GLTF loads are not cached and can be retried", async () => {
  let loadCount = 0;
  const loadModel = async () => {
    loadCount++;
    if (loadCount === 1) throw new Error("temporary network failure");
    return { scene: new Group() };
  };
  const first = await loadAncientForestAssetCatalog(
    ["fern_cluster"], { loadModel }
  );
  const second = await loadAncientForestAssetCatalog(
    ["fern_cluster"], { loadModel }
  );
  assert.equal(first.failedAssets.length, 1);
  assert.equal(second.loadedAssetIds[0], "fern_cluster");
  assert.equal(loadCount, 2);
});
