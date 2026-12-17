import test from "node:test";
import assert from "node:assert/strict";
import { getAncientForestAssetReadiness } from "./ancient-forest-asset-readiness.js";

test("asset readiness separates temperate candidates from rejected stylized assets", () => {
  const readiness = getAncientForestAssetReadiness();
  assert.equal(readiness.main.byRole.canopy.reviewRequired > 0, true);
  assert.equal(readiness.main.explicitlyApproved, 0);
  assert.equal(readiness.main.reviewRequired, 108);
  assert.equal(readiness.stylized.imported, 48);
  assert.equal(readiness.stylized.explicitlyApproved, 0);
  assert.ok(readiness.main.reviewUnspecified >= 9);
  assert.ok(Object.isFrozen(readiness));
  assert.ok(Object.isFrozen(readiness.main.byRole));
});
