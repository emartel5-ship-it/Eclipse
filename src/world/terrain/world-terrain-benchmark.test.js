import test from "node:test";
import assert from "node:assert/strict";
import {
  runWorldTerrainBenchmark,
  selectWorldTerrainBenchmarkChunks,
  WORLD_TERRAIN_BENCHMARK_ANCHORS
} from "./world-terrain-benchmark.js";
import { buildWorldTerrainChunkPlan } from "./world-terrain-chunk-plan.js";

test("terrain benchmark selects one deterministic representative chunk per surface biome", () => {
  const plan = buildWorldTerrainChunkPlan();
  const first = selectWorldTerrainBenchmarkChunks(plan);
  const second = selectWorldTerrainBenchmarkChunks(plan);

  assert.deepEqual(first.map(chunk => chunk.id), second.map(chunk => chunk.id));
  assert.deepEqual(
    first.map(chunk => chunk.regionId).sort(),
    Object.keys(WORLD_TERRAIN_BENCHMARK_ANCHORS).sort()
  );
  for (const chunk of first) {
    assert.ok(chunk.bounds.maxX > chunk.bounds.minX);
    assert.ok(chunk.bounds.maxZ > chunk.bounds.minZ);
    assert.ok(Number.isFinite(chunk.center.x));
    assert.ok(Number.isFinite(chunk.center.z));
  }
});

test("terrain benchmark rejects incomplete plans", () => {
  assert.throws(
    () => selectWorldTerrainBenchmarkChunks({ chunks: [] }),
    /no planned chunks/
  );
});

test("terrain benchmark builds representative geometry and reports all four biomes", () => {
  let clock = 0;
  const report = runWorldTerrainBenchmark({
    iterations: 1,
    sampleSpacing: 48,
    now: () => ++clock
  });

  assert.equal(report.benchmark, "eclipse-world-terrain");
  assert.equal(report.regions.length, 4);
  assert.deepEqual(
    report.regions.map(region => region.regionId).sort(),
    Object.keys(WORLD_TERRAIN_BENCHMARK_ANCHORS).sort()
  );
  for (const region of report.regions) {
    assert.ok(region.vertexCount > 0, region.regionId);
    assert.ok(region.triangleCount > 0, region.regionId);
    assert.ok(region.coveredArea > 0, region.regionId);
    assert.ok(Number.isFinite(region.coldBuildMs));
    assert.ok(Number.isFinite(region.medianBuildMs));
    assert.ok(region.cache.entries <= region.cache.maxEntries);
  }
});
