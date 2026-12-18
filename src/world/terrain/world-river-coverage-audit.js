import { WORLD_RIVER_POINTS } from "./world-layout.js";
import { sampleFixedTerrainAt } from "./fixed-terrain-sampler.js";

const DEFAULT_SPACING = 16;

/**
 * Audits the authored main-river route against authoritative surface ownership
 * and source-height coverage. Missing samples remain explicit; this function
 * never interpolates across gaps or fabricates fallback terrain.
 */
export function auditWorldRiverTerrainCoverage({
  spacing = DEFAULT_SPACING,
  sampleTerrainAt = sampleFixedTerrainAt
} = {}) {
  if (!Number.isFinite(spacing) || spacing < 2 || spacing > 128 ||
      typeof sampleTerrainAt !== "function") {
    throw new Error("River coverage audit requires valid spacing and a terrain sampler.");
  }

  const segments = [];
  const regionCounts = {};
  let totalSamples = 0;
  let coveredSamples = 0;
  let missingSamples = 0;

  for (let segmentIndex = 0;
       segmentIndex < WORLD_RIVER_POINTS.length - 1;
       segmentIndex++) {
    const from = WORLD_RIVER_POINTS[segmentIndex];
    const to = WORLD_RIVER_POINTS[segmentIndex + 1];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const steps = Math.max(1, Math.ceil(length / spacing));
    let coveredCount = 0;
    let missingCount = 0;
    let firstMissing = null;
    let lastMissing = null;

    for (let step = 0; step <= steps; step++) {
      const progress = step / steps;
      const x = from[0] + (to[0] - from[0]) * progress;
      const z = from[1] + (to[1] - from[1]) * progress;
      const sample = sampleTerrainAt(x, z);
      totalSamples++;

      if (sample && Number.isFinite(sample.terrainHeight) &&
          typeof sample.regionId === "string") {
        coveredCount++;
        regionCounts[sample.regionId] = (regionCounts[sample.regionId] || 0) + 1;
      } else {
        missingCount++;
        const missing = Object.freeze({
          x: Number(x.toFixed(3)),
          z: Number(z.toFixed(3)),
          progress: Number(progress.toFixed(6))
        });
        if (!firstMissing) firstMissing = missing;
        lastMissing = missing;
      }
    }

    coveredSamples += coveredCount;
    missingSamples += missingCount;
    segments.push(Object.freeze({
      segmentIndex,
      from: Object.freeze([...from]),
      to: Object.freeze([...to]),
      length: Number(length.toFixed(3)),
      sampleCount: steps + 1,
      coveredCount,
      missingCount,
      coverageRatio: Number((coveredCount / (steps + 1)).toFixed(6)),
      firstMissing,
      lastMissing
    }));
  }

  const sample = WORLD_RIVER_POINTS.at(-1);
  const endpoint = sampleTerrainAt(sample[0], sample[1]);
  totalSamples++;
  if (endpoint && Number.isFinite(endpoint.terrainHeight) &&
      typeof endpoint.regionId === "string") {
    coveredSamples++;
    regionCounts[endpoint.regionId] = (regionCounts[endpoint.regionId] || 0) + 1;
  } else {
    missingSamples++;
  }

  return Object.freeze({
    spacing,
    totalSamples,
    coveredSamples,
    missingSamples,
    coverageRatio: Number((coveredSamples / totalSamples).toFixed(6)),
    regionCounts: Object.freeze(regionCounts),
    segments: Object.freeze(segments)
  });
}
