import test from "node:test";
import assert from "node:assert/strict";
import {
  runWorldTerrainBenchmark,
  selectWorldTerrainBenchmarkChunks,
  selectWorldTerrainBenchmarkChunkSets,
  WORLD_TERRAIN_BENCHMARK_ANCHORS
} from "./world-terrain-benchmark.js";
import { buildWorldTerrainChunkPlan } from "./world-terrain-chunk-plan.js";

test("terrain benchmark selects deterministic landmark-adjacent chunks in all four biomes", () => {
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

test("terrain benchmark selects multiple distinct chunks per biome", () => {
  const plan = buildWorldTerrainChunkPlan();
  const first = selectWorldTerrainBenchmarkChunkSets(plan, 3);
  const second = selectWorldTerrainBenchmarkChunkSets(plan, 3);
  assert.deepEqual(first.map(set => set.chunks.map(chunk => chunk.id)),
    second.map(set => set.chunks.map(chunk => chunk.id)));
  for (const set of first) {
    assert.equal(set.chunks.length, 3);
    assert.equal(new Set(set.chunks.map(chunk => chunk.id)).size, 3);
    assert.ok(set.chunks.every(chunk => chunk.regionId === set.regionId));
  }
});

test("terrain benchmark rejects incomplete plans and invalid chunk counts", () => {
  assert.throws(
    () => selectWorldTerrainBenchmarkChunks({ chunks: [] }),
    /no planned chunks/
  );
  assert.throws(
    () => selectWorldTerrainBenchmarkChunkSets(buildWorldTerrainChunkPlan(), 0),
    /chunksPerRegion/
  );
});

test("terrain benchmark builds distinct geometry and reports cache reuse for all four biomes", () => {
  let clock = 0;
  const report = runWorldTerrainBenchmark({
    chunksPerRegion: 2,
    sampleSpacing: 48,
    now: () => ++clock
  });

  assert.equal(report.benchmark, "eclipse-world-terrain");
  assert.equal(report.version, 2);
  assert.equal(report.regions.length, 4);
  assert.equal(report.chunksPerRegion, 2);
  assert.deepEqual(
    report.regions.map(region => region.regionId).sort(),
    Object.keys(WORLD_TERRAIN_BENCHMARK_ANCHORS).sort()
  );
  for (const region of report.regions) {
    assert.equal(region.chunkCount, 2);
    assert.equal(region.chunks.length, 2);
    assert.equal(new Set(region.chunks.map(chunk => chunk.chunkId)).size, 2);
    assert.ok(region.vertexCount > 0, region.regionId);
    assert.ok(region.triangleCount > 0, region.regionId);
    assert.ok(region.coveredArea > 0, region.regionId);
    assert.ok(Number.isFinite(region.firstChunkBuildMs));
    assert.ok(Number.isFinite(region.medianBuildMs));
    assert.ok(region.cache.entries <= region.cache.maxEntries);
    assert.ok(region.cache.hits > 0, region.regionId);
    assert.ok(region.chunks.every(chunk =>
      chunk.terrainSampleRequests >= chunk.terrainSampleCount
    ));
  }
});
