import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";
import {
  getAllTerrainMaterialDefinitions,
  getTerrainMaterialDefinition,
  TERRAIN_MATERIAL_LIBRARY
} from "./terrain-material-library.js";
import { TERRAIN_SURFACE_MATERIAL_IDS } from "./terrain-surface-style.js";

test("every authored terrain surface has a dedicated PBR texture contract", () => {
  assert.deepEqual(Object.keys(TERRAIN_MATERIAL_LIBRARY).sort(), TERRAIN_SURFACE_MATERIAL_IDS);
  for (const materialId of TERRAIN_SURFACE_MATERIAL_IDS) {
    const material = getTerrainMaterialDefinition(materialId);
    assert.equal(material.id, materialId);
    assert.ok(["imported", "not-imported"].includes(material.textureStatus));
    assert.ok(material.textureSetId.length > 0);
    assert.ok(typeof material.maps.albedo === "string");
    assert.ok(typeof material.maps.normal === "string");
    assert.ok(typeof material.maps.roughness === "string");
    assert.ok(typeof material.maps.ambientOcclusion === "string");
    assert.ok(material.uv.worldSpace);
    assert.ok(material.uv.tileMeters >= 1);
    assert.ok(material.uv.repeatPerMeter > 0);
    assert.ok(material.pbr.roughness >= 0 && material.pbr.roughness <= 1);
    assert.ok(material.pbr.metalness >= 0 && material.pbr.metalness <= 1);
    assert.equal(material.pbr.useNormalMap, true);
    assert.equal(material.pbr.useRoughnessMap, true);
    assert.equal(material.pbr.useAmbientOcclusionMap, true);
  }
});

test("four verified forest texture sets are connected to their materials", () => {
  const expected = {
    "forest-floor": "forest/forest-floor",
    "forest-moss": "forest/mossy-soil",
    "forest-riverbank": "forest/wet-riverbank",
    "forest-rock": "forest/forest-rock"
  };
  for (const [materialId, textureSetId] of Object.entries(expected)) {
    const material = getTerrainMaterialDefinition(materialId);
    assert.equal(material.textureSetId, textureSetId);
    assert.equal(material.textureStatus, "imported");
    assert.equal(material.source, "Poly Haven");
    assert.equal(material.license, "CC0-1.0");
    assert.match(material.maps.albedo, /\/albedo\.jpg$/);
    assert.match(material.maps.normal, /\/normal\.jpg$/);
    assert.match(material.maps.roughness, /\/roughness\.jpg$/);
    assert.match(material.maps.ambientOcclusion, /\/ambientOcclusion\.jpg$/);
  }
});

test("highland steep faces reuse natural alpine stone instead of banded cliff strata", () => {
  const imported = {
    "highland-grass": "highlands/alpine-grass",
    "mountain-meadow": "highlands/mountain-meadow",
    "high-alpine-stone": "highlands/alpine-stone",
    "highland-cliff": "highlands/alpine-stone"
  };
  for (const [materialId, textureSetId] of Object.entries(imported)) {
    const material = getTerrainMaterialDefinition(materialId);
    assert.equal(material.textureSetId, textureSetId);
    assert.equal(material.textureStatus, "imported");
    assert.equal(material.source, "Poly Haven");
    assert.equal(material.license, "CC0-1.0");
    for (const mapName of ["albedo", "normal", "roughness", "ambientOcclusion"]) {
      assert.match(material.maps[mapName], /\.jpg$/);
    }
  }

  const cliff = getTerrainMaterialDefinition("highland-cliff");
  assert.equal(cliff.sourceUrl, "https://polyhaven.com/a/rock_ground");
  assert.equal(cliff.textureSetId, "highlands/alpine-stone");
  assert.equal(cliff.uv.tileMeters, 5);
  assert.equal(cliff.textureStatus, "imported");
  assert.equal(cliff.source, "Poly Haven");
  assert.equal(cliff.license, "CC0-1.0");
  for (const mapName of ["albedo", "normal", "roughness", "ambientOcclusion"]) {
    assert.match(cliff.maps[mapName], /\.jpg$/);
  }
});

