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

function rankRegionChunks(plan, regionId) {
  const anchor = WORLD_TERRAIN_BENCHMARK_ANCHORS[regionId];
  return plan.chunks
    .filter(chunk => chunk.regionId === regionId && !chunk.transitionOnly)
    .sort((a, b) => distanceSquared(a.center, anchor) - distanceSquared(b.center, anchor) ||
      a.id.localeCompare(b.id));
}

/** Select one stable, landmark-adjacent planned chunk for each surface biome. */
export function selectWorldTerrainBenchmarkChunks(plan = buildWorldTerrainChunkPlan()) {
  if (!plan?.chunks || !Array.isArray(plan.chunks)) {
    throw new Error("Terrain benchmark requires a valid world chunk plan.");
  }

  const selected = [];
  for (const regionId of REQUIRED_REGIONS) {
    const candidates = rankRegionChunks(plan, regionId);
    if (candidates.length === 0) {
      throw new Error("Terrain benchmark has no planned chunks for " + regionId + ".");
    }
    selected.push(candidates[0]);
  }
  return Object.freeze(selected);
}

/**
 * Selects a small cluster of distinct chunks per biome. Building unique
 * neighbours through one shared cache measures the reuse available to the
 * live streamer more realistically than rebuilding the exact same chunk.
 */
export function selectWorldTerrainBenchmarkChunkSets(
  plan = buildWorldTerrainChunkPlan(),
  chunksPerRegion = 3
) {
  if (!plan?.chunks || !Array.isArray(plan.chunks)) {
    throw new Error("Terrain benchmark requires a valid world chunk plan.");
  }
  if (!Number.isInteger(chunksPerRegion) || chunksPerRegion < 1 || chunksPerRegion > 20) {
    throw new Error("Terrain benchmark chunksPerRegion must be an integer from 1 to 20.");
  }

  return Object.freeze(REQUIRED_REGIONS.map(regionId => {
    const candidates = rankRegionChunks(plan, regionId);
    if (candidates.length < chunksPerRegion) {
      throw new Error("Terrain benchmark needs " + chunksPerRegion +
        " distinct chunks for " + regionId + ".");
    }
    return Object.freeze({
      regionId,
      chunks: Object.freeze(candidates.slice(0, chunksPerRegion))
    });
  }));
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Measures unique, landmark-adjacent terrain chunks in all four surface
 * biomes. Each biome uses one shared cache across its chunk cluster so the
 * report captures cross-chunk sample reuse. Timings are diagnostic, not
 * pass/fail thresholds; compare runs on the same device/browser.
 */
export function runWorldTerrainBenchmark({
  chunksPerRegion = 3,
  sampleSpacing = 24,
  chunkSize = 256,
  cacheEntries = 16384,
  now = () => globalThis.performance?.now?.() ?? Date.now()
} = {}) {
  if (!Number.isInteger(chunksPerRegion) || chunksPerRegion < 1 || chunksPerRegion > 20 ||
      !Number.isFinite(sampleSpacing) || sampleSpacing < 4 || sampleSpacing > 64 ||
      !Number.isInteger(cacheEntries) || cacheEntries < 256 || cacheEntries > 65536 ||
      typeof now !== "function") {
    throw new Error("Terrain benchmark configuration is invalid.");
  }

  const plan = buildWorldTerrainChunkPlan({ chunkSize });
  const chunkSets = selectWorldTerrainBenchmarkChunkSets(plan, chunksPerRegion);
  const regions = [];

  for (const set of chunkSets) {
    const cache = createTerrainSampleCache({ maxEntries: cacheEntries });
    const chunks = [];
    for (const chunk of set.chunks) {
      const effectiveSpacing = chunk.regionId === "highlands"
        ? Math.min(sampleSpacing, 16)
        : sampleSpacing;
      const started = now();
      const data = buildWorldTerrainChunkMeshData(chunk, {
        sampleSpacing: effectiveSpacing,
        sampleTerrainAt: cache.sampleAt
      });
      const buildMs = Math.max(0, now() - started);
      chunks.push(Object.freeze({
        chunkId: chunk.id,
        sampleSpacing: effectiveSpacing,
        buildMs,
        vertexCount: data.vertexCount,
        triangleCount: data.triangleCount,
        terrainSampleCount: data.terrainSampleCount,
        terrainSampleRequests: data.terrainSampleRequests,
        coveredArea: data.coveredArea,
        rejectedOwnershipArea: data.rejectedOwnershipArea
      }));
    }

    const times = chunks.map(chunk => chunk.buildMs);
    regions.push(Object.freeze({
      regionId: set.regionId,
      chunkCount: chunks.length,
      firstChunkBuildMs: chunks[0].buildMs,
      medianBuildMs: median(times),
      meanBuildMs: times.reduce((sum, value) => sum + value, 0) / times.length,
      maxBuildMs: Math.max(...times),
      vertexCount: chunks.reduce((sum, chunk) => sum + chunk.vertexCount, 0),
      triangleCount: chunks.reduce((sum, chunk) => sum + chunk.triangleCount, 0),
      terrainSampleCount: chunks.reduce((sum, chunk) => sum + chunk.terrainSampleCount, 0),
      terrainSampleRequests: chunks.reduce((sum, chunk) => sum + chunk.terrainSampleRequests, 0),
      coveredArea: chunks.reduce((sum, chunk) => sum + chunk.coveredArea, 0),
      rejectedOwnershipArea: chunks.reduce((sum, chunk) => sum + chunk.rejectedOwnershipArea, 0),
      cache: cache.getStats(),
      chunks: Object.freeze(chunks)
    }));
  }

  return Object.freeze({
    benchmark: "eclipse-world-terrain",
    version: 2,
    chunkSize,
    requestedSampleSpacing: sampleSpacing,
    chunksPerRegion,
    regions: Object.freeze(regions),
    note: "Each region measures distinct chunks with a shared region cache; compare timings on the same device and browser. CI timings are not device-performance guarantees."
  });
}
