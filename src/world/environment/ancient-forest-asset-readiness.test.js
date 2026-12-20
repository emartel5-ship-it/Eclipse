import test from "node:test";
import assert from "node:assert/strict";
import { getAncientForestAssetReadiness } from "./ancient-forest-asset-readiness.js";
import { getAncientForestAssetPath } from "./ancient-forest-asset-manifest.js";
import { TEMPERATE_FOREST_MODEL_CATALOG } from "./temperate-forest-model-catalog.js";
import { ANCIENT_FOREST_ASSET_MANIFEST } from "./ancient-forest-asset-manifest.js";

test("asset readiness separates temperate candidates from rejected stylized assets", () => {
  const readiness = getAncientForestAssetReadiness();
  assert.equal(readiness.main.byRole.canopy.reviewRequired > 0, true);
  assert.equal(readiness.main.explicitlyApproved, 6);
  assert.ok(readiness.main.reviewRequired >= 108);
  assert.equal(readiness.stylized.imported, 48);
  assert.equal(readiness.stylized.explicitlyApproved, 0);
  assert.ok(readiness.main.reviewUnspecified >= 9);
  assert.ok(Object.isFrozen(readiness));
  assert.ok(Object.isFrozen(readiness.main.byRole));
});

test("new CC0 mature-tree research stays pending until files are imported and reviewed", () => {
  const readiness = getAncientForestAssetReadiness();
  const candidates = [
    "innerscene_mature_scots_pine",
    "innerscene_mature_norway_spruce",
    "innerscene_detailed_oak",
    "innerscene_detailed_maple"
  ];
  for (const assetId of candidates) {
    assert.equal(getAncientForestAssetPath(assetId), null, assetId + " must not load before import");
    assert.equal(readiness.main.byRole.canopy.pending >= 4, true);
  }
});

test("temperate candidate geometry is reported honestly rather than labelled photorealistic", () => {
  const readiness = getAncientForestAssetReadiness();
  const triangleCounts = Object.values(TEMPERATE_FOREST_MODEL_CATALOG).map(asset => asset.triangles);
  assert.equal(triangleCounts.length, 108);
  assert.ok(triangleCounts.every(count => Number.isFinite(count) && count > 0));
  assert.ok(triangleCounts.every(count => count < 5000),
    "the current 108-model library is low-poly geometry and needs close-up art review");
  assert.equal(readiness.main.geometry.under5000 >= 108, true);
  assert.ok(readiness.main.geometry.known >= 108);
  assert.ok(readiness.main.geometry.maxTriangles >= Math.max(...triangleCounts));
  assert.ok(Object.isFrozen(readiness.main.geometry));
});


test("bundled plant source scenes are counted separately from selectable vegetation", () => {
  const readiness = getAncientForestAssetReadiness();
  assert.equal(readiness.main.sourceOnly, 3);
  assert.equal(readiness.main.byRole.understory.sourceOnly, 3);
  assert.ok(readiness.main.imported > 0);
});


test("reviewed Tevy canopy sources are CC0, mature-scale and browser-loadable", () => {
  for (const id of ["tevy_plane_tree", "tevy_sugar_maple", "tevy_aspen", "tevy_european_beech", "tevy_scots_pine", "tevy_norway_spruce"]) {
    const asset = ANCIENT_FOREST_ASSET_MANIFEST[id];
    assert.equal(asset.status, "imported");
    assert.equal(asset.role, "canopy");
    assert.equal(asset.license, "CC0-1.0");
    assert.equal(asset.artDirectionReview, "approved");
    assert.ok(asset.nominalHeightMeters >= 14);
    assert.ok(asset.path.startsWith("https://tevy.dev/models/") && asset.path.endsWith(".glb"));
  }
});