test("Kingdom and Sanctuary ground surfaces use verified imported CC0 PBR maps", () => {
  const expected = {
    "kingdom-grass": "kingdom/overgrown-grass",
    "kingdom-damp-earth": "kingdom/damp-earth",
    "kingdom-ruin-stone": "kingdom/ancient-paving",
    "sanctuary-ground": "sanctuary/dark-ground"
  };
  for (const [materialId, textureSetId] of Object.entries(expected)) {
    const material = getTerrainMaterialDefinition(materialId);
    assert.equal(material.textureSetId, textureSetId);
    assert.equal(material.textureStatus, "imported");
    assert.equal(material.source, "Poly Haven");
    assert.equal(material.license, "CC0-1.0");
    for (const mapName of ["albedo", "normal", "roughness", "ambientOcclusion"]) {
      assert.match(material.maps[mapName], /\.jpg$/);
    }
  }

  for (const materialId of [
    "kingdom-weathered-rock",
    "sanctuary-stone",
    "moonwell-stone"
  ]) {
    const material = getTerrainMaterialDefinition(materialId);
    assert.equal(material.textureStatus, "imported");
    assert.equal(material.source, "Poly Haven");
    assert.equal(material.license, "CC0-1.0");
  }
});

test("terrain texture contracts use correct color spaces and immutable data", () => {
  for (const material of getAllTerrainMaterialDefinitions()) {
    assert.deepEqual(material.colorSpace, {
      albedo: "srgb",
      normal: "linear",
      roughness: "linear",
      ambientOcclusion: "linear"
    });
    assert.equal(Object.isFrozen(material), true);
    assert.equal(Object.isFrozen(material.maps), true);
    assert.equal(Object.isFrozen(material.uv), true);
    assert.equal(Object.isFrozen(material.pbr), true);
    assert.equal(Object.isFrozen(material.colorSpace), true);
  }
});

test("all four biome surface materials have verified CC0 PBR maps", () => {
  const biomeMaterials = {
    forest: ["forest-floor", "forest-moss", "forest-riverbank", "forest-rock"],
    highlands: ["highland-grass", "mountain-meadow", "high-alpine-stone", "highland-cliff"],
    kingdom: ["kingdom-grass", "kingdom-damp-earth", "kingdom-ruin-stone", "kingdom-weathered-rock"],
    sanctuary: ["sanctuary-ground", "sanctuary-stone", "moonwell-stone"]
  };

  assert.deepEqual(Object.keys(biomeMaterials), [
    "forest", "highlands", "kingdom", "sanctuary"
  ]);
  for (const [biome, materialIds] of Object.entries(biomeMaterials)) {
    assert.ok(materialIds.length >= 3, biome + " must have multiple ground surfaces");
    for (const materialId of materialIds) {
      const material = getTerrainMaterialDefinition(materialId);
      assert.equal(material.textureStatus, "imported", biome + " / " + materialId);
      assert.equal(material.source, "Poly Haven", biome + " / " + materialId);
      assert.equal(material.license, "CC0-1.0", biome + " / " + materialId);
      for (const mapName of ["albedo", "normal", "roughness", "ambientOcclusion"]) {
        assert.match(material.maps[mapName], /\.jpg$/, biome + " / " + materialId + " / " + mapName);
      }
    }
  }
});

test("every imported biome PBR map resolves to a real non-empty asset", () => {
  const checkedPaths = new Set();
  for (const material of getAllTerrainMaterialDefinitions()) {
    if (material.textureStatus !== "imported") continue;
    for (const mapName of ["albedo", "normal", "roughness", "ambientOcclusion"]) {
      const publicPath = resolve(
        process.cwd(),
        "public",
        material.maps[mapName].replace(/^\/+/, "")
      );
      assert.equal(
        existsSync(publicPath),
        true,
        material.id + " is missing its " + mapName + " file"
      );
      assert.ok(
        statSync(publicPath).size > 100_000,
        material.id + " has an unexpectedly small " + mapName + " file"
      );
      checkedPaths.add(publicPath);
    }
  }
  const importedTextureSetCount = new Set(
    getAllTerrainMaterialDefinitions()
      .filter(material => material.textureStatus === "imported")
      .map(material => material.textureSetId)
  ).size;
  assert.equal(
    checkedPaths.size,
    importedTextureSetCount * 4,
    "every imported texture set must resolve its four complete PBR maps"
  );
});

test("unknown material IDs are rejected", () => {
  assert.equal(getTerrainMaterialDefinition("not-a-material"), null);
});
