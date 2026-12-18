import { buildWorldTerrainChunkPlan } from "./world-terrain-chunk-plan.js";
import { buildWorldTerrainChunkMeshData } from "./world-terrain-chunk-mesh-data.js";
import { createTerrainSampleCache } from "./terrain-sample-cache.js";

export const WORLD_TERRAIN_BENCHMARK_ANCHORS = Object.freeze({
  "ancient-forest": Object.freeze({ x: -1120, z: 520 }),
  highlands: Object.freeze({ x: 1120, z: -1510 }),
  "forgotten-kingdom": Object.freeze({ x: 1510, z: 1320 }),
  "eclipse-sanctuary": Object.freeze({ x: -880, z: -1210 })
});

const REQUIRED_REGIONS = Object.freeze(Object.keys(WORLD_TERRAIN_BENCHMARK_ANCHORS));

function distanceSquared(a, b) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

/** Select one stable, landmark-adjacent planned chunk for each surface biome. */
export function selectWorldTerrainBenchmarkChunks(plan = buildWorldTerrainChunkPlan()) {
  if (!plan?.chunks || !Array.isArray(plan.chunks)) {
    throw new Error("Terrain benchmark requires a valid world chunk plan.");
  }

  const selected = [];
  for (const regionId of REQUIRED_REGIONS) {
    const anchor = WORLD_TERRAIN_BENCHMARK_ANCHORS[regionId];
    const candidates = plan.chunks
      .filter(chunk => chunk.regionId === regionId)
      .sort((a, b) => distanceSquared(a.center, anchor) - distanceSquared(b.center, anchor) ||
        a.id.localeCompare(b.id));
    if (candidates.length === 0) {
      throw new Error("Terrain benchmark has no planned chunks for " + regionId + ".");
    }
    selected.push(candidates[0]);
  }
  return Object.freeze(selected);
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Measures representative live terrain mesh-data generation in all four
 * surface biomes. Timings are diagnostic, not pass/fail thresholds: compare
 * runs on the same device/browser and keep the returned geometry counters.
 */
export function runWorldTerrainBenchmark({
  iterations = 3,
  sampleSpacing = 24,
  chunkSize = 256,
  cacheEntries = 16384,
  now = () => globalThis.performance?.now?.() ?? Date.now()
} = {}) {
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 20 ||
      !Number.isFinite(sampleSpacing) || sampleSpacing < 4 || sampleSpacing > 64 ||
      !Number.isInteger(cacheEntries) || cacheEntries < 256 || cacheEntries > 65536 ||
      typeof now !== "function") {
    throw new Error("Terrain benchmark configuration is invalid.");
  }

  const plan = buildWorldTerrainChunkPlan({ chunkSize });
  const chunks = selectWorldTerrainBenchmarkChunks(plan);
  const regions = [];

  for (const chunk of chunks) {
    const effectiveSpacing = chunk.regionId === "highlands"
      ? Math.min(sampleSpacing, 16)
      : sampleSpacing;
    const cache = createTerrainSampleCache({ maxEntries: cacheEntries });
    const build = () => buildWorldTerrainChunkMeshData(chunk, {
      sampleSpacing: effectiveSpacing,
      sampleTerrainAt: cache.sampleAt
    });

    const coldStarted = now();
    const coldData = build();
    const coldBuildMs = Math.max(0, now() - coldStarted);

    const measuredTimes = [];
    let latestData = coldData;
    for (let iteration = 0; iteration < iterations; iteration++) {
      const started = now();
      latestData = build();
      measuredTimes.push(Math.max(0, now() - started));
    }

    regions.push(Object.freeze({
      regionId: chunk.regionId,
      chunkId: chunk.id,
      sampleSpacing: effectiveSpacing,
      coldBuildMs,
      medianBuildMs: median(measuredTimes),
      meanBuildMs: measuredTimes.reduce((sum, value) => sum + value, 0) / measuredTimes.length,
      maxMeasuredBuildMs: Math.max(...measuredTimes),
      vertexCount: latestData.vertexCount,
      triangleCount: latestData.triangleCount,
      terrainSampleCount: latestData.terrainSampleCount,
      terrainSampleRequests: latestData.terrainSampleRequests,
      coveredArea: latestData.coveredArea,
      rejectedOwnershipArea: latestData.rejectedOwnershipArea,
      cache: cache.getStats()
    }));
  }

  return Object.freeze({
    benchmark: "eclipse-world-terrain",
    version: 1,
    chunkSize,
    requestedSampleSpacing: sampleSpacing,
    iterations,
    regions: Object.freeze(regions),
    note: "Compare timings on the same device and browser; CI timings are not device-performance guarantees."
  });
}
