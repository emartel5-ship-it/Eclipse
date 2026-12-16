import test from "node:test";
import assert from "node:assert/strict";
import { WORLD_SIZE } from "./world-layout.js";
import { WORLD_OCEAN_BOUNDARY, sampleOceanBoundaryAt } from "./ocean-boundary.js";

test("outer ocean boundary defines four distinct authored coastal identities", () => {
  assert.equal(WORLD_OCEAN_BOUNDARY.edges.length, 4);
  assert.deepEqual(WORLD_OCEAN_BOUNDARY.edges.map(edge => edge.id), [
    "north", "east", "south", "west"
  ]);
  assert.equal(new Set(WORLD_OCEAN_BOUNDARY.edges.map(edge => edge.style)).size, 4);
});

test("samples nearest outer edge and its regional visual treatment", () => {
  assert.equal(sampleOceanBoundaryAt(0, WORLD_SIZE.minZ).coastalStyle, "highland-cliffs");
  assert.equal(sampleOceanBoundaryAt(WORLD_SIZE.maxX, 0).coastalStyle, "kingdom-rocky-shore");
  assert.equal(sampleOceanBoundaryAt(0, WORLD_SIZE.maxZ).coastalStyle, "forest-wild-coast");
  assert.equal(sampleOceanBoundaryAt(WORLD_SIZE.minX, 0).coastalStyle, "sanctuary-mist-coast");
});

test("marks the authored shoreline band without changing land sampling", () => {
  const atShore = sampleOceanBoundaryAt(0, WORLD_SIZE.minZ + 40);
  const inland = sampleOceanBoundaryAt(0, WORLD_SIZE.minZ + 140);
  assert.equal(atShore.shorelineBand, true);
  assert.equal(inland.shorelineBand, false);
  assert.equal(WORLD_OCEAN_BOUNDARY.seaLevel, -8);
  assert.equal(WORLD_OCEAN_BOUNDARY.shorelineBandWidth, 90);
});

test("rejects invalid coordinates and points outside the fixed world", () => {
  assert.equal(sampleOceanBoundaryAt(NaN, 0), null);
  assert.equal(sampleOceanBoundaryAt(0, Infinity), null);
  assert.equal(sampleOceanBoundaryAt(WORLD_SIZE.maxX + 1, 0), null);
  assert.equal(sampleOceanBoundaryAt(0, WORLD_SIZE.minZ - 1), null);
});

test("corner ties resolve deterministically in north-east-south-west order", () => {
  const result = sampleOceanBoundaryAt(WORLD_SIZE.minX, WORLD_SIZE.minZ);
  assert.equal(result.edgeId, "north");
});
