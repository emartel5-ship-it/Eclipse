import test from "node:test";
import assert from "node:assert/strict";
import { buildWorldMapPreviewData } from "../../src/world/terrain/world-map-preview-data.js";

test("builds a complete bounded overview of the authored 4 km surface", () => {
  const data = buildWorldMapPreviewData({ spacing: 50 });
  assert.equal(data.width, 4000);
  assert.equal(data.depth, 4000);
  assert.equal(data.columns, 81);
  assert.equal(data.rows, 81);
  assert.ok(data.vertexCount > 0);
  assert.ok(data.triangleCount > 0);
  assert.ok(data.sampleCount >= data.vertexCount);
  assert.ok(data.cellCount > 0);
  assert.ok(data.coveredCellCount > 0);
  assert.ok(data.coverageRatio > 0 && data.coverageRatio <= 1);
  assert.ok(Number.isFinite(data.maxAdjacentHeightDelta));
  assert.ok(Number.isFinite(data.maxAdjacentGrade));
  assert.ok(data.maxAdjacentHeightDelta >= 0);
  assert.ok(data.maxAdjacentGrade >= 0);
  assert.ok(data.regionBoundaryEdgeCount >= 0);
  assert.ok(Number.isFinite(data.maxRegionBoundaryHeightDelta));
  assert.ok(data.maxRegionBoundaryHeightDelta >= 0);
  assert.ok(data.maxRegionBoundaryHeightDelta <= data.maxAdjacentHeightDelta);
  assert.ok(data.minElevation <= data.maxElevation);
  assert.ok(data.riverProfile.sampleCount > 2);
  assert.ok(data.riverProfile.length > 0);
  assert.ok(Number.isFinite(data.riverProfile.sourceElevation));
  assert.ok(Number.isFinite(data.riverProfile.outletElevation));
  assert.ok(Number.isFinite(data.riverProfile.netDrop));
  assert.ok(data.riverProfile.cumulativeUphill >= 0);
  assert.ok(data.riverProfile.maximumUphillStep >= 0);
  assert.ok(data.riverProfile.maximumGrade >= 0);
  assert.equal(data.positions.length, data.vertexCount * 3);
  assert.equal(data.colors.length, data.vertexCount * 3);
  assert.equal(data.indices.length, data.triangleCount * 3);
  assert.ok([...data.positions].every(Number.isFinite));
  assert.ok([...data.colors].every(value => Number.isFinite(value) && value >= 0 && value <= 1));
  assert.ok([...data.indices].every(index => index >= 0 && index < data.vertexCount));
});

test("includes authored surface regions and reachable landmark samples", () => {
  const data = buildWorldMapPreviewData({ spacing: 50 });
  assert.ok(data.regionOutlines.length >= 4);
  assert.equal(Object.values(data.regionCounts).reduce((sum, count) => sum + count, 0), data.sampleCount);
  assert.ok(data.regionCounts["ancient-forest"] > 0);
  assert.ok(data.regionCounts.highlands > 0);
  assert.ok(data.regionCounts["forgotten-kingdom"] > 0);
  assert.ok(data.regionCounts["eclipse-sanctuary"] > 0);
  assert.ok(data.landmarks.some(landmark => landmark.id === "ranger-clearing"));
  assert.ok(data.landmarks.every(landmark => Number.isFinite(landmark.terrainHeight)));
});

test("rejects preview lattices that do not evenly partition the world", () => {
  assert.throws(() => buildWorldMapPreviewData({ spacing: 15 }), /divide the 4 km world/);
  assert.throws(() => buildWorldMapPreviewData({ spacing: 100 }), /between 4m and 64m/);
});
