import test from "node:test";
import assert from "node:assert/strict";
import { buildHighlandsForestRiverSurfaceData } from "./highlands-forest-river-surface.js";

test("Highlands–Forest gorge river follows the live transition from mountain source to Forest outlet", () => {
  const data = buildHighlandsForestRiverSurfaceData();
  assert.equal(data.empty, false);
  assert.ok(data.sampleCount > 150);
  assert.ok(data.elevationDrop > 100);
  assert.equal(data.positions.length, data.sampleCount * 6);
  assert.equal(data.uvs.length, data.sampleCount * 4);
  assert.equal(data.indices.length, (data.sampleCount - 1) * 6);
  assert.ok(data.positions.every(Number.isFinite));
  assert.ok(data.uvs.every(Number.isFinite));
  assert.ok(data.indices.every(index =>
    Number.isInteger(index) && index >= 0 && index < data.positions.length / 3
  ));
  const heights = [];
  for (let i = 1; i < data.positions.length; i += 6) heights.push(data.positions[i]);
  assert.ok(heights[0] > heights.at(-1));
});

test("Highlands–Forest river rejects invalid geometry settings", () => {
  assert.throws(() => buildHighlandsForestRiverSurfaceData({ spacing: 0 }));
  assert.throws(() => buildHighlandsForestRiverSurfaceData({ width: 30 }));
  assert.throws(() => buildHighlandsForestRiverSurfaceData({ waterOffset: 0 }));
});
