import test from "node:test";
import assert from "node:assert/strict";
import { getAncientForestAssetReadiness } from "./ancient-forest-asset-readiness.js";
import { getAncientForestAssetPath } from "./ancient-forest-asset-manifest.js";

test("asset readiness separates temperate candidates from rejected stylized assets", () => {
  const readiness = getAncientForestAssetReadiness();
  assert.equal(readiness.main.byRole.canopy.reviewRequired > 0, true);
  assert.equal(readiness.main.explicitlyApproved, 0);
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
