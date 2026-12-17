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
    assert.equal(material.textureStatus, "not-imported");
    assert.ok(material.textureSetId.length > 0);
    assert.ok(material.maps.albedo.endsWith("/albedo.webp"));
    assert.ok(material.maps.normal.endsWith("/normal.webp"));
    assert.ok(material.maps.roughness.endsWith("/roughness.webp"));
    assert.ok(material.maps.ambientOcclusion.endsWith("/ao.webp"));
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

test("unknown material IDs are rejected and texture assets are not falsely marked ready", () => {
  assert.equal(getTerrainMaterialDefinition("not-a-material"), null);
  assert.ok(getAllTerrainMaterialDefinitions().every(
    material => material.textureStatus !== "ready"
  ));
});
