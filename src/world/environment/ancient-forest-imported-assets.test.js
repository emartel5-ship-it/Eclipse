import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { ANCIENT_FOREST_ASSET_MANIFEST } from "./ancient-forest-asset-manifest.js";
import { TEMPERATE_FOREST_MODEL_CATALOG, TEMPERATE_FOREST_ASSET_ROLES } from "./temperate-forest-model-catalog.js";
import { STYLIZED_FOREST_MODEL_CATALOG, STYLIZED_FOREST_ASSET_ROLES } from "./stylized-forest-accent-catalog.js";

const publicRoot = path.resolve("public");

test("every imported Ancient Forest model has a valid scene and all local dependencies", async () => {
  const imported = Object.entries(ANCIENT_FOREST_ASSET_MANIFEST)
    .filter(([, definition]) => definition.status === "imported");
  assert.ok(imported.length >= 7, "the first verified forest batch should remain present");

  const uniquePaths = new Set(imported.map(([, definition]) => definition.path));
  const candidateTreeKitIds = [
    "freegameui_broadleaf_kit",
    "freegameui_conifer_kit",
    "freegameui_cherry_kit",
    "freegameui_seasonal_kit"
  ];
  for (const assetId of candidateTreeKitIds) {
    const definition = ANCIENT_FOREST_ASSET_MANIFEST[assetId];
    assert.equal(definition?.status, "imported", `${assetId} must have a staged local model file`);
    assert.equal(definition?.artDirectionReview, "unreviewed",
      `${assetId} must remain excluded from approved art until visual review`);
    assert.equal(definition?.artDirectionTier, "candidate");
  }
  assert.equal(uniquePaths.size, imported.length, "each imported slot must point to its own source model");

  for (const [assetId, definition] of imported) {
    const modelPath = path.resolve(publicRoot, definition.path.replace(/^\//, ""));
    const bytes = await readFile(modelPath);
    assert.ok(bytes.length > 0, `${assetId} model file must not be empty`);

    if (modelPath.endsWith(".gltf")) {
      const gltf = JSON.parse(bytes.toString("utf8"));
      assert.equal(gltf.asset?.version, "2.0", `${assetId} must be glTF 2.0`);
      assert.ok(Array.isArray(gltf.meshes) && gltf.meshes.length > 0, `${assetId} must contain meshes`);

      const dependencies = [
        ...(gltf.buffers ?? []).map(item => item.uri),
        ...(gltf.images ?? []).map(item => item.uri)
      ].filter(uri => uri && !uri.startsWith("data:"));

      for (const uri of dependencies) {
        const decoded = decodeURIComponent(uri);
        assert.ok(!decoded.startsWith("/") && !decoded.split(/[\\/]/).includes(".."),
          `${assetId} has an unsafe dependency URI: ${uri}`);
        const dependencyPath = path.resolve(path.dirname(modelPath), decoded);
        assert.ok(dependencyPath.startsWith(path.dirname(modelPath) + path.sep),
          `${assetId} dependency escapes its asset directory: ${uri}`);
        await access(dependencyPath);
      }
    } else {
      assert.equal(bytes.subarray(0, 4).toString(), "glTF", `${assetId} must be a valid GLB`);
    }
  }
});


test("forest library contains more than 100 unique tree, shrub, wetland and groundcover models", () => {
  assert.equal(Object.keys(TEMPERATE_FOREST_MODEL_CATALOG).length, 108);
  assert.equal(Object.keys(STYLIZED_FOREST_MODEL_CATALOG).length, 48);

  const temperateRoleIds = Object.values(TEMPERATE_FOREST_ASSET_ROLES).flat();
  const accentRoleIds = Object.values(STYLIZED_FOREST_ASSET_ROLES).flat();
  assert.equal(temperateRoleIds.length, 108);
  assert.equal(new Set(temperateRoleIds).size, 108);
  assert.deepEqual([...temperateRoleIds].sort(), Object.keys(TEMPERATE_FOREST_MODEL_CATALOG).sort());
  assert.equal(accentRoleIds.length, 48);
  assert.equal(new Set(accentRoleIds).size, 48);
  assert.deepEqual([...accentRoleIds].sort(), Object.keys(STYLIZED_FOREST_MODEL_CATALOG).sort());

  const polyhavenVegetationIds = [
    "fern_cluster", "shrub_02", "shrub_03", "shrub_04", "nettle_plant", "periwinkle_plant",
    "shrub_sorrel_01", "weed_plant_02", "dandelion_01"
  ];
  for (const assetId of polyhavenVegetationIds) {
    assert.equal(ANCIENT_FOREST_ASSET_MANIFEST[assetId]?.status, "imported");
  }

  const temperateVegetation = [
    ...TEMPERATE_FOREST_ASSET_ROLES.canopy,
    ...TEMPERATE_FOREST_ASSET_ROLES.understory,
    ...TEMPERATE_FOREST_ASSET_ROLES.wetland,
    ...TEMPERATE_FOREST_ASSET_ROLES.groundcover
  ];
  const accentVegetation = [
    ...STYLIZED_FOREST_ASSET_ROLES.canopy,
    ...STYLIZED_FOREST_ASSET_ROLES.understory,
    ...STYLIZED_FOREST_ASSET_ROLES.groundcover
  ];
  const vegetationCount = new Set([
    ...temperateVegetation,
    ...accentVegetation,
    ...polyhavenVegetationIds
  ]).size;
  assert.equal(vegetationCount, 118);
  assert.ok(vegetationCount > 100);
});
