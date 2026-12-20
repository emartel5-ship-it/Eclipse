import test from "node:test";
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { ANCIENT_FOREST_ASSET_MANIFEST } from "./ancient-forest-asset-manifest.js";
import { TEMPERATE_FOREST_MODEL_CATALOG, TEMPERATE_FOREST_ASSET_ROLES } from "./temperate-forest-model-catalog.js";
import { STYLIZED_FOREST_MODEL_CATALOG, STYLIZED_FOREST_ASSET_ROLES } from "./stylized-forest-accent-catalog.js";
import { ANCIENT_FOREST_PLACEMENT_ZONES } from "./ancient-forest-placement.js";

const publicRoot = path.resolve("public");

test("every imported Ancient Forest model has a valid scene and all local dependencies", async () => {
  const imported = Object.entries(ANCIENT_FOREST_ASSET_MANIFEST)
    .filter(([, definition]) => definition.status === "imported");
  assert.ok(imported.length >= 7, "the first verified forest batch should remain present");

  const sourceModelEntries = imported.filter(([, definition]) => !definition.sourceAssetId);
  const uniquePaths = new Set(sourceModelEntries.map(([, definition]) => definition.path));
  assert.equal(uniquePaths.size, sourceModelEntries.length,
    "each source model file should have one canonical manifest slot");
  for (const [assetId, definition] of imported) {
    if (!definition.sourceAssetId) continue;
    const source = ANCIENT_FOREST_ASSET_MANIFEST[definition.sourceAssetId];
    assert.equal(source?.path, definition.path, assetId + " must reference its source scene");
    assert.ok(typeof definition.nodeName === "string" && definition.nodeName.length > 0,
      assetId + " must identify one independently selectable mesh node");
  }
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
  assert.equal(sourceModelEntries.length, 175, "variant slots must not be counted as extra source files");

  for (const [assetId, definition] of imported) {
    if (definition.path.startsWith("https://")) {
      assert.equal(definition.license, "CC0-1.0", assetId + " external source must remain CC0");
      assert.ok(definition.sourceUrl?.startsWith("https://tevy.dev/models/"), assetId + " must use a pinned Tevy source page");
      continue;
    }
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


test("temperate model candidates and stylized accents remain separate collections", () => {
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

  // The 108-model temperate library is AI-generated and remains a candidate
  // collection until visual art-direction review; catalog presence is not
  // evidence that its models are approved for the final forest.
  for (const [assetId, definition] of Object.entries(TEMPERATE_FOREST_MODEL_CATALOG)) {
    assert.equal(definition.aiGenerated, true, assetId + " must retain its AI-generated provenance");
    assert.equal(definition.artDirectionReview, "unreviewed",
      assetId + " must remain review-gated");
  }

  // The stylized kit is deliberately isolated: none of its IDs may appear in
  // the authored temperate-forest zone species lists.
  const accentIds = new Set(accentRoleIds);
  for (const zone of ANCIENT_FOREST_PLACEMENT_ZONES) {
    assert.ok(zone.species.every(assetId => !accentIds.has(assetId)),
      zone.id + " must not use the rejected stylized collection");
  }

  const polyhavenVegetationIds = [
    "fern_cluster", "shrub_02", "shrub_03", "shrub_04", "nettle_plant", "periwinkle_plant",
    "shrub_sorrel_01", "weed_plant_02", "dandelion_01"
  ];
  for (const assetId of polyhavenVegetationIds) {
    assert.equal(ANCIENT_FOREST_ASSET_MANIFEST[assetId]?.status, "imported");
  }
});

function readGlbTriangleCount(bytes) {
  assert.equal(bytes.subarray(0, 4).toString(), "glTF");
  assert.equal(bytes.readUInt32LE(4), 2, "GLB container must use version 2");
  const jsonLength = bytes.readUInt32LE(12);
  const jsonType = bytes.readUInt32LE(16);
  assert.equal(jsonType, 0x4E4F534A, "first GLB chunk must contain JSON");
  const document = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString("utf8"));
  let triangles = 0;
  for (const mesh of document.meshes ?? []) {
    for (const primitive of mesh.primitives ?? []) {
      const mode = primitive.mode ?? 4;
      if (mode < 4 || mode > 6) continue;
      const accessorIndex = primitive.indices ?? primitive.attributes?.POSITION;
      const accessor = document.accessors?.[accessorIndex];
      assert.ok(accessor && Number.isInteger(accessor.count),
        "every triangle primitive must expose an index or position accessor count");
      if (mode === 4) triangles += Math.floor(accessor.count / 3);
      else triangles += Math.max(0, accessor.count - 2);
    }
  }
  return triangles;
}

test("temperate candidate triangle metadata matches the actual GLB geometry", async () => {
  for (const [assetId, definition] of Object.entries(TEMPERATE_FOREST_MODEL_CATALOG)) {
    const modelPath = path.resolve(publicRoot, definition.path.replace("/", ""));
    const bytes = await readFile(modelPath);
    const actualTriangles = readGlbTriangleCount(bytes);
    assert.ok(actualTriangles > 0, assetId + " must contain triangle geometry");
    assert.equal(actualTriangles, definition.triangles,
      assetId + " triangle metadata must match the GLB primitive accessors");
  }
});
