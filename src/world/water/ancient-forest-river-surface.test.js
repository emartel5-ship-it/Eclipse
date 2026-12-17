import test from "node:test";
import assert from "node:assert/strict";
import { buildAncientForestRiverSurfaceData } from "./ancient-forest-river-surface.js";

test("Ancient Forest river surface follows the authored channel with finite ribbon geometry", () => {
  const data = buildAncientForestRiverSurfaceData();
  assert.equal(data.empty, false);
  assert.ok(data.sampleCount > 20);
  assert.equal(data.positions.length, data.sampleCount * 6);
  assert.equal(data.uvs.length, data.sampleCount * 4);
  assert.equal(data.indices.length, (data.sampleCount - 1) * 6);
  assert.ok(data.positions.every(Number.isFinite));
  assert.ok(data.uvs.every(Number.isFinite));
  assert.ok(data.indices.every(index =>
    Number.isInteger(index) && index >= 0 && index < data.positions.length / 3
  ));
});

test("Ancient Forest river surface rejects unsafe geometry settings", () => {
  assert.throws(() => buildAncientForestRiverSurfaceData({ spacing: 0 }));
  assert.throws(() => buildAncientForestRiverSurfaceData({ width: 30 }));
  assert.throws(() => buildAncientForestRiverSurfaceData({ waterOffset: 0 }));
});
