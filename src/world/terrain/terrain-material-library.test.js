import test from "node:test";
import assert from "node:assert/strict";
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

test("four verified highland texture sets include a dedicated cliff-face surface", () => {
  const imported = {
    "highland-grass": "highlands/alpine-grass",
    "mountain-meadow": "highlands/mountain-meadow",
    "high-alpine-stone": "highlands/alpine-stone",
    "highland-cliff": "highlands/weathered-cliff"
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
  assert.equal(cliff.sourceUrl, "https://polyhaven.com/a/cliff_side");
  assert.equal(cliff.textureSetId, "highlands/weathered-cliff");
  assert.equal(cliff.uv.tileMeters, 16);
  assert.equal(cliff.textureStatus, "imported");
  assert.equal(cliff.source, "Poly Haven");
  assert.equal(cliff.license, "CC0-1.0");
  for (const mapName of ["albedo", "normal", "roughness", "ambientOcclusion"]) {
    assert.match(cliff.maps[mapName], /\.jpg$/);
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

test("unknown material IDs are rejected", () => {
  assert.equal(getTerrainMaterialDefinition("not-a-material"), null);
});
