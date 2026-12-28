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

test("Forest–Kingdom connector blends live ground materials across the authored seam", () => {
  const west = style("ancient-forest", 20, 0.1, 0, 600);
  const middle = style("ancient-forest", 20, 0.1, 66.6666667, 600);
  const east = style("ancient-forest", 20, 0.1, 133.3333333, 600);

  assert.equal(west.materialId, "forest-floor");
  assert.equal(west.blendMaterialId, null);
  assert.equal(middle.materialId, "forest-floor");
  assert.equal(middle.blendMaterialId, "kingdom-grass");
  assert.ok(Math.abs(middle.blendWeight - 0.5) < 1e-5);
  assert.equal(east.materialId, "forest-floor");
  assert.equal(east.blendMaterialId, "kingdom-grass");
  assert.ok(east.blendWeight > 0.999);
});

test("Forest–Kingdom material blend respects the connector's narrowing southern tip", () => {
  const outside = style("ancient-forest", 20, 0.1, -10, 1000);
  const inside = style("ancient-forest", 20, 0.1, 50, 1020);
  assert.equal(outside.blendMaterialId, null);
  assert.equal(inside.blendMaterialId, "kingdom-grass");
  assert.ok(inside.blendWeight > 0 && inside.blendWeight < 1);
});

test("invalid terrain style inputs and unknown regions return null", () => {
  assert.equal(style("unknown", 10, 0.1, 0, 0), null);
  assert.equal(style("ancient-forest", NaN, 0.1, 0, 0), null);
  assert.equal(style("ancient-forest", 10, -0.1, 0, 0), null);
  assert.equal(style("ancient-forest", 10, 0.1, Infinity, 0), null);
});


test("forest material transitions expose smooth secondary-layer weights", () => {
  const floor = style("ancient-forest", 20, 0.1, -1420, 80);
  const mossTransition = style("ancient-forest", 34, 0.1, -1420, 80);
  const moss = style("ancient-forest", 60, 0.1, -1420, 80);
  assert.equal(floor.materialId, "forest-floor");
  assert.equal(floor.blendMaterialId, null);
  assert.equal(mossTransition.blendMaterialId, "forest-floor");
  assert.ok(mossTransition.blendWeight > 0 && mossTransition.blendWeight < 1);
  assert.equal(moss.materialId, "forest-moss");
  assert.equal(moss.blendMaterialId, null);
});

test("forest riverbank and rock boundaries fade instead of changing abruptly", () => {
  const outsideBank = style("ancient-forest", 20, 0.1, -520, 140);
  const bankEdge = style("ancient-forest", 20, 0.1, -520, 114);
  const steepTransition = style("ancient-forest", 20, 0.78, -1420, 80);
  assert.equal(outsideBank.materialId, "forest-floor");
  assert.equal(outsideBank.blendMaterialId, null);
  assert.equal(bankEdge.blendMaterialId, "forest-floor");
  assert.ok(bankEdge.blendWeight > 0 && bankEdge.blendWeight < 1);
  assert.equal(steepTransition.materialId, "forest-rock");
  assert.equal(steepTransition.blendMaterialId, "forest-floor");
  assert.ok(steepTransition.blendWeight > 0 && steepTransition.blendWeight < 1);
});

test("non-forest styles declare no secondary layer until their blend bands are authored", () => {
  const highland = style("highlands", 300, 0.1, 1120, -1510);
  assert.equal(highland.blendMaterialId, null);
  assert.equal(highland.blendWeight, 0);
});


test("Highlands elevation and cliff surfaces expose smooth, stable material pairs", () => {
  const meadowToAlpine = style("highlands", 520, 0.1, 1120, -1510);
  const lowerMeadow = style("highlands", 250, 0.1, 1120, -1510);
  const lowCliff = style("highlands", 180, 0.78, 1120, -1510);
  const meadowCliff = style("highlands", 400, 0.78, 1120, -1510);
  const alpineCliff = style("highlands", 560, 0.78, 1120, -1510);
  const exposedCliff = style("highlands", 400, 0.9, 1120, -1510);

  assert.equal(meadowToAlpine.materialId, "high-alpine-stone");
  assert.equal(meadowToAlpine.blendMaterialId, "mountain-meadow");
  assert.ok(meadowToAlpine.blendWeight > 0 && meadowToAlpine.blendWeight < 1);
  assert.equal(lowerMeadow.blendMaterialId, "mountain-meadow");
  assert.ok(lowerMeadow.blendWeight > 0 && lowerMeadow.blendWeight < 1);

  // All steep-slope triangles use the same stone/cliff pair, regardless of
  // whether their elevation band would otherwise classify as grass, meadow,
  // or alpine stone. This prevents material-group boundaries following
  // elevation contours across one continuous mountain face.
  for (const cliffStyle of [lowCliff, meadowCliff, alpineCliff]) {
    assert.equal(cliffStyle.materialId, "highland-cliff");
    assert.equal(cliffStyle.blendMaterialId, "high-alpine-stone");
    assert.ok(cliffStyle.blendWeight > 0 && cliffStyle.blendWeight < 1);
    assert.ok(Math.abs(cliffStyle.blendWeight - meadowCliff.blendWeight) < 1e-9);
  }
  assert.equal(exposedCliff.materialId, "highland-cliff");
  assert.equal(exposedCliff.blendMaterialId, null);
  assert.equal(exposedCliff.blendWeight, 0);
});

