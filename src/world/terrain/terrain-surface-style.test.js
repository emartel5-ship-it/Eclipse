import test from "node:test";
import assert from "node:assert/strict";
import {
  sampleTerrainSurfaceStyle,
  TERRAIN_SURFACE_MATERIAL_IDS,
  TERRAIN_SURFACE_PALETTES
} from "./terrain-surface-style.js";

function style(regionId, elevation, slope, worldX, worldZ) {
  return sampleTerrainSurfaceStyle({ regionId, elevation, slope, worldX, worldZ });
}

test("each surface region has its own grounded material identity", () => {
  const cases = [
    ["ancient-forest", 28, 0.1, -1420, 80, "forest-floor"],
    ["highlands", 180, 0.1, 600, -1000, "highland-grass"],
    ["forgotten-kingdom", 50, 0.1, 900, 900, "kingdom-grass"],
    ["eclipse-sanctuary", 70, 0.1, -1200, -1500, "sanctuary-ground"]
  ];
  for (const [regionId, elevation, slope, x, z, expected] of cases) {
    assert.equal(style(regionId, elevation, slope, x, z).materialId, expected);
  }
});

test("forest riverbanks, highland cliffs and alpine stone use authored conditions", () => {
  assert.equal(style("ancient-forest", 28, 0.1, -520, 80).materialId, "forest-riverbank");
  assert.equal(style("ancient-forest", 28, 0.9, -520, 80).materialId, "forest-rock");
  assert.equal(style("highlands", 300, 0.9, 1120, -1510).materialId, "highland-cliff");
  assert.equal(style("highlands", 560, 0.1, 1120, -1510).materialId, "high-alpine-stone");
  assert.equal(style("highlands", 400, 0.1, 1120, -1510).materialId, "mountain-meadow");
});

test("Kingdom ruins and basin, and Sanctuary landmarks receive distinct ground styles", () => {
  assert.equal(style("forgotten-kingdom", 100, 0.1, 1510, 1320).materialId, "kingdom-ruin-stone");
  assert.equal(style("forgotten-kingdom", 20, 0.1, 280, 1280).materialId, "kingdom-damp-earth");
  assert.equal(style("eclipse-sanctuary", 60, 0.1, -430, -1050).materialId, "moonwell-stone");
  assert.equal(style("eclipse-sanctuary", 100, 0.1, -880, -1210).materialId, "sanctuary-stone");
});

test("all terrain palettes expose immutable linear RGB and valid roughness values", () => {
  assert.ok(TERRAIN_SURFACE_MATERIAL_IDS.length >= 12);
  for (const materialId of TERRAIN_SURFACE_MATERIAL_IDS) {
    const palette = TERRAIN_SURFACE_PALETTES[materialId];
    assert.ok(palette, materialId);
    assert.equal(Object.isFrozen(palette), true);
    assert.equal(Object.isFrozen(palette.color), true);
    assert.equal(palette.color.length, 3);
    assert.ok(palette.color.every(channel => channel >= 0 && channel <= 1));
    assert.ok(palette.roughness >= 0 && palette.roughness <= 1);
  }
});

test("invalid terrain style inputs and unknown regions return null", () => {
  assert.equal(style("unknown", 10, 0.1, 0, 0), null);
  assert.equal(style("ancient-forest", NaN, 0.1, 0, 0), null);
  assert.equal(style("ancient-forest", 10, -0.1, 0, 0), null);
  assert.equal(style("ancient-forest", 10, 0.1, Infinity, 0), null);
});
