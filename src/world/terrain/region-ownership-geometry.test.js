import test from "node:test";
import assert from "node:assert/strict";
import { WORLD_REGIONS } from "./world-layout.js";
import { isPointInRegionPolygon, findSurfaceRegionAt } from "./region-boundaries.js";
import { buildExclusiveRegionGeometry } from "./region-ownership-geometry.js";

function region(id) {
  return WORLD_REGIONS.find(candidate => candidate.id === id);
}

function area(outline) {
  let twiceArea = 0;
  for (let i = 0; i < outline.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    twiceArea += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(twiceArea / 2);
}

test("authored region geometry separates exclusive areas and preserves unresolved overlap", () => {
  const result = buildExclusiveRegionGeometry();
  assert.equal(result.exclusiveRegions.length, 4);
  assert.equal(result.unresolvedOverlapPairs.length, 1);
  assert.deepEqual(
    result.unresolvedOverlapPairs[0].regionIds,
    ["ancient-forest", "eclipse-sanctuary"]
  );
  assert.ok(Math.abs(
    result.unionArea - (result.sourceAreaSum - result.unresolvedOverlapArea)
  ) < 1e-4);
  assert.ok(result.unresolvedOverlapArea > 100000);
});

test("exclusive convex pieces remain inside only their owning authored region", () => {
  const result = buildExclusiveRegionGeometry();

  for (const owned of result.exclusiveRegions) {
    const owner = region(owned.regionId);
    for (const piece of owned.pieces) {
      assert.ok(Math.abs(area(piece)) > 1e-8);
      const probes = [
        piece.reduce((sum, point) => sum + point[0], 0) / piece.length,
        piece.reduce((sum, point) => sum + point[1], 0) / piece.length
      ];
      assert.equal(isPointInRegionPolygon(probes[0], probes[1], owner.outline), true);
      assert.equal(findSurfaceRegionAt(probes[0], probes[1])?.id, owned.regionId);
      for (const other of WORLD_REGIONS.filter(candidate =>
        !candidate.underground && candidate.id !== owner.id
      )) {
        assert.equal(
          isPointInRegionPolygon(probes[0], probes[1], other.outline),
          false,
          `${owned.regionId} exclusive piece must not be owned by ${other.id}`
        );
      }
    }
  }
});

test("unresolved overlap pieces remain inside both source outlines", () => {
  const result = buildExclusiveRegionGeometry();
  const overlap = result.unresolvedOverlapPairs[0];
  const [first, second] = overlap.regionIds.map(region);
  const summedPieceArea = overlap.pieces.reduce((sum, piece) => sum + area(piece), 0);

  assert.ok(Math.abs(summedPieceArea - overlap.area) < 1e-5);
  for (const piece of overlap.pieces) {
    const x = piece.reduce((sum, point) => sum + point[0], 0) / piece.length;
    const z = piece.reduce((sum, point) => sum + point[1], 0) / piece.length;
    assert.equal(isPointInRegionPolygon(x, z, first.outline), true);
    assert.equal(isPointInRegionPolygon(x, z, second.outline), true);
  }
});

test("invalid limits and triple overlaps fail explicitly", () => {
  assert.throws(() => buildExclusiveRegionGeometry(WORLD_REGIONS, {
    maxPiecesPerRegion: 0
  }), /positive integer/);
  assert.throws(() => buildExclusiveRegionGeometry(WORLD_REGIONS, {
    areaEpsilon: -1
  }), /non-negative/);

  const overlapping = [
    { id: "a", outline: [[0, 0], [10, 0], [10, 10], [0, 10]] },
    { id: "b", outline: [[2, 2], [8, 2], [8, 8], [2, 8]] },
    { id: "c", outline: [[4, 4], [9, 4], [9, 9], [4, 9]] }
  ];
  assert.throws(() => buildExclusiveRegionGeometry(overlapping), /Triple surface-region overlaps/);
});

test("exclusive pieces from different regions have no shared interior area", async () => {
  const { intersectSimplePolygons } = await import("./polygon-intersection.js");
  const result = buildExclusiveRegionGeometry();
  for (let i = 0; i < result.exclusiveRegions.length; i++) {
    for (let j = i + 1; j < result.exclusiveRegions.length; j++) {
      const first = result.exclusiveRegions[i];
      const second = result.exclusiveRegions[j];
      for (const a of first.pieces) {
        for (const b of second.pieces) {
          assert.ok(
            intersectSimplePolygons(a, b).area < 1e-6,
            `${first.regionId} and ${second.regionId} exclusive pieces must not overlap`
          );
        }
      }
    }
  }
});