test("Kingdom and Sanctuary steep ground fade into exposed stone", () => {
  const kingdomTransition = style("forgotten-kingdom", 100, 0.77, 900, 900);
  const kingdomCliff = style("forgotten-kingdom", 100, 0.9, 900, 900);
  const sanctuaryTransition = style("eclipse-sanctuary", 60, 0.62, -1200, -1500);

  assert.equal(kingdomTransition.blendMaterialId, "kingdom-weathered-rock");
  assert.ok(kingdomTransition.blendWeight > 0 && kingdomTransition.blendWeight < 1);
  assert.equal(kingdomCliff.materialId, "kingdom-weathered-rock");
  assert.equal(kingdomCliff.blendMaterialId, null);
  assert.equal(kingdomCliff.blendWeight, 0);
  assert.equal(sanctuaryTransition.blendMaterialId, "sanctuary-ground");
  assert.ok(sanctuaryTransition.blendWeight > 0 && sanctuaryTransition.blendWeight < 1);
});


test("the western Forest tributary receives its own soft riverbank material band", () => {
  const bank = style("ancient-forest", 20, 0.1, -1320, 700);
  const nearBank = style("ancient-forest", 20, 0.1, -1320, 668);
  const upland = style("ancient-forest", 20, 0.1, -1320, 620);
  assert.equal(bank.materialId, "forest-riverbank");
  assert.equal(nearBank.blendMaterialId, "forest-riverbank");
  assert.ok(nearBank.blendWeight > 0 && nearBank.blendWeight < 1);
  assert.equal(upland.materialId, "forest-floor");
});

test("Kingdom landmark ground zones fade smoothly into surrounding grass", () => {
  const ruinCore = style("forgotten-kingdom", 100, 0.1, 1510, 1320);
  const ruinBoundary = style("forgotten-kingdom", 100, 0.1, 1715, 1320);
  const ruinOutside = style("forgotten-kingdom", 100, 0.1, 1760, 1320);
  const dampBoundary = style("forgotten-kingdom", 20, 0.1, 485, 1280);

  assert.equal(ruinCore.materialId, "kingdom-ruin-stone");
  assert.equal(ruinCore.blendMaterialId, null);
  assert.equal(ruinBoundary.materialId, "kingdom-ruin-stone");
  assert.equal(ruinBoundary.blendMaterialId, "kingdom-grass");
  assert.ok(Math.abs(ruinBoundary.blendWeight - 0.5) < 1e-5);
  assert.equal(ruinOutside.materialId, "kingdom-grass");
  assert.equal(ruinOutside.blendMaterialId, null);
  assert.equal(dampBoundary.materialId, "kingdom-damp-earth");
  assert.equal(dampBoundary.blendMaterialId, "kingdom-grass");
  assert.ok(dampBoundary.blendWeight > 0 && dampBoundary.blendWeight < 1);
});

test("Sanctuary landmark stone fades into the basin ground", () => {
  const moonwellCore = style("eclipse-sanctuary", 60, 0.1, -430, -1050);
  const moonwellBoundary = style("eclipse-sanctuary", 60, 0.1, -305, -1050);
  const sanctumBoundary = style("eclipse-sanctuary", 100, 0.1, -660, -1210);

  assert.equal(moonwellCore.materialId, "moonwell-stone");
  assert.equal(moonwellCore.blendMaterialId, null);
  assert.equal(moonwellBoundary.materialId, "moonwell-stone");
  assert.equal(moonwellBoundary.blendMaterialId, "sanctuary-ground");
  assert.ok(Math.abs(moonwellBoundary.blendWeight - 0.5) < 1e-5);
  assert.equal(sanctumBoundary.materialId, "sanctuary-stone");
  assert.equal(sanctumBoundary.blendMaterialId, "sanctuary-ground");
  assert.ok(Math.abs(sanctumBoundary.blendWeight - 0.5) < 1e-5);
});
