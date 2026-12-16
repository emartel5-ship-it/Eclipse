import test from "node:test";
import assert from "node:assert/strict";
import { WORLD_LANDMARKS } from "./world-layout.js";
import { sampleFixedTerrainAt, sampleFixedTerrainHeight } from "./fixed-terrain-sampler.js";
import { sampleTerrainHeight } from "./terrain-grid.js";

test("every authored surface landmark receives a finite height from its own region", () => {
  for (const landmark of WORLD_LANDMARKS) {
    if (landmark.region === "deep-below") continue;
    const sample = sampleFixedTerrainAt(landmark.x, landmark.z);
    assert.ok(sample, landmark.id);
    assert.equal(sample.regionId, landmark.region, landmark.id);
    assert.ok(Number.isFinite(sample.terrainHeight), landmark.id);
    assert.equal(sample.heightSource, "authored-heightmap+landform-detail");
  }
});

test("world coordinates are converted relative to each heightmap centre", () => {
  const cases = [
    { x: -1120, z: 520, regionId: "ancient-forest" },
    { x: 1120, z: -1510, regionId: "highlands" },
    { x: 720, z: 780, regionId: "forgotten-kingdom" },
    { x: -880, z: -1210, regionId: "eclipse-sanctuary" }
  ];

  for (const point of cases) {
    const sample = sampleFixedTerrainAt(point.x, point.z);
    assert.equal(sample?.regionId, point.regionId);
    assert.ok(Number.isFinite(sample?.terrainHeight));
    assert.equal(sample.worldX, point.x);
    assert.equal(sample.worldZ, point.z);
  }
});

test("Forest / Sanctuary overlap uses the same deterministic transition ownership", () => {
  const forestSide = sampleFixedTerrainAt(-978, -510);
  const sanctuarySide = sampleFixedTerrainAt(-950, -670);
  const sanctuaryOverlap = sampleFixedTerrainAt(-1300, -660);

  assert.equal(forestSide?.regionId, "ancient-forest");
  assert.equal(sanctuarySide?.regionId, "eclipse-sanctuary");
  assert.equal(sanctuaryOverlap?.regionId, "eclipse-sanctuary");
  assert.ok(Number.isFinite(forestSide?.terrainHeight));
  assert.ok(Number.isFinite(sanctuarySide?.terrainHeight));
  assert.ok(Number.isFinite(sanctuaryOverlap?.terrainHeight));
});

test("unassigned space and points outside heightmap coverage return null", () => {
  assert.equal(sampleFixedTerrainAt(1990, 1990), null);
  assert.equal(sampleFixedTerrainAt(-1990, -1990), null);
});

test("invalid coordinates return null and height-only query is consistent", () => {
  assert.equal(sampleFixedTerrainAt(Number.NaN, 0), null);
  assert.equal(sampleFixedTerrainAt(0, Infinity), null);
  const sample = sampleFixedTerrainAt(-1120, 520);
  assert.equal(
    sampleFixedTerrainHeight(-1120, 520),
    sample.terrainHeight
  );
  assert.equal(sampleFixedTerrainHeight(Number.NaN, 0), null);
});


test("fixed terrain combines broad heightmap elevation with authored local landform detail", () => {
  for (const point of [
    { x: -1420, z: 80, regionId: "ancient-forest" },
    { x: 1080, z: -1510, regionId: "highlands" },
    { x: 1510, z: 1320, regionId: "forgotten-kingdom" },
    { x: -880, z: -1210, regionId: "eclipse-sanctuary" }
  ]) {
    const sample = sampleFixedTerrainAt(point.x, point.z);
    assert.equal(sample.regionId, point.regionId);
    assert.ok(Number.isFinite(sample.baseHeightmapHeight));
    assert.ok(Number.isFinite(sample.terrainDetailHeight));
    assert.ok(Math.abs(
      sample.terrainHeight -
      (sample.baseHeightmapHeight + sample.terrainDetailHeight)
    ) < 1e-9);
    assert.equal(sample.heightSource, "authored-heightmap+landform-detail");
  }
});


test("bilinear height sampling rejects non-finite coordinates and malformed height data", () => {
  const grid = [[0, 10], [20, 30]];
  const dimensions = { width: 100, depth: 100 };

  assert.equal(sampleTerrainHeight(grid, NaN, 0, dimensions), null);
  assert.equal(sampleTerrainHeight(grid, 0, Infinity, dimensions), null);
  assert.equal(sampleTerrainHeight([[0, NaN], [20, 30]], 0, 0, dimensions), null);
  assert.equal(sampleTerrainHeight([[0, 10], [20]], 0, 0, dimensions), null);
  assert.equal(sampleTerrainHeight(grid, 0, 0, { width: 0, depth: 100 }), null);
});

test("bilinear height sampling preserves interpolation and inclusive outer edges", () => {
  const grid = [[0, 10], [20, 30]];
  const dimensions = { width: 100, depth: 100 };

  assert.equal(sampleTerrainHeight(grid, 0, 0, dimensions), 15);
  assert.equal(sampleTerrainHeight(grid, -50, -50, dimensions), 0);
  assert.equal(sampleTerrainHeight(grid, 50, 50, dimensions), 30);
  assert.equal(sampleTerrainHeight(grid, 51, 0, dimensions), null);
});
