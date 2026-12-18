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

test("gorge rapids are identified only where the sampled downhill grade supports them", () => {
  const data = buildHighlandsForestRiverSurfaceData();
  assert.equal(data.rapidsSections.length, 1);
  const [rapids] = data.rapidsSections;
  assert.equal(rapids.type, "rapids");
  assert.ok(rapids.averageGrade > 0.2 && rapids.averageGrade < 0.35);
  assert.ok(rapids.maxGrade >= rapids.averageGrade);
  assert.ok(rapids.length > 300 && rapids.length < 550);
  assert.ok(rapids.totalDrop > 90 && rapids.totalDrop < 130);
  assert.ok(data.foamPositions.length > 0);
  assert.equal(data.foamPositions.length % 12, 0);
  assert.equal(data.foamUvs.length, data.foamPositions.length / 3 * 2);
  assert.equal(data.foamIndices.length, data.foamPositions.length / 3 / 4 * 6);
  assert.ok(data.foamPositions.every(Number.isFinite));
  assert.ok(data.foamIndices.every(index =>
    Number.isInteger(index) && index >= 0 && index < data.foamPositions.length / 3
  ));
});

test("gorge profile does not fabricate a waterfall where no vertical break is authored", () => {
  const data = buildHighlandsForestRiverSurfaceData();
  assert.equal(data.rapidsSections.some(section => section.type === "waterfall"), false);
  assert.ok(data.rapidsSections.every(section => section.averageGrade < 0.4));
});
